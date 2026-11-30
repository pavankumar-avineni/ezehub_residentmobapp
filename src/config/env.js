import {
  API_BASE_URL,
  API_TIMEOUT_MS,
  API_MAX_RETRIES,
  API_RETRY_DELAY_MS,
  API_CIRCUIT_FAILURE_THRESHOLD,
  API_CIRCUIT_COOLDOWN_MS,
  AUTH_EXCLUDED_PATHS,
  LOG_ENABLED,
  LOG_LEVEL,
  HEADER_IDEMPOTENCY_KEY,
  HEADER_TRACE_ID,
  HEADER_RETRY_AFTER,
  UI_TAB_BAR_HEIGHT,
  UI_TAB_BAR_PADDING_TOP,
  UI_TAB_BAR_MIN_INSET_HEIGHT,
  UI_TAB_BAR_MIN_INSET_PADDING,
  UI_TAB_BAR_BORDER_WIDTH,
  UI_TAB_ICON_SIZE,
  UI_TAB_DOT_SIZE,
  UI_TAB_DOT_GAP,
  UI_TAB_LABEL_SIZE,
  UI_TAB_LABEL_WEIGHT,
  UI_TAB_LABEL_GAP,
  UI_TAB_LABEL_PAY,
  UI_STACK_ANIMATION,
  COMPLAINTS_PATH,
  COMPLAINTS_CONFIG_PATH,
  COMPLAINTS_LIST_PATH,
  COMPLAINTS_DUPLICATE_CHECK_PATH,
  COMPLAINTS_DETAIL_PATH,
  COMPLAINTS_CANCEL_PATH,
  COMPLAINTS_COMMENTS_PATH,
  COMPLAINTS_ATTACHMENTS_PATH,
  COMPLAINTS_FEEDBACK_PATH,
  COMPLAINTS_REOPEN_PATH,
  ACTION_CANCEL_TICKET,
  ACTION_COMMENT_TICKET,
  ACTION_RATE_TICKET,
  ACTION_REOPEN_TICKET,
  HTTP_STATUS_CONFLICT,
  HTTP_STATUS_RATE_LIMITED,
  COMPLAINTS_PAGE_SIZE,
  SEARCH_DEBOUNCE_MS,
  COMPLAINT_DEFAULT_CATEGORY,
  COMPLAINT_DEFAULT_PRIORITY,
  COMPLAINT_TITLE_MIN,
  COMPLAINT_DESC_MIN,
  COMPLAINT_STATUS_DONE,
  COMPLAINT_STATUS_PROGRESS,
  COMPLAINT_STATUS_OPEN,
  APP_LOCALE,
  TXT_COMPLAINTS_TITLE,
  TXT_COMPLAINTS_TITLE_PLACEHOLDER,
  TXT_COMPLAINTS_DESC_PLACEHOLDER,
  TXT_COMPLAINTS_RAISE,
  TXT_COMPLAINTS_EMPTY,
  TXT_COMPLAINTS_SUCCESS,
  TXT_COMPLAINTS_TITLE_ERROR,
  TXT_COMPLAINTS_DESC_ERROR,
  TXT_CANCEL,
  TXT_SUBMIT,
  TXT_SENDING,
  TXT_RETRY,
  TXT_DONE_TITLE,
  TXT_ERROR_TITLE,
} from '@env';

const problems = [];

const text = (name, rawValue) => {
  if (rawValue === undefined || rawValue === null) {
    problems.push(`${name} is missing from @env`);
    return '';
  }
  const trimmed = String(rawValue).trim();
  if (trimmed === '') {
    problems.push(`${name} cannot be empty`);
    return '';
  }
  return trimmed;
};

const num = (name, rawValue) => {
  const v = text(name, rawValue);
  if (v === '') return NaN;
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0) {
    problems.push(`${name} must be a non-negative number, got "${v}"`);
    return NaN;
  }
  return n;
};

const int = (name, rawValue) => {
  const n = num(name, rawValue);
  if (!Number.isNaN(n) && !Number.isInteger(n)) {
    problems.push(`${name} must be an integer, got "${n}"`);
    return NaN;
  }
  return n;
};

const bool = (name, rawValue) => {
  const v = text(name, rawValue).toLowerCase();
  if (v === '') return false;
  if (v === 'true') return true;
  if (v === 'false') return false;
  problems.push(`${name} must be "true" or "false", got "${v}"`);
  return false;
};

const list = (name, rawValue) => {
  const v = text(name, rawValue);
  if (v === '') return [];
  const items = v
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  if (items.length === 0) {
    problems.push(`${name} must contain at least one comma-separated entry`);
  }
  return items;
};

const parsedBaseUrl = text('API_BASE_URL', API_BASE_URL);
const parsedTimeoutMs = num('API_TIMEOUT_MS', API_TIMEOUT_MS);
const parsedMaxRetries = int('API_MAX_RETRIES', API_MAX_RETRIES);
const parsedRetryDelayMs = num('API_RETRY_DELAY_MS', API_RETRY_DELAY_MS);
const parsedCircuitThreshold = int('API_CIRCUIT_FAILURE_THRESHOLD', API_CIRCUIT_FAILURE_THRESHOLD);
const parsedCircuitCooldownMs = num('API_CIRCUIT_COOLDOWN_MS', API_CIRCUIT_COOLDOWN_MS);
const parsedAuthExcludedPaths = list('AUTH_EXCLUDED_PATHS', AUTH_EXCLUDED_PATHS);
const parsedLogEnabled = bool('LOG_ENABLED', LOG_ENABLED);
const parsedLogLevel = text('LOG_LEVEL', LOG_LEVEL).toLowerCase();

const allowedLogLevels = ['debug', 'info', 'warn', 'error'];
if (parsedLogLevel !== '' && !allowedLogLevels.includes(parsedLogLevel)) {
  problems.push(`LOG_LEVEL must be one of ${allowedLogLevels.join(', ')}, got "${parsedLogLevel}"`);
}

const parsedHeaderIdempotencyKey = text('HEADER_IDEMPOTENCY_KEY', HEADER_IDEMPOTENCY_KEY);
const parsedHeaderTraceId = text('HEADER_TRACE_ID', HEADER_TRACE_ID);
const parsedHeaderRetryAfter = text('HEADER_RETRY_AFTER', HEADER_RETRY_AFTER);

const parsedTabBarHeight = num('UI_TAB_BAR_HEIGHT', UI_TAB_BAR_HEIGHT);
const parsedTabBarPaddingTop = num('UI_TAB_BAR_PADDING_TOP', UI_TAB_BAR_PADDING_TOP);
const parsedTabBarMinInsetHeight = num('UI_TAB_BAR_MIN_INSET_HEIGHT', UI_TAB_BAR_MIN_INSET_HEIGHT);
const parsedTabBarMinInsetPadding = num('UI_TAB_BAR_MIN_INSET_PADDING', UI_TAB_BAR_MIN_INSET_PADDING);
const parsedTabBarBorderWidth = num('UI_TAB_BAR_BORDER_WIDTH', UI_TAB_BAR_BORDER_WIDTH);
const parsedTabIconSize = num('UI_TAB_ICON_SIZE', UI_TAB_ICON_SIZE);
const parsedTabDotSize = num('UI_TAB_DOT_SIZE', UI_TAB_DOT_SIZE);
const parsedTabDotGap = num('UI_TAB_DOT_GAP', UI_TAB_DOT_GAP);
const parsedTabLabelSize = num('UI_TAB_LABEL_SIZE', UI_TAB_LABEL_SIZE);
const parsedTabLabelWeight = text('UI_TAB_LABEL_WEIGHT', UI_TAB_LABEL_WEIGHT);
const parsedTabLabelGap = num('UI_TAB_LABEL_GAP', UI_TAB_LABEL_GAP);
const parsedTabLabelPay = text('UI_TAB_LABEL_PAY', UI_TAB_LABEL_PAY);
const parsedStackAnimation = text('UI_STACK_ANIMATION', UI_STACK_ANIMATION);

const parsedComplaintsPath = text('COMPLAINTS_PATH', COMPLAINTS_PATH);
const parsedComplaintsConfigPath = text('COMPLAINTS_CONFIG_PATH', COMPLAINTS_CONFIG_PATH);
const parsedComplaintsListPath = text('COMPLAINTS_LIST_PATH', COMPLAINTS_LIST_PATH);
const parsedComplaintsDuplicateCheckPath = text('COMPLAINTS_DUPLICATE_CHECK_PATH', COMPLAINTS_DUPLICATE_CHECK_PATH);
const parsedComplaintsDetailPath = text('COMPLAINTS_DETAIL_PATH', COMPLAINTS_DETAIL_PATH);
const parsedComplaintsCancelPath = text('COMPLAINTS_CANCEL_PATH', COMPLAINTS_CANCEL_PATH);
const parsedComplaintsCommentsPath = text('COMPLAINTS_COMMENTS_PATH', COMPLAINTS_COMMENTS_PATH);
const parsedComplaintsAttachmentsPath = text('COMPLAINTS_ATTACHMENTS_PATH', COMPLAINTS_ATTACHMENTS_PATH);
const parsedComplaintsFeedbackPath = text('COMPLAINTS_FEEDBACK_PATH', COMPLAINTS_FEEDBACK_PATH);
const parsedComplaintsReopenPath = text('COMPLAINTS_REOPEN_PATH', COMPLAINTS_REOPEN_PATH);

const parsedActionCancelTicket = text('ACTION_CANCEL_TICKET', ACTION_CANCEL_TICKET);
const parsedActionCommentTicket = text('ACTION_COMMENT_TICKET', ACTION_COMMENT_TICKET);
const parsedActionRateTicket = text('ACTION_RATE_TICKET', ACTION_RATE_TICKET);
const parsedActionReopenTicket = text('ACTION_REOPEN_TICKET', ACTION_REOPEN_TICKET);

const parsedHttpStatusConflict = int('HTTP_STATUS_CONFLICT', HTTP_STATUS_CONFLICT);
const parsedHttpStatusRateLimited = int('HTTP_STATUS_RATE_LIMITED', HTTP_STATUS_RATE_LIMITED);

const parsedComplaintsPageSize = int('COMPLAINTS_PAGE_SIZE', COMPLAINTS_PAGE_SIZE);
const parsedSearchDebounceMs = int('SEARCH_DEBOUNCE_MS', SEARCH_DEBOUNCE_MS);

const parsedComplaintDefaultCategory = text('COMPLAINT_DEFAULT_CATEGORY', COMPLAINT_DEFAULT_CATEGORY);
const parsedComplaintDefaultPriority = text('COMPLAINT_DEFAULT_PRIORITY', COMPLAINT_DEFAULT_PRIORITY);
const parsedComplaintTitleMin = int('COMPLAINT_TITLE_MIN', COMPLAINT_TITLE_MIN);
const parsedComplaintDescMin = int('COMPLAINT_DESC_MIN', COMPLAINT_DESC_MIN);
const parsedComplaintStatusDone = list('COMPLAINT_STATUS_DONE', COMPLAINT_STATUS_DONE);
const parsedComplaintStatusProgress = text('COMPLAINT_STATUS_PROGRESS', COMPLAINT_STATUS_PROGRESS);
const parsedComplaintStatusOpen = text('COMPLAINT_STATUS_OPEN', COMPLAINT_STATUS_OPEN);
const parsedAppLocale = text('APP_LOCALE', APP_LOCALE);

const parsedTxtComplaintsTitle = text('TXT_COMPLAINTS_TITLE', TXT_COMPLAINTS_TITLE);
const parsedTxtComplaintsTitlePlaceholder = text('TXT_COMPLAINTS_TITLE_PLACEHOLDER', TXT_COMPLAINTS_TITLE_PLACEHOLDER);
const parsedTxtComplaintsDescPlaceholder = text('TXT_COMPLAINTS_DESC_PLACEHOLDER', TXT_COMPLAINTS_DESC_PLACEHOLDER);
const parsedTxtComplaintsRaise = text('TXT_COMPLAINTS_RAISE', TXT_COMPLAINTS_RAISE);
const parsedTxtComplaintsEmpty = text('TXT_COMPLAINTS_EMPTY', TXT_COMPLAINTS_EMPTY);
const parsedTxtComplaintsSuccess = text('TXT_COMPLAINTS_SUCCESS', TXT_COMPLAINTS_SUCCESS);
const parsedTxtComplaintsTitleError = text('TXT_COMPLAINTS_TITLE_ERROR', TXT_COMPLAINTS_TITLE_ERROR);
const parsedTxtComplaintsDescError = text('TXT_COMPLAINTS_DESC_ERROR', TXT_COMPLAINTS_DESC_ERROR);
const parsedTxtCancel = text('TXT_CANCEL', TXT_CANCEL);
const parsedTxtSubmit = text('TXT_SUBMIT', TXT_SUBMIT);
const parsedTxtSending = text('TXT_SENDING', TXT_SENDING);
const parsedTxtRetry = text('TXT_RETRY', TXT_RETRY);
const parsedTxtDoneTitle = text('TXT_DONE_TITLE', TXT_DONE_TITLE);
const parsedTxtErrorTitle = text('TXT_ERROR_TITLE', TXT_ERROR_TITLE);

if (problems.length > 0) {
  throw new Error(`[ENV CONFIG ERROR]\n- ${problems.join('\n- ')}`);
}

export const ENV = Object.freeze({
  API_BASE_URL: parsedBaseUrl,
  API_TIMEOUT_MS: parsedTimeoutMs,
  API_MAX_RETRIES: parsedMaxRetries,
  API_RETRY_DELAY_MS: parsedRetryDelayMs,
  API_CIRCUIT_FAILURE_THRESHOLD: parsedCircuitThreshold,
  API_CIRCUIT_COOLDOWN_MS: parsedCircuitCooldownMs,
  AUTH_EXCLUDED_PATHS: parsedAuthExcludedPaths,
  LOG_ENABLED: parsedLogEnabled,
  LOG_LEVEL: parsedLogLevel,
  HEADER_IDEMPOTENCY_KEY: parsedHeaderIdempotencyKey,
  HEADER_TRACE_ID: parsedHeaderTraceId,
  HEADER_RETRY_AFTER: parsedHeaderRetryAfter,
  UI_TAB_BAR_HEIGHT: parsedTabBarHeight,
  UI_TAB_BAR_PADDING_TOP: parsedTabBarPaddingTop,
  UI_TAB_BAR_MIN_INSET_HEIGHT: parsedTabBarMinInsetHeight,
  UI_TAB_BAR_MIN_INSET_PADDING: parsedTabBarMinInsetPadding,
  UI_TAB_BAR_BORDER_WIDTH: parsedTabBarBorderWidth,
  UI_TAB_ICON_SIZE: parsedTabIconSize,
  UI_TAB_DOT_SIZE: parsedTabDotSize,
  UI_TAB_DOT_GAP: parsedTabDotGap,
  UI_TAB_LABEL_SIZE: parsedTabLabelSize,
  UI_TAB_LABEL_WEIGHT: parsedTabLabelWeight,
  UI_TAB_LABEL_GAP: parsedTabLabelGap,
  UI_TAB_LABEL_PAY: parsedTabLabelPay,
  UI_STACK_ANIMATION: parsedStackAnimation,
  COMPLAINTS_PATH: parsedComplaintsPath,
  COMPLAINTS_CONFIG_PATH: parsedComplaintsConfigPath,
  COMPLAINTS_LIST_PATH: parsedComplaintsListPath,
  COMPLAINTS_DUPLICATE_CHECK_PATH: parsedComplaintsDuplicateCheckPath,
  COMPLAINTS_DETAIL_PATH: parsedComplaintsDetailPath,
  COMPLAINTS_CANCEL_PATH: parsedComplaintsCancelPath,
  COMPLAINTS_COMMENTS_PATH: parsedComplaintsCommentsPath,
  COMPLAINTS_ATTACHMENTS_PATH: parsedComplaintsAttachmentsPath,
  COMPLAINTS_FEEDBACK_PATH: parsedComplaintsFeedbackPath,
  COMPLAINTS_REOPEN_PATH: parsedComplaintsReopenPath,
  ACTION_CANCEL_TICKET: parsedActionCancelTicket,
  ACTION_COMMENT_TICKET: parsedActionCommentTicket,
  ACTION_RATE_TICKET: parsedActionRateTicket,
  ACTION_REOPEN_TICKET: parsedActionReopenTicket,
  HTTP_STATUS_CONFLICT: parsedHttpStatusConflict,
  HTTP_STATUS_RATE_LIMITED: parsedHttpStatusRateLimited,
  COMPLAINTS_PAGE_SIZE: parsedComplaintsPageSize,
  SEARCH_DEBOUNCE_MS: parsedSearchDebounceMs,
  COMPLAINT_DEFAULT_CATEGORY: parsedComplaintDefaultCategory,
  COMPLAINT_DEFAULT_PRIORITY: parsedComplaintDefaultPriority,
  COMPLAINT_TITLE_MIN: parsedComplaintTitleMin,
  COMPLAINT_DESC_MIN: parsedComplaintDescMin,
  COMPLAINT_STATUS_DONE: parsedComplaintStatusDone,
  COMPLAINT_STATUS_PROGRESS: parsedComplaintStatusProgress,
  COMPLAINT_STATUS_OPEN: parsedComplaintStatusOpen,
  APP_LOCALE: parsedAppLocale,
  TXT_COMPLAINTS_TITLE: parsedTxtComplaintsTitle,
  TXT_COMPLAINTS_TITLE_PLACEHOLDER: parsedTxtComplaintsTitlePlaceholder,
  TXT_COMPLAINTS_DESC_PLACEHOLDER: parsedTxtComplaintsDescPlaceholder,
  TXT_COMPLAINTS_RAISE: parsedTxtComplaintsRaise,
  TXT_COMPLAINTS_EMPTY: parsedTxtComplaintsEmpty,
  TXT_COMPLAINTS_SUCCESS: parsedTxtComplaintsSuccess,
  TXT_COMPLAINTS_TITLE_ERROR: parsedTxtComplaintsTitleError,
  TXT_COMPLAINTS_DESC_ERROR: parsedTxtComplaintsDescError,
  TXT_CANCEL: parsedTxtCancel,
  TXT_SUBMIT: parsedTxtSubmit,
  TXT_SENDING: parsedTxtSending,
  TXT_RETRY: parsedTxtRetry,
  TXT_DONE_TITLE: parsedTxtDoneTitle,
  TXT_ERROR_TITLE: parsedTxtErrorTitle,
});