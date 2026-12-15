'use strict';

// Ko-fi webhook payments for the monthly support meter. No PII stored.
module.exports = {
  async up(queryInterface, Sequelize) {
    const tables = (await queryInterface.showAllTables()).map((t) =>
      typeof t === 'string' ? t : t.tableName
    );
    if (tables.includes('KofiDonations')) {
      // Dev DBs that ran an earlier draft of this migration.
      const cols = await queryInterface.describeTable('KofiDonations');
      if (!cols.publicName) {
        await queryInterface.addColumn('KofiDonations', 'publicName', {
          type: Sequelize.STRING(60),
          allowNull: true,
        });
      }
      if (!cols.hidden) {
        await queryInterface.addColumn('KofiDonations', 'hidden', {
          type: Sequelize.BOOLEAN,
          allowNull: false,
          defaultValue: false,
        });
      }
      if (!cols.channel) {
        await queryInterface.addColumn('KofiDonations', 'channel', {
          type: Sequelize.STRING(16),
          allowNull: false,
          defaultValue: 'kofi',
        });
      }
      if (!cols.manual) {
        await queryInterface.addColumn('KofiDonations', 'manual', {
          type: Sequelize.BOOLEAN,
          allowNull: false,
          defaultValue: false,
        });
      }
      return;
    }
    await queryInterface.createTable('KofiDonations', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
      kofiTransactionId: { type: Sequelize.STRING(100), allowNull: false, unique: true },
      type: { type: Sequelize.STRING(40), allowNull: false },
      amount: { type: Sequelize.DECIMAL(10, 2), allowNull: false },
      currency: { type: Sequelize.STRING(8), allowNull: false },
      isSubscription: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      receivedAt: { type: Sequelize.DATE, allowNull: false },
      publicName: { type: Sequelize.STRING(60), allowNull: true },
      hidden: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      channel: { type: Sequelize.STRING(16), allowNull: false, defaultValue: 'kofi' },
      manual: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      createdAt: { type: Sequelize.DATE, allowNull: false },
      updatedAt: { type: Sequelize.DATE, allowNull: false },
    });
    await queryInterface.addIndex('KofiDonations', ['receivedAt']);
  },

  async down(queryInterface) {
    await queryInterface.dropTable('KofiDonations');
  },
};
