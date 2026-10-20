'use strict';

const { GRActivity } = require('../../../db/models');
const { pubsub } = require('../../pubsub');
const logger = require('../../../utils/logger');

async function logGRActivity(eventId, teamId, type, data = {}) {
  const activity = {
    id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    eventId,
    teamId,
    type,
    data,
    timestamp: new Date().toISOString(),
  };

  try {
    await GRActivity.create(activity);
  } catch (err) {
    logger.error('❌ Failed to save activity:', err.message);
  }

  await pubsub.publish(`GR_ACTIVITY_${eventId}`, { grActivity: activity });
  return activity;
}

module.exports = { logGRActivity };
