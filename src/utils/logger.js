import { ENV } from '../config/env';

const LEVEL_PRIORITY = Object.freeze({
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
});

const SENSITIVE_KEYS = Object.freeze([
  'password',
  'token',
  'authorization',
  'secret',
  'otp',
]);

const activePriority = LEVEL_PRIORITY[ENV.LOG_LEVEL];
if (activePriority === undefined) {
  throw new Error(`[LOGGER CONFIG ERROR] Invalid ENV.LOG_LEVEL: "${ENV.LOG_LEVEL}"`);
}

export const generateTraceId = () => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
};

const sanitizeMeta = (input) => {
  if (input === null || input === undefined) return input;
  if (Array.isArray(input)) return input.map(sanitizeMeta);
  if (typeof input === 'object') {
    return Object.keys(input).reduce((acc, key) => {
      const lower = key.toLowerCase();
      const isSensitive = SENSITIVE_KEYS.some((s) => lower.includes(s));
      acc[key] = isSensitive ? '[REDACTED]' : sanitizeMeta(input[key]);
      return acc;
    }, {});
  }
  return input;
};

const canLog = (level) => {
  if (!ENV.LOG_ENABLED) return false;
  const targetPriority = LEVEL_PRIORITY[level];
  if (targetPriority === undefined) {
    throw new Error(`[LOGGER ERROR] Unsupported log level: "${level}"`);
  }
  return targetPriority >= activePriority;
};

const emit = (level, category, message, meta) => {
  if (!canLog(level)) return;

  const timestamp = new Date().toISOString();
  const traceId = meta?.traceId || generateTraceId();
  const prefix = `[${timestamp}] [${level.toUpperCase()}] [${category}] [${traceId}]`;
  const cleanMeta = meta !== undefined ? sanitizeMeta({ ...meta, traceId }) : { traceId };

  if (level === 'error') {
    console.error(prefix, message, cleanMeta);
    return;
  }

  if (level === 'warn') {
    console.warn(prefix, message, cleanMeta);
    return;
  }

  console.log(prefix, message, cleanMeta);
};

export const logDebug = (category, message, meta) => emit('debug', category, message, meta);
export const logInfo = (category, message, meta) => emit('info', category, message, meta);
export const logWarn = (category, message, meta) => emit('warn', category, message, meta);
export const logError = (category, message, meta) => emit('error', category, message, meta);

export const logAction = (actionName, details = {}) => {
  emit('info', 'ACTION', actionName, {
    ...details,
    platform: 'react-native',
  });
};

export const logScreen = (screenName, params = {}) => {
  emit('info', 'SCREEN', screenName, params);
};