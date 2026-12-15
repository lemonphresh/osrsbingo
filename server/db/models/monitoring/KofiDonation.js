'use strict';
const { Model, DataTypes } = require('sequelize');

// One row per Ko-fi payment received via webhook (routes/kofi.js). Powers the
// monthly support meter and the recent-tips strip. Stores no emails or
// messages; the supporter's display name is kept only when they chose to be
// public on Ko-fi (is_public), and admins can hide any tip from the strip.
module.exports = (sequelize) => {
  class KofiDonation extends Model {}

  KofiDonation.init(
    {
      kofiTransactionId: { type: DataTypes.STRING(100), allowNull: false, unique: true },
      // 'Donation' | 'Subscription' | 'Commission' | 'Shop Order'
      type: { type: DataTypes.STRING(40), allowNull: false },
      amount: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
      currency: { type: DataTypes.STRING(8), allowNull: false },
      isSubscription: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      receivedAt: { type: DataTypes.DATE, allowNull: false },
      // Ko-fi display name, only when the supporter opted to be public.
      publicName: { type: DataTypes.STRING(60), allowNull: true },
      // Admin-hidden from the public recent-tips strip.
      hidden: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      // Where the money came in: 'kofi' | 'cashapp'.
      channel: { type: DataTypes.STRING(16), allowNull: false, defaultValue: 'kofi' },
      // Entered by an admin (tips from before the webhook, Cash App) rather
      // than received via webhook. Only manual entries can be deleted.
      manual: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    },
    { sequelize, modelName: 'KofiDonation', tableName: 'KofiDonations' }
  );

  return KofiDonation;
};
