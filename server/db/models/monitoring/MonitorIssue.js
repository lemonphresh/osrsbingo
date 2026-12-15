'use strict';
const { Model, DataTypes } = require('sequelize');

// One row per distinct problem (grouped by fingerprint), Sentry-style.
// Written by utils/monitoring.js, read by the admin Monitoring page.
module.exports = (sequelize) => {
  class MonitorIssue extends Model {
    static associate(models) {
      MonitorIssue.hasMany(models.MonitorIssueDaily, { foreignKey: 'issueId', as: 'daily' });
    }
  }

  MonitorIssue.init(
    {
      fingerprint: { type: DataTypes.STRING(64), allowNull: false, unique: true },
      // 'client' | 'server' | 'slow'
      source: { type: DataTypes.STRING(16), allowNull: false },
      name: { type: DataTypes.STRING },
      message: { type: DataTypes.TEXT },
      stack: { type: DataTypes.TEXT },
      operation: { type: DataTypes.STRING },
      lastUrl: { type: DataTypes.TEXT },
      lastUserAgent: { type: DataTypes.TEXT },
      lastUserId: { type: DataTypes.INTEGER },
      count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
      firstSeenAt: { type: DataTypes.DATE, allowNull: false },
      lastSeenAt: { type: DataTypes.DATE, allowNull: false },
      lastDurationMs: { type: DataTypes.INTEGER },
      maxDurationMs: { type: DataTypes.INTEGER },
      resolvedAt: { type: DataTypes.DATE },
    },
    { sequelize, modelName: 'MonitorIssue', tableName: 'MonitorIssues' }
  );

  return MonitorIssue;
};
