'use strict';
const { Model, DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  class SiteStats extends Model {}

  SiteStats.init(
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false,
      },
      visitCount: {
        type: DataTypes.BIGINT,
        allowNull: false,
        defaultValue: 0,
      },
      teamsBalanced: {
        type: DataTypes.BIGINT,
        allowNull: false,
        defaultValue: 0,
      },
      // Last weekly wiki icon repair sweep (utils/repairWikiIcon.js).
      lastIconSweepAt: {
        type: DataTypes.DATE,
        allowNull: true,
      },
    },
    {
      sequelize,
      modelName: 'SiteStats',
      tableName: 'SiteStats',
      timestamps: true,
    }
  );

  return SiteStats;
};
