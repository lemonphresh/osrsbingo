'use strict';

// Monthly support meter: Ko-fi payments received this calendar month (UTC)
// against the monthly running-cost goal. Public: shown in the nav banner.
//
// Only payments in GOAL_CURRENCY count toward the meter (Ko-fi lets
// supporters pay in other currencies; we don't convert). Cash App and other
// channels aren't included since they have no webhook.

const logger = require('./logger');

const GOAL_CURRENCY = 'USD';
const CACHE_MS = 5 * 60 * 1000;
const goal = () => {
  const n = Number.parseFloat(process.env.SUPPORT_MONTHLY_GOAL);
  return Number.isFinite(n) && n > 0 ? n : 90;
};

let cache = null; // { at, data }

function invalidateSupportProgress() {
  cache = null;
}

async function getSupportProgress() {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.data;
  const { sequelize } = require('../db/models');
  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  let raised = 0;
  try {
    const [[row]] = await sequelize.query(
      `SELECT COALESCE(SUM(amount), 0) AS total FROM "KofiDonations"
       WHERE "receivedAt" >= $1 AND currency = $2`,
      { bind: [monthStart, GOAL_CURRENCY] }
    );
    raised = Number.parseFloat(row?.total) || 0;
  } catch (err) {
    logger.warn({ err: err.message }, '[supportProgress] query failed');
  }
  const g = goal();
  const data = {
    month: monthStart.toISOString().slice(0, 7),
    raised: Math.round(raised * 100) / 100,
    goal: g,
    currency: GOAL_CURRENCY,
    percent: Math.min(100, Math.round((raised / g) * 100)),
  };
  cache = { at: Date.now(), data };
  return data;
}

// ── Recent tips (public strip) ───────────────────────────────────────────
// Last few public, non-hidden Ko-fi payments from the past 60 days. Name and
// amount only. Supporters who weren't public on Ko-fi are left out entirely.

const RECENT_LIMIT = 8;
const RECENT_WINDOW_MS = 60 * 24 * 60 * 60 * 1000;
let tipsCache = null; // { at, data }

function invalidateRecentTips() {
  tipsCache = null;
}

async function getRecentTips() {
  if (tipsCache && Date.now() - tipsCache.at < CACHE_MS) return tipsCache.data;
  const { KofiDonation } = require('../db/models');
  const { Op } = require('sequelize');
  let data = [];
  try {
    const rows = await KofiDonation.findAll({
      where: {
        publicName: { [Op.ne]: null },
        hidden: false,
        receivedAt: { [Op.gte]: new Date(Date.now() - RECENT_WINDOW_MS) },
      },
      order: [['receivedAt', 'DESC']],
      limit: RECENT_LIMIT,
    });
    data = rows.map((r) => ({
      id: r.id,
      name: r.publicName,
      amount: Number.parseFloat(r.amount),
      currency: r.currency,
      isSubscription: r.isSubscription,
      receivedAt: r.receivedAt.toISOString(),
    }));
  } catch (err) {
    logger.warn({ err: err.message }, '[recentTips] query failed');
  }
  tipsCache = { at: Date.now(), data };
  return data;
}

module.exports = {
  getSupportProgress,
  invalidateSupportProgress,
  getRecentTips,
  invalidateRecentTips,
};
