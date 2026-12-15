'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    // Timestamp of the last weekly wiki icon repair sweep (utils/repairWikiIcon.js).
    // Stored in the DB so restarts and deploys don't re-trigger the sweep.
    const table = await queryInterface.describeTable('SiteStats');
    if (table.lastIconSweepAt) return;
    await queryInterface.addColumn('SiteStats', 'lastIconSweepAt', {
      type: Sequelize.DATE,
      allowNull: true,
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('SiteStats', 'lastIconSweepAt');
  },
};
