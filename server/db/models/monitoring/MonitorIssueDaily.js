'use strict';
const { Model, DataTypes } = require('sequelize');

// Per-day occurrence counts for a MonitorIssue (UTC days). Powers the error
// trend chart and per-issue sparklines.
module.exports = (sequelize) => {
  class MonitorIssueDaily extends Model {
    static associate(models) {
      MonitorIssueDaily.belongsTo(models.MonitorIssue, { foreignKey: 'issueId', as: 'issue' });
    }
  }

  MonitorIssueDaily.init(
    {
      issueId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: 'MonitorIssues', key: 'id' },
        onDelete: 'CASCADE',
      },
      day: { type: DataTypes.DATEONLY, allowNull: false },
      count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    },
    {
      sequelize,
      modelName: 'MonitorIssueDaily',
      tableName: 'MonitorIssueDaily',
      timestamps: false,
      indexes: [{ unique: true, fields: ['issueId', 'day'] }, { fields: ['day'] }],
    }
  );

  return MonitorIssueDaily;
};
