'use strict';
const { Model, DataTypes } = require('sequelize');

// Per-day site counters (UTC days). SiteStats.visitCount is the all-time
// total; this keeps the daily history for the Monitoring page charts.
module.exports = (sequelize) => {
  class DailySiteStat extends Model {}

  DailySiteStat.init(
    {
      day: { type: DataTypes.DATEONLY, primaryKey: true },
      visits: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    },
    { sequelize, modelName: 'DailySiteStat', tableName: 'DailySiteStats', timestamps: false }
  );

  return DailySiteStat;
};
