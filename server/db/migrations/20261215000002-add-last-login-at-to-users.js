'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    // Set on every successful login/signup. Shown on /admin/users.
    const users = await queryInterface.describeTable('Users');
    if (users.lastLoginAt) return;
    await queryInterface.addColumn('Users', 'lastLoginAt', { type: Sequelize.DATE, allowNull: true });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('Users', 'lastLoginAt');
  },
};
