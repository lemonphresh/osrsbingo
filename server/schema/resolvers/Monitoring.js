// Admin Monitoring page: usage charts and grouped error / slow-request issues.
// Site admins only. Data is written by utils/monitoring.js.

const { AuthenticationError, ForbiddenError, UserInputError } = require('apollo-server-express');
const models = require('../../db/models');
const logger = require('../../utils/logger');

const { sequelize, MonitorIssue, User } = models;

const DAY_MS = 24 * 60 * 60 * 1000;
const OVERVIEW_CACHE_MS = 60 * 1000;
const TREND_DAYS = 14;

function requireAdmin(context) {
  if (!context?.user) throw new AuthenticationError('Must be logged in');
  if (!context.user.admin) throw new ForbiddenError('Admin only');
}

const utcDay = (d) => d.toISOString().slice(0, 10);

function dayRange(days) {
  const out = [];
  const now = Date.now();
  for (let i = days - 1; i >= 0; i--) out.push(utcDay(new Date(now - i * DAY_MS)));
  return out;
}

// Content tables graphed as "created per day". Key = field on MonitorDay.
const CONTENT_SERIES = [
  ['signups', 'User'],
  ['boards', 'BingoBoard'],
  ['grEvents', 'GREvent'],
  ['cfEvents', 'CFEvent'],
  ['bsEvents', 'BSEvent'],
  ['draftRooms', 'DraftRoom'],
  ['groupDashboards', 'GroupDashboard'],
  ['whodunnitCases', 'WhodunnitCampaign'],
];

async function countsByDay(sql, bind) {
  const [rows] = await sequelize.query(sql, { bind });
  return new Map(rows.map((r) => [r.day, Number(r.count) || 0]));
}

async function createdPerDay(modelName, startDay) {
  const model = models[modelName];
  if (!model) return new Map();
  return countsByDay(
    `SELECT to_char(("createdAt" AT TIME ZONE 'UTC')::date, 'YYYY-MM-DD') AS day, COUNT(*) AS count
     FROM "${model.tableName}" WHERE "createdAt" >= $1::date GROUP BY 1`,
    [startDay]
  );
}

const overviewCache = new Map(); // days -> { at, data }

async function buildOverview(days) {
  const range = dayRange(days);
  const startDay = range[0];
  const todayStr = range[range.length - 1];

  const [content, active, visits, errorRows] = await Promise.all([
    Promise.all(CONTENT_SERIES.map(([, m]) => createdPerDay(m, startDay))),
    countsByDay(
      `SELECT to_char(day, 'YYYY-MM-DD') AS day, COUNT(*) AS count
       FROM "UserDailyActivity" WHERE day >= $1::date GROUP BY 1`,
      [startDay]
    ),
    countsByDay(
      `SELECT to_char(day, 'YYYY-MM-DD') AS day, visits AS count
       FROM "DailySiteStats" WHERE day >= $1::date`,
      [startDay]
    ),
    sequelize.query(
      `SELECT to_char(d.day, 'YYYY-MM-DD') AS day, i.source, SUM(d.count) AS count
       FROM "MonitorIssueDaily" d JOIN "MonitorIssues" i ON i.id = d."issueId"
       WHERE d.day >= $1::date GROUP BY 1, 2`,
      { bind: [startDay] }
    ),
  ]);

  const errors = { client: new Map(), server: new Map(), slow: new Map() };
  for (const r of errorRows[0]) errors[r.source]?.set(r.day, Number(r.count) || 0);

  const series = range.map((day) => {
    const row = { day };
    CONTENT_SERIES.forEach(([key], i) => {
      row[key] = content[i].get(day) || 0;
    });
    row.activeUsers = active.get(day) || 0;
    row.visits = visits.get(day) || 0;
    row.clientErrors = errors.client.get(day) || 0;
    row.serverErrors = errors.server.get(day) || 0;
    row.slowRequests = errors.slow.get(day) || 0;
    return row;
  });

  const [[distinct]] = await sequelize.query(
    `SELECT
       COUNT(DISTINCT "userId") FILTER (WHERE day >= $1::date) AS active7,
       COUNT(DISTINCT "userId") AS active30
     FROM "UserDailyActivity" WHERE day >= $2::date`,
    { bind: [utcDay(new Date(Date.now() - 6 * DAY_MS)), utcDay(new Date(Date.now() - 29 * DAY_MS))] }
  );
  const [totalUsers, openIssues] = await Promise.all([
    User.count(),
    MonitorIssue.count({ where: { resolvedAt: null } }),
  ]);
  const todayRow = series[series.length - 1];

  return {
    days: series,
    totals: {
      totalUsers,
      activeToday: todayRow.day === todayStr ? todayRow.activeUsers : 0,
      active7d: Number(distinct?.active7) || 0,
      active30d: Number(distinct?.active30) || 0,
      visitsToday: todayRow.visits,
      openIssues,
    },
  };
}

function serializeIssue(issue, trendMap, userNames) {
  const iso = (d) => (d ? new Date(d).toISOString() : null);
  return {
    id: issue.id,
    source: issue.source,
    name: issue.name,
    message: issue.message,
    stack: issue.stack,
    operation: issue.operation,
    lastUrl: issue.lastUrl,
    lastUserAgent: issue.lastUserAgent,
    lastUserId: issue.lastUserId,
    lastUserName: issue.lastUserId ? userNames.get(issue.lastUserId) || null : null,
    count: issue.count,
    firstSeenAt: iso(issue.firstSeenAt),
    lastSeenAt: iso(issue.lastSeenAt),
    resolvedAt: iso(issue.resolvedAt),
    lastDurationMs: issue.lastDurationMs,
    maxDurationMs: issue.maxDurationMs,
    trend: trendMap ? dayRange(TREND_DAYS).map((d) => trendMap.get(d) || 0) : [],
  };
}

async function hydrateIssues(issues) {
  if (issues.length === 0) return [];
  const ids = issues.map((i) => i.id);
  const [trendRows] = await sequelize.query(
    `SELECT "issueId", to_char(day, 'YYYY-MM-DD') AS day, count FROM "MonitorIssueDaily"
     WHERE "issueId" = ANY($1::int[]) AND day >= $2::date`,
    { bind: [ids, dayRange(TREND_DAYS)[0]] }
  );
  const trends = new Map();
  for (const r of trendRows) {
    if (!trends.has(r.issueId)) trends.set(r.issueId, new Map());
    trends.get(r.issueId).set(r.day, Number(r.count) || 0);
  }
  const userIds = [...new Set(issues.map((i) => i.lastUserId).filter(Boolean))];
  const users = userIds.length
    ? await User.findAll({ where: { id: userIds }, attributes: ['id', 'displayName', 'username'] })
    : [];
  const userNames = new Map(users.map((u) => [u.id, u.displayName || u.username]));
  return issues.map((i) => serializeIssue(i, trends.get(i.id), userNames));
}

// Support funnel: visits -> /support views -> pay link clicks, broken down
// by the placement that led there. Built from DailyEventCounts.
async function buildSupportFunnel(days) {
  const range = dayRange(days);
  const startDay = range[0];
  const [[eventRows], visits] = await Promise.all([
    sequelize.query(
      `SELECT to_char(day, 'YYYY-MM-DD') AS day, event, source, via, count
       FROM "DailyEventCounts" WHERE day >= $1::date`,
      { bind: [startDay] }
    ),
    countsByDay(
      `SELECT to_char(day, 'YYYY-MM-DD') AS day, visits AS count
       FROM "DailySiteStats" WHERE day >= $1::date`,
      [startDay]
    ),
  ]);

  const perDay = new Map(range.map((d) => [d, { day: d, visits: visits.get(d) || 0, linkClicks: 0, views: 0, payClicks: 0 }]));
  const placements = new Map();
  const methods = new Map();
  const place = (name) => {
    if (!placements.has(name)) placements.set(name, { placement: name, linkClicks: 0, views: 0, payClicks: 0 });
    return placements.get(name);
  };

  for (const r of eventRows) {
    const n = Number(r.count) || 0;
    const d = perDay.get(r.day);
    if (r.event === 'support_link') {
      if (d) d.linkClicks += n;
      place(r.source).linkClicks += n;
    } else if (r.event === 'support_view') {
      if (d) d.views += n;
      place(r.via || 'direct').views += n;
    } else if (r.event === 'support_pay') {
      if (d) d.payClicks += n;
      place(r.via || 'direct').payClicks += n;
      methods.set(r.source, (methods.get(r.source) || 0) + n);
    }
  }

  const series = [...perDay.values()];
  const total = (k) => series.reduce((s, d) => s + d[k], 0);
  return {
    days: series,
    totals: {
      visits: total('visits'),
      linkClicks: total('linkClicks'),
      views: total('views'),
      payClicks: total('payClicks'),
    },
    placements: [...placements.values()].sort(
      (a, b) => b.payClicks - a.payClicks || b.views - a.views || b.linkClicks - a.linkClicks
    ),
    payMethods: [...methods.entries()]
      .map(([method, clicks]) => ({ method, clicks }))
      .sort((a, b) => b.clicks - a.clicks),
  };
}

function serializeKofiTip(r) {
  return {
    id: r.id,
    publicName: r.publicName,
    amount: Number.parseFloat(r.amount),
    currency: r.currency,
    type: r.type,
    isSubscription: r.isSubscription,
    hidden: r.hidden,
    channel: r.channel || 'kofi',
    manual: !!r.manual,
    receivedAt: new Date(r.receivedAt).toISOString(),
  };
}

const TIP_CHANNELS = new Set(['kofi', 'cashapp']);

function invalidateTipCaches() {
  const sp = require('../../utils/supportProgress');
  sp.invalidateSupportProgress();
  sp.invalidateRecentTips();
}

module.exports = {
  Query: {
    // Public (no admin check): the nav banner shows it to everyone.
    supportProgress: () => require('../../utils/supportProgress').getSupportProgress(),
    recentTips: () => require('../../utils/supportProgress').getRecentTips(),

    monitorKofiTips: async (_, { limit = 50 }, context) => {
      requireAdmin(context);
      const rows = await models.KofiDonation.findAll({
        order: [['receivedAt', 'DESC']],
        limit: Math.min(200, Math.max(1, limit)),
      });
      return rows.map(serializeKofiTip);
    },

    monitorSupportFunnel: async (_, { days = 30 }, context) => {
      requireAdmin(context);
      return buildSupportFunnel(Math.min(90, Math.max(7, days)));
    },

    monitorOverview: async (_, { days = 30 }, context) => {
      requireAdmin(context);
      const span = Math.min(90, Math.max(7, days));
      const cached = overviewCache.get(span);
      if (cached && Date.now() - cached.at < OVERVIEW_CACHE_MS) return cached.data;
      try {
        const data = await buildOverview(span);
        overviewCache.set(span, { at: Date.now(), data });
        return data;
      } catch (err) {
        logger.error({ err: err.message }, '[monitorOverview] failed');
        throw err;
      }
    },

    monitorIssues: async (_, { source, status = 'open', limit = 50 }, context) => {
      requireAdmin(context);
      const where = {};
      if (source) where.source = source;
      if (status === 'open') where.resolvedAt = null;
      if (status === 'resolved') where.resolvedAt = { [require('sequelize').Op.ne]: null };
      const issues = await MonitorIssue.findAll({
        where,
        order: [['lastSeenAt', 'DESC']],
        limit: Math.min(200, Math.max(1, limit)),
      });
      return hydrateIssues(issues);
    },
  },

  Mutation: {
    resolveMonitorIssue: async (_, { id, resolved }, context) => {
      requireAdmin(context);
      const issue = await MonitorIssue.findByPk(id);
      if (!issue) throw new UserInputError('Issue not found');
      await issue.update({ resolvedAt: resolved ? new Date() : null });
      const [hydrated] = await hydrateIssues([issue]);
      return hydrated;
    },

    setKofiTipHidden: async (_, { id, hidden }, context) => {
      requireAdmin(context);
      const tip = await models.KofiDonation.findByPk(id);
      if (!tip) throw new UserInputError('Tip not found');
      await tip.update({ hidden });
      require('../../utils/supportProgress').invalidateRecentTips();
      return serializeKofiTip(tip);
    },

    // For tips the webhook never saw: ones from before it went live, and
    // Cash App (no webhook). Counts toward the meter like any other tip.
    addManualTip: async (_, { input }, context) => {
      requireAdmin(context);
      const amount = Number(input.amount);
      if (!Number.isFinite(amount) || amount <= 0 || amount > 10000) {
        throw new UserInputError('Amount must be between 0 and 10,000');
      }
      const currency = String(input.currency || 'USD').trim().toUpperCase();
      if (!/^[A-Z]{3}$/.test(currency)) throw new UserInputError('Currency must be a 3-letter code');
      const channel = String(input.channel || 'kofi').toLowerCase();
      if (!TIP_CHANNELS.has(channel)) throw new UserInputError('Channel must be kofi or cashapp');

      let receivedAt = new Date();
      if (input.date) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) throw new UserInputError('Date must be YYYY-MM-DD');
        // Midday UTC so the tip lands in the intended month in any timezone.
        receivedAt = new Date(`${input.date}T12:00:00Z`);
        if (Number.isNaN(receivedAt.getTime())) throw new UserInputError('Invalid date');
        if (receivedAt.getTime() > Date.now() + DAY_MS) throw new UserInputError('Date is in the future');
      }

      const name = String(input.publicName || '')
        .replace(/[\u0000-\u001f\u007f]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 40);

      const tip = await models.KofiDonation.create({
        kofiTransactionId: `manual-${require('crypto').randomUUID()}`,
        type: 'Donation',
        amount: amount.toFixed(2),
        currency,
        isSubscription: false,
        receivedAt,
        publicName: name || null,
        channel,
        manual: true,
      });
      invalidateTipCaches();
      return serializeKofiTip(tip);
    },

    // Only manual entries can be deleted (for typos). Webhook tips can be
    // hidden but not removed, since Ko-fi won't send them again.
    deleteManualTip: async (_, { id }, context) => {
      requireAdmin(context);
      const count = await models.KofiDonation.destroy({ where: { id, manual: true } });
      if (count) invalidateTipCaches();
      return count > 0;
    },

    deleteMonitorIssue: async (_, { id }, context) => {
      requireAdmin(context);
      const count = await MonitorIssue.destroy({ where: { id } });
      return count > 0;
    },
  },
};
