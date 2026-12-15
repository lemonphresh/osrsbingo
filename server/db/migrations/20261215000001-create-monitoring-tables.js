'use strict';

// Admin Monitoring page: grouped error/slow-request issues, their per-day
// counts, daily site visits, per-user daily activity, and Users.lastSeenAt.
// Idempotent so it's safe on dev DBs that sequelize.sync() already altered.

module.exports = {
  async up(queryInterface, Sequelize) {
    const tables = (await queryInterface.showAllTables()).map((t) =>
      typeof t === 'string' ? t : t.tableName
    );

    if (!tables.includes('MonitorIssues')) {
      await queryInterface.createTable('MonitorIssues', {
        id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
        fingerprint: { type: Sequelize.STRING(64), allowNull: false, unique: true },
        source: { type: Sequelize.STRING(16), allowNull: false },
        name: { type: Sequelize.STRING },
        message: { type: Sequelize.TEXT },
        stack: { type: Sequelize.TEXT },
        operation: { type: Sequelize.STRING },
        lastUrl: { type: Sequelize.TEXT },
        lastUserAgent: { type: Sequelize.TEXT },
        lastUserId: { type: Sequelize.INTEGER },
        count: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
        firstSeenAt: { type: Sequelize.DATE, allowNull: false },
        lastSeenAt: { type: Sequelize.DATE, allowNull: false },
        lastDurationMs: { type: Sequelize.INTEGER },
        maxDurationMs: { type: Sequelize.INTEGER },
        resolvedAt: { type: Sequelize.DATE },
        createdAt: { type: Sequelize.DATE, allowNull: false },
        updatedAt: { type: Sequelize.DATE, allowNull: false },
      });
      await queryInterface.addIndex('MonitorIssues', ['lastSeenAt']);
    }

    if (!tables.includes('MonitorIssueDaily')) {
      await queryInterface.createTable('MonitorIssueDaily', {
        id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
        issueId: {
          type: Sequelize.INTEGER,
          allowNull: false,
          references: { model: 'MonitorIssues', key: 'id' },
          onDelete: 'CASCADE',
        },
        day: { type: Sequelize.DATEONLY, allowNull: false },
        count: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      });
      await queryInterface.addIndex('MonitorIssueDaily', ['issueId', 'day'], { unique: true });
      await queryInterface.addIndex('MonitorIssueDaily', ['day']);
    }

    if (!tables.includes('DailySiteStats')) {
      await queryInterface.createTable('DailySiteStats', {
        day: { type: Sequelize.DATEONLY, primaryKey: true },
        visits: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      });
    }

    if (!tables.includes('UserDailyActivity')) {
      await queryInterface.createTable('UserDailyActivity', {
        userId: { type: Sequelize.INTEGER, primaryKey: true },
        day: { type: Sequelize.DATEONLY, primaryKey: true },
      });
      await queryInterface.addIndex('UserDailyActivity', ['day']);
    }

    const users = await queryInterface.describeTable('Users');
    if (!users.lastSeenAt) {
      await queryInterface.addColumn('Users', 'lastSeenAt', { type: Sequelize.DATE, allowNull: true });
    }
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('Users', 'lastSeenAt');
    await queryInterface.dropTable('UserDailyActivity');
    await queryInterface.dropTable('DailySiteStats');
    await queryInterface.dropTable('MonitorIssueDaily');
    await queryInterface.dropTable('MonitorIssues');
  },
};
