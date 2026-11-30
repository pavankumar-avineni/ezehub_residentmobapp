import axios from 'axios';
import { ENV } from '../config/env';
import { logDebug, logInfo, logWarn, logError, generateTraceId } from '../utils/logger';
import { useAuthStore } from '../stores/authStore';

const RETRYABLE_STATUSES = Object.freeze([502, 503, 504]);

const api = axios.create({
  baseURL: ENV.API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: ENV.API_TIMEOUT_MS,
});

export const buildEndpoint = (template, params = {}) =>
  Object.entries(params).reduce(
    (path, [key, val]) => path.replace(`:${key}`, encodeURIComponent(String(val))),
    template
  );

const circuit = {
  failures: 0,
  openUntil: 0,
  probing: false,
};

let isRefreshing = false;
let failedQueue = [];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const processQueue = (error, token = null) => {
  failedQueue.forEach(({ resolve, reject }) => {
    if (error) reject(error);
    else resolve(token);
  });
  failedQueue = [];
};

const circuitAllowsRequest = () => {
  if (ENV.API_CIRCUIT_FAILURE_THRESHOLD === 0) return true;
  if (circuit.openUntil === 0) return true;
  if (Date.now() < circuit.openUntil) return false;
  if (circuit.probing) return false;
  circuit.probing = true;
  return true;
};

const recordSuccess = () => {
  circuit.failures = 0;
  circuit.openUntil = 0;
  circuit.probing = false;
};

const recordFailure = () => {
  if (ENV.API_CIRCUIT_FAILURE_THRESHOLD === 0) return;
  circuit.failures += 1;
  if (circuit.probing || circuit.failures >= ENV.API_CIRCUIT_FAILURE_THRESHOLD) {
    circuit.openUntil = Date.now() + ENV.API_CIRCUIT_COOLDOWN_MS;
    circuit.probing = false;
    logWarn('API_CIRCUIT', 'Circuit opened after consecutive failures', {
      failures: circuit.failures,
      cooldownMs: ENV.API_CIRCUIT_COOLDOWN_MS,
    });
  }
};

api.interceptors.request.use((config) => {
  const traceId = config._traceId || generateTraceId();
  config._traceId = traceId;

  if (!circuitAllowsRequest()) {
    const err = new Error('Server is temporarily unavailable. Please try again shortly.');
    err.isCircuitOpen = true;
    err.traceId = traceId;
    err.config = config;
    logWarn('API_CIRCUIT', 'Blocked request while circuit is open', {
      traceId,
      method: config.method,
      url: config.url,
    });
    return Promise.reject(err);
  }

  config._startedAt = Date.now();
  config.headers[ENV.HEADER_TRACE_ID] = traceId;

  if (config.idempotencyKey) {
    config.headers[ENV.HEADER_IDEMPOTENCY_KEY] = config.idempotencyKey;
  }

  const token = useAuthStore.getState().accessToken;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  if (typeof FormData !== 'undefined' && config.data instanceof FormData) {
    delete config.headers['Content-Type'];
  }

  logDebug('API_REQUEST', `${config.method?.toUpperCase()} ${config.url}`, {
    traceId,
    hasParams: Boolean(config.params),
    idempotencyKey: config.idempotencyKey,
  });

  return config;
});

api.interceptors.response.use(
  (response) => {
    recordSuccess();
    const traceId = response.config?._traceId;
    const durationMs = response.config?._startedAt
      ? Date.now() - response.config._startedAt
      : undefined;

    logInfo('API_RESPONSE', `${response.status} ${response.config.url}`, {
      traceId,
      method: response.config.method?.toUpperCase(),
      durationMs,
    });

    return response;
  },
  async (error) => {
    if (error.isCircuitOpen) {
      return Promise.reject(error);
    }

    const original = error.config;
    const traceId = original?._traceId;
    const status = error.response?.status;
    const requestUrl = original?.url || '';
    const durationMs = original?._startedAt ? Date.now() - original._startedAt : undefined;
    const retryAfterHeader =
      error.response?.headers?.[ENV.HEADER_RETRY_AFTER.toLowerCase()] ||
      error.response?.headers?.[ENV.HEADER_RETRY_AFTER];

    error.traceId = error.response?.data?.error?.traceId || traceId;
    error.retryAfter = retryAfterHeader;

    const isAuthExcluded = ENV.AUTH_EXCLUDED_PATHS.some((path) => requestUrl.includes(path));
    const canAttemptRefresh =
      status === 401 &&
      original &&
      !original._retry &&
      !isAuthExcluded &&
      Boolean(useAuthStore.getState().refreshToken);

    const logMeta = {
      traceId: error.traceId,
      method: original?.method?.toUpperCase(),
      durationMs,
      retryAfter: retryAfterHeader,
      code: error.response?.data?.error?.code || error.response?.data?.code,
      message: getErrorMessage(error),
    };

    if (canAttemptRefresh) {
      logWarn('API_AUTH_EXPIRED', `401 ${requestUrl} — refreshing access token`, logMeta);
    } else {
      logError('API_ERROR', `${status || 'NETWORK'} ${requestUrl}`, logMeta);
    }

    if (axios.isCancel(error)) {
      circuit.probing = false;
      return Promise.reject(error);
    }

    const method = (original?.method || 'get').toLowerCase();
    const retryCount = original?._retryCount || 0;
    const canRetry =
      original &&
      method === 'get' &&
      retryCount < ENV.API_MAX_RETRIES &&
      error.code !== 'ECONNABORTED' &&
      (!error.response || RETRYABLE_STATUSES.includes(status));

    if (canRetry) {
      original._retryCount = retryCount + 1;
      const delay = ENV.API_RETRY_DELAY_MS * 2 ** retryCount;
      logWarn('API_RETRY', `Retrying GET ${requestUrl}`, {
        traceId,
        attempt: original._retryCount,
        maxRetries: ENV.API_MAX_RETRIES,
        delayMs: delay,
      });
      await sleep(delay);
      return api(original);
    }

    if (!error.response || status >= 500) {
      recordFailure();
    } else {
      recordSuccess();
    }

    if (status === 401 && original && !original._retry && !isAuthExcluded) {
      const refreshToken = useAuthStore.getState().refreshToken;

      if (!refreshToken) {
        logWarn('AUTH_REFRESH', 'Missing refreshToken on 401, logging out', { traceId });
        useAuthStore.getState().logout();
        return Promise.reject(error);
      }

      if (isRefreshing) {
        original._retry = true;
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then((newToken) => {
          original.headers.Authorization = `Bearer ${newToken}`;
          return api(original);
        });
      }

      original._retry = true;
      isRefreshing = true;

      try {
        const { data } = await axios.post(
          `${ENV.API_BASE_URL}/auth/refresh`,
          { refreshToken },
          {
            timeout: ENV.API_TIMEOUT_MS,
            headers: { [ENV.HEADER_TRACE_ID]: traceId },
          }
        );
        const newAccessToken = data?.data?.accessToken;
        const newRefreshToken = data?.data?.refreshToken;

        if (!newAccessToken) {
          throw new Error('Refresh response missing accessToken');
        }

        useAuthStore.getState().setTokens(newAccessToken, newRefreshToken);
        processQueue(null, newAccessToken);

        original.headers.Authorization = `Bearer ${newAccessToken}`;
        return api(original);
      } catch (refreshErr) {
        const refreshStatus = refreshErr.response?.status;
        const refreshRejected =
          refreshStatus === 400 ||
          refreshStatus === 401 ||
          refreshStatus === 403 ||
          refreshErr.message === 'Refresh response missing accessToken';

        processQueue(refreshErr, null);

        if (refreshRejected) {
          logError('AUTH_REFRESH_FAILED', 'Refresh token rejected, logging out', {
            traceId,
            status: refreshStatus,
          });
          useAuthStore.getState().logout();
        }
        return Promise.reject(refreshErr);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

export const getErrorMessage = (err) => {
  if (!err) return ENV.TXT_ERROR_TITLE;
  const nestedError = err.response?.data?.error;
  const serverMessage =
    (typeof nestedError === 'object' ? nestedError?.message : nestedError) ||
    err.response?.data?.message ||
    err.response?.data?.detail;
  if (typeof serverMessage === 'string' && serverMessage.trim() !== '') {
    return serverMessage.trim();
  }
  if (typeof err.message === 'string' && err.message.trim() !== '') {
    return err.message.trim();
  }
  return ENV.TXT_ERROR_TITLE;
};

export default api;