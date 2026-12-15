'use strict';
const { Model, DataTypes } = require('sequelize');

// Anonymous per-day counters for product events (e.g. the support funnel).
// One row per (UTC day, event, source, via). No user ids, by design.
//   event:  'support_link' | 'support_view' | 'support_pay'
//   source: where it happened (placement, or pay method for support_pay)
//   via:    the placement that led here ('' when not applicable, 'direct'
//           when nothing did)
module.exports = (sequelize) => {
  class DailyEventCount extends Model {}

  DailyEventCount.init(
    {
      day: { type: DataTypes.DATEONLY, allowNull: false },
      event: { type: DataTypes.STRING(40), allowNull: false },
      source: { type: DataTypes.STRING(40), allowNull: false },
      via: { type: DataTypes.STRING(40), allowNull: false, defaultValue: '' },
      count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    },
    {
      sequelize,
      modelName: 'DailyEventCount',
      tableName: 'DailyEventCounts',
      timestamps: false,
      indexes: [{ unique: true, fields: ['day', 'event', 'source', 'via'] }],
    }
  );

  return DailyEventCount;
};
