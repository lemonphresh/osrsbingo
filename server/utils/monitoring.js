'use strict';

// Mini Sentry + usage tracking for the admin Monitoring page.
//
// Errors / slow requests:
//   record() buffers occurrences in memory, grouped by fingerprint, and a
//   flush every FLUSH_MS upserts them into MonitorIssues (one row per distinct
//   problem) and MonitorIssueDaily (per-day counts). Buffering means an error
//   firing in a hot loop costs one DB write per flush, not one per occurrence.
//
// Usage:
//   recordActivity(userId) marks a user active today (UserDailyActivity) and
//   bumps Users.lastSeenAt, throttled in memory so it's at most one write per
//   user per ACTIVITY_THROTTLE_MS. recordVisit() bumps today's DailySiteStats.
//
// All days are UTC. Everything older than RETENTION_DAYS is pruned.
//
// Nothing here may ever throw into a request path: every entry point swallows
// its own errors (and logs them without re-recording, to avoid loops).

const crypto = require('crypto');
const logger = require('./logger');

const FLUSH_MS = 10 * 1000;
const RETENTION_DAYS = 90;
const CLEANUP_EVERY_MS = 6 * 60 * 60 * 1000;
const ACTIVITY_THROTTLE_MS = 15 * 60 * 1000;
const MAX_PENDING = 500; // distinct fingerprints buffered between flushes
const SLOW_MS = 2000;

const MAX = { name: 200, message: 2000, stack: 8000, operation: 200, url: 1000, ua: 500 };

// Expected, user-facing GraphQL errors: not bugs, don't track them.
const IGNORED_GQL_CODES = new Set([
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'BAD_USER_INPUT',
  'NOT_FOUND',
  'GRAPHQL_PARSE_FAILED',
  'GRAPHQL_VALIDATION_FAILED',
  'PERSISTED_QUERY_NOT_FOUND',
  'PERSISTED_QUERY_NOT_SUPPORTED',
]);

// Browser noise that isn't actionable (extensions, cross-origin scripts,
// benign browser warnings, network blips).
const CLIENT_NOISE = [
  /ResizeObserver loop/i,
  /^Script error\.?$/i,
  /chrome-extension:|moz-extension:|safari-extension:/i,
  /Non-Error promise rejection captured/i,
  /^Network Error$/i,
  /Failed to fetch/i,
  /Load failed/i,
  /NetworkError when attempting to fetch/i,
  /AbortError/i,
];

const clip = (v, n) => (v == null ? null : String(v).slice(0, n));
const today = () => new Date().toISOString().slice(0, 10);

// Strip the parts of a message that vary per occurrence (ids, numbers,
// quoted values, URLs) so the same bug groups into one issue.
function normalizeMessage(msg) {
  return String(msg || '')
    .replace(/https?:\/\/\S+/g, '<url>')
    .replace(/"[^"]*"|'[^']*'/g, '<str>')
    .replace(/\b[0-9a-f]{8,}\b/gi, '<id>')
    .replace(/\d+/g, '<n>')
    .slice(0, 300);
}

function fingerprintOf({ source, name, message, operation }) {
  const parts =
    source === 'slow'
      ? [source, operation || 'anonymous']
      : [source, name || '', normalizeMessage(message), operation || ''];
  return crypto.createHash('sha1').update(parts.join('|')).digest('hex');
}

// fingerprint -> { count, sample }
let pending = new Map();
let dropped = 0;

/**
 * Buffer one occurrence. Fields: source ('client'|'server'|'slow'), name,
 * message, stack, operation, url, userAgent, userId, durationMs.
 */
function record(event) {
  try {
    if (!event || !event.source) return;
    if (event.source === 'client') {
      const text = `${event.message || ''} ${event.stack || ''}`;
      if (CLIENT_NOISE.some((re) => re.test(text))) return;
    }
    const fp = fingerprintOf(event);
    const entry = pending.get(fp);
    const sample = {
      source: event.source,
      name: clip(event.name, MAX.name),
      message: clip(event.message, MAX.message),
      stack: clip(event.stack, MAX.stack),
      operation: clip(event.operation, MAX.operation),
      url: clip(event.url, MAX.url),
      userAgent: clip(event.userAgent, MAX.ua),
      userId: Number.isInteger(event.userId) ? event.userId : null,
      durationMs: Number.isFinite(event.durationMs) ? Math.round(event.durationMs) : null,
      at: new Date(),
    };
    if (entry) {
      entry.count += 1;
      entry.maxDurationMs = Math.max(entry.maxDurationMs || 0, sample.durationMs || 0) || null;
      entry.sample = { ...sample, stack: sample.stack || entry.sample.stack };
    } else {
      if (pending.size >= MAX_PENDING) {
        dropped += 1;
        return;
      }
      pending.set(fp, { count: 1, firstAt: sample.at, maxDurationMs: sample.durationMs, sample });
    }
  } catch (err) {
    logger.warn({ err: err.message }, '[monitoring] record failed');
  }
}

async function flush() {
  if (pending.size === 0) return;
  const batch = pending;
  pending = new Map();
  if (dropped) {
    logger.warn({ dropped }, '[monitoring] dropped issues (buffer full)');
    dropped = 0;
  }

  const { sequelize } = require('../db/models');
  for (const [fp, { count, firstAt, maxDurationMs, sample }] of batch) {
    try {
      const [rows] = await sequelize.query(
        `INSERT INTO "MonitorIssues"
           (fingerprint, source, name, message, stack, operation, "lastUrl", "lastUserAgent",
            "lastUserId", count, "firstSeenAt", "lastSeenAt", "lastDurationMs", "maxDurationMs",
            "createdAt", "updatedAt")
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, NOW(), NOW())
         ON CONFLICT (fingerprint) DO UPDATE SET
           count = "MonitorIssues".count + EXCLUDED.count,
           name = EXCLUDED.name,
           message = EXCLUDED.message,
           stack = COALESCE(EXCLUDED.stack, "MonitorIssues".stack),
           "lastUrl" = COALESCE(EXCLUDED."lastUrl", "MonitorIssues"."lastUrl"),
           "lastUserAgent" = COALESCE(EXCLUDED."lastUserAgent", "MonitorIssues"."lastUserAgent"),
           "lastUserId" = COALESCE(EXCLUDED."lastUserId", "MonitorIssues"."lastUserId"),
           "lastSeenAt" = EXCLUDED."lastSeenAt",
           "lastDurationMs" = EXCLUDED."lastDurationMs",
           "maxDurationMs" = NULLIF(GREATEST(COALESCE("MonitorIssues"."maxDurationMs", 0),
                                             COALESCE(EXCLUDED."maxDurationMs", 0)), 0),
           -- Recurrence of a resolved issue reopens it (a regression).
           "resolvedAt" = NULL,
           "updatedAt" = NOW()
         RETURNING id`,
        {
          bind: [
            fp,
            sample.source,
            sample.name,
            sample.message,
            sample.stack,
            sample.operation,
            sample.url,
            sample.userAgent,
            sample.userId,
            count,
            firstAt,
            sample.at,
            sample.durationMs,
            maxDurationMs,
          ],
        }
      );
      const issueId = rows[0]?.id;
      if (!issueId) continue;
      await sequelize.query(
        `INSERT INTO "MonitorIssueDaily" ("issueId", day, count) VALUES ($1, $2, $3)
         ON CONFLICT ("issueId", day) DO UPDATE SET count = "MonitorIssueDaily".count + EXCLUDED.count`,
        { bind: [issueId, today(), count] }
      );
    } catch (err) {
      logger.warn({ err: err.message }, '[monitoring] flush failed for issue');
    }
  }
}

// ── Usage tracking ───────────────────────────────────────────────────────

// userId -> last write timestamp (ms) + day written
const activitySeen = new Map();

function recordActivity(userId) {
  try {
    if (!Number.isInteger(Number(userId))) return;
    const id = Number(userId);
    const now = Date.now();
    const day = today();
    const seen = activitySeen.get(id);
    if (seen && seen.day === day && now - seen.at < ACTIVITY_THROTTLE_MS) return;
    activitySeen.set(id, { at: now, day });

    const { sequelize } = require('../db/models');
    sequelize
      .query(
        `INSERT INTO "UserDailyActivity" ("userId", day) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
        { bind: [id, day] }
      )
      .then(() =>
        sequelize.query(`UPDATE "Users" SET "lastSeenAt" = NOW() WHERE id = $1`, { bind: [id] })
      )
      .catch((err) => logger.warn({ err: err.message }, '[monitoring] activity write failed'));
  } catch (err) {
    logger.warn({ err: err.message }, '[monitoring] recordActivity failed');
  }
}

function recordVisit() {
  try {
    const { sequelize } = require('../db/models');
    sequelize
      .query(
        `INSERT INTO "DailySiteStats" (day, visits) VALUES ($1, 1)
         ON CONFLICT (day) DO UPDATE SET visits = "DailySiteStats".visits + 1`,
        { bind: [today()] }
      )
      .catch((err) => logger.warn({ err: err.message }, '[monitoring] visit write failed'));
  } catch (err) {
    logger.warn({ err: err.message }, '[monitoring] recordVisit failed');
  }
}

// ── Product events (support funnel) ──────────────────────────────────────
//
// Anonymous daily counters, buffered like issues and flushed together.
// Only allowlisted events with simple slug sources are accepted, since the
// endpoint feeding this is public.

const ALLOWED_EVENTS = new Set(['support_link', 'support_view', 'support_pay']);
const SLUG = /^[a-z0-9-]{1,40}$/;
const MAX_PENDING_EVENTS = 500;

// "day|event|source|via" -> count
let pendingEvents = new Map();

function recordEvent(event, source, via = '') {
  try {
    if (!ALLOWED_EVENTS.has(event) || !SLUG.test(source || '')) return false;
    const v = via ? String(via) : '';
    if (v && !SLUG.test(v)) return false;
    const key = [today(), event, source, v].join('|');
    if (!pendingEvents.has(key) && pendingEvents.size >= MAX_PENDING_EVENTS) return false;
    pendingEvents.set(key, (pendingEvents.get(key) || 0) + 1);
    return true;
  } catch (err) {
    logger.warn({ err: err.message }, '[monitoring] recordEvent failed');
    return false;
  }
}

async function flushEvents() {
  if (pendingEvents.size === 0) return;
  const batch = pendingEvents;
  pendingEvents = new Map();
  const { sequelize } = require('../db/models');
  for (const [key, count] of batch) {
    const [day, event, source, via] = key.split('|');
    try {
      await sequelize.query(
        `INSERT INTO "DailyEventCounts" (day, event, source, via, count) VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (day, event, source, via)
         DO UPDATE SET count = "DailyEventCounts".count + EXCLUDED.count`,
        { bind: [day, event, source, via, count] }
      );
    } catch (err) {
      logger.warn({ err: err.message }, '[monitoring] event flush failed');
    }
  }
}

// ── Retention ────────────────────────────────────────────────────────────

async function cleanup() {
  try {
    const { sequelize } = require('../db/models');
    const cutoff = new Date(Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000);
    const cutoffDay = cutoff.toISOString().slice(0, 10);
    await sequelize.query(`DELETE FROM "MonitorIssueDaily" WHERE day < $1`, { bind: [cutoffDay] });
    await sequelize.query(`DELETE FROM "MonitorIssues" WHERE "lastSeenAt" < $1`, { bind: [cutoff] });
    await sequelize.query(`DELETE FROM "UserDailyActivity" WHERE day < $1`, { bind: [cutoffDay] });
    // DailySiteStats and DailyEventCounts are a few tiny rows per day: kept forever.
    if (activitySeen.size > 50000) activitySeen.clear();
  } catch (err) {
    logger.warn({ err: err.message }, '[monitoring] cleanup failed');
  }
}

// ── Apollo plugin ────────────────────────────────────────────────────────

// Captures unexpected resolver errors and slow operations. Expected errors
// (auth, validation, not found) are skipped via IGNORED_GQL_CODES.
const monitoringPlugin = {
  requestDidStart() {
    const start = Date.now();
    return {
      didEncounterErrors(ctx) {
        for (const err of ctx.errors || []) {
          const code = err.extensions?.code;
          if (code && IGNORED_GQL_CODES.has(code)) continue;
          const original = err.originalError || err;
          record({
            source: 'server',
            name: original.name || 'Error',
            message: err.message,
            stack: original.stack,
            operation: ctx.operationName || (err.path ? err.path.join('.') : null),
            userAgent: ctx.request?.http?.headers?.get?.('user-agent'),
            userId: ctx.context?.user?.id,
          });
        }
      },
      willSendResponse(ctx) {
        const duration = Date.now() - start;
        if (duration < SLOW_MS || ctx.operationName === 'IntrospectionQuery') return;
        const op = ctx.operationName || 'anonymous';
        record({
          source: 'slow',
          name: 'SlowOperation',
          message: `${op} took ${duration}ms`,
          operation: op,
          durationMs: duration,
          userId: ctx.context?.user?.id,
        });
      },
    };
  },
};

function startMonitoring() {
  setInterval(() => {
    flush().catch((err) => logger.warn({ err: err.message }, '[monitoring] flush failed'));
    flushEvents().catch((err) => logger.warn({ err: err.message }, '[monitoring] flush failed'));
  }, FLUSH_MS).unref();
  setTimeout(cleanup, 60 * 1000).unref();
  setInterval(cleanup, CLEANUP_EVERY_MS).unref();
}

module.exports = {
  record,
  recordActivity,
  recordVisit,
  recordEvent,
  flush,
  flushEvents,
  cleanup,
  monitoringPlugin,
  startMonitoring,
  // exported for tests
  normalizeMessage,
  fingerprintOf,
  CLIENT_NOISE,
  IGNORED_GQL_CODES,
  SLOW_MS,
  RETENTION_DAYS,
};
