'use strict';

// Anonymous daily counters for the support funnel on the admin Monitoring page.
module.exports = {
  async up(queryInterface, Sequelize) {
    const tables = (await queryInterface.showAllTables()).map((t) =>
      typeof t === 'string' ? t : t.tableName
    );
    if (tables.includes('DailyEventCounts')) return;
    await queryInterface.createTable('DailyEventCounts', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
      day: { type: Sequelize.DATEONLY, allowNull: false },
      event: { type: Sequelize.STRING(40), allowNull: false },
      source: { type: Sequelize.STRING(40), allowNull: false },
      via: { type: Sequelize.STRING(40), allowNull: false, defaultValue: '' },
      count: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
    });
    await queryInterface.addIndex('DailyEventCounts', ['day', 'event', 'source', 'via'], {
      unique: true,
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('DailyEventCounts');
  },
};
