import { env } from './env.js';

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40, silent: 99 };
const SENSITIVE_KEY_PATTERN = /(password|pass|token|secret|authorization|cookie|salary|ctc|gross)/i;

function sanitizeValue(value, key = '') {
  if (value === null || value === undefined) return value;
  if (SENSITIVE_KEY_PATTERN.test(key)) return '[REDACTED]';
  if (Array.isArray(value)) return value.map((item) => sanitizeValue(item));
  if (typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = sanitizeValue(v, k);
    }
    return out;
  }
  return value;
}

function emit(level, message, meta = {}) {
  const configured = LEVELS[env.logLevel] ?? LEVELS.info;
  if ((LEVELS[level] ?? LEVELS.info) < configured) return;

  const entry = {
    timestamp: new Date().toISOString(),
    level,
    message,
    ...sanitizeValue(meta),
  };

  const line = JSON.stringify(entry);
  if (level === 'error') {
    console.error(line);
  } else if (level === 'warn') {
    console.warn(line);
  } else {
    console.log(line);
  }
}

export const logger = {
  debug: (msg, meta) => emit('debug', msg, meta),
  info: (msg, meta) => emit('info', msg, meta),
  warn: (msg, meta) => emit('warn', msg, meta),
  error: (msg, meta) => emit('error', msg, meta),
};
