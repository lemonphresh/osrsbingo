'use strict';

// Ko-fi webhook receiver (Ko-fi → Settings → API → Webhooks).
//
// Ko-fi POSTs application/x-www-form-urlencoded with a single `data` field
// holding a JSON string. We verify its verification_token against
// KOFI_VERIFICATION_TOKEN, then store the payment for the monthly support
// meter: amount/currency/type, plus the display name only when the supporter
// chose to be public on Ko-fi. Emails and messages are never stored. Ko-fi retries on non-200, and retries reuse
// the same kofi_transaction_id, so inserts are idempotent.

const crypto = require('crypto');
const express = require('express');
const logger = require('../utils/logger');
const { invalidateSupportProgress, invalidateRecentTips } = require('../utils/supportProgress');

const router = express.Router();

// Display names go on the public recent-tips strip: trim, collapse
// whitespace, strip control characters, cap length.
function cleanName(name) {
  const s = String(name || '')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 40);
  return s || null;
}

function tokensMatch(a, b) {
  const x = Buffer.from(String(a || ''));
  const y = Buffer.from(String(b || ''));
  return x.length === y.length && x.length > 0 && crypto.timingSafeEqual(x, y);
}

router.post('/webhook', express.urlencoded({ extended: false, limit: '50kb' }), async (req, res) => {
  const expected = process.env.KOFI_VERIFICATION_TOKEN;
  if (!expected) {
    logger.error('[kofi] KOFI_VERIFICATION_TOKEN is not set; rejecting webhook');
    return res.status(503).end();
  }

  let payload;
  try {
    payload = JSON.parse(req.body?.data || '');
  } catch {
    return res.status(400).end();
  }

  if (!tokensMatch(payload.verification_token, expected)) {
    logger.warn('[kofi] webhook with bad verification token');
    return res.status(401).end();
  }

  const amount = Number.parseFloat(payload.amount);
  const txId = payload.kofi_transaction_id || payload.message_id;
  if (!txId || !Number.isFinite(amount)) {
    logger.warn({ type: payload.type }, '[kofi] webhook missing transaction id or amount');
    return res.status(200).end(); // don't make Ko-fi retry a payload we can't use
  }

  try {
    const { KofiDonation } = require('../db/models');
    const parsedAt = new Date(payload.timestamp);
    const [, created] = await KofiDonation.findOrCreate({
      where: { kofiTransactionId: String(txId).slice(0, 100) },
      defaults: {
        type: String(payload.type || 'Donation').slice(0, 40),
        amount: amount.toFixed(2),
        currency: String(payload.currency || 'USD').toUpperCase().slice(0, 8),
        isSubscription: payload.is_subscription_payment === true,
        receivedAt: Number.isNaN(parsedAt.getTime()) ? new Date() : parsedAt,
        publicName: payload.is_public === true ? cleanName(payload.from_name) : null,
      },
    });
    if (created) {
      invalidateSupportProgress();
      invalidateRecentTips();
      logger.info({ type: payload.type, amount, currency: payload.currency }, '[kofi] payment recorded');
    }
    return res.status(200).end();
  } catch (err) {
    logger.error({ err: err.message }, '[kofi] failed to store payment');
    return res.status(500).end(); // let Ko-fi retry
  }
});

module.exports = router;
