'use strict';
const { Model, DataTypes } = require('sequelize');

// One row per (user, UTC day) the user made an authenticated request.
// Daily active users = row count per day. Pruned after 90 days.
module.exports = (sequelize) => {
  class UserDailyActivity extends Model {}

  UserDailyActivity.init(
    {
      userId: { type: DataTypes.INTEGER, primaryKey: true },
      day: { type: DataTypes.DATEONLY, primaryKey: true },
    },
    {
      sequelize,
      modelName: 'UserDailyActivity',
      tableName: 'UserDailyActivity',
      timestamps: false,
      indexes: [{ fields: ['day'] }],
    }
  );

  return UserDailyActivity;
};
