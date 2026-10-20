jest.mock('../db/models', () => ({
  GREvent: {},
  GRTeam: {},
  GRNode: {},
  GRSubmission: {},
  GRActivity: {},
  User: {},
}));

jest.mock('../utils/gielinorRush/grMapGenerator', () => ({ generateMap: jest.fn() }));
jest.mock('../utils/gielinorRush/objectiveBuilder', () => ({
  getDefaultContentSelections: jest.fn(),
}));
jest.mock('../utils/gielinorRush/buffHelpers', () => ({
  createBuff: jest.fn(),
  canApplyBuff: jest.fn(),
}));
jest.mock('../utils/gielinorRush/nodeCache', () => ({ invalidateEventNodes: jest.fn() }));
jest.mock('../utils/discordNotifications', () => ({
  sendSubmissionApprovalNotification: jest.fn(),
  sendSubmissionDenialNotification: jest.fn(),
  sendNodeCompletionNotification: jest.fn(),
  sendAllNodesCompletedNotification: jest.fn(),
}));
jest.mock('../schema/pubsub', () => ({ pubsub: { publish: jest.fn() } }));
jest.mock('../../bot/utils/verify', () => ({
  verifyGuild: jest.fn(),
  checkEventChannels: jest.fn(),
}));
jest.mock('../../bot/verify', () => ({
  sendLaunchMessage: jest.fn(),
  sendCompleteMessage: jest.fn(),
}));
jest.mock('../utils/logger', () => ({
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
}));

const resolvers = require('../schema/resolvers/GielinorRush');
const queries = require('../schema/resolvers/gielinorRush/queries');
const lifecycle = require('../schema/resolvers/gielinorRush/lifecycle');
const teams = require('../schema/resolvers/gielinorRush/teams');
const staff = require('../schema/resolvers/gielinorRush/staff');
const submissions = require('../schema/resolvers/gielinorRush/submissions');
const buffs = require('../schema/resolvers/gielinorRush/buffs');
const nodes = require('../schema/resolvers/gielinorRush/nodes');
const inns = require('../schema/resolvers/gielinorRush/inns');

const EXPECTED_QUERIES = [
  'checkDiscordChannels',
  'getAllGREvents',
  'getAllSubmissions',
  'getAssociatedGREvents',
  'getGRActivities',
  'getGREvent',
  'getGREventLeaderboard',
  'getGRTeam',
  'getMyGREvents',
  'getNodeSubmissionSummaries',
  'getNodeSubmissions',
  'getPendingSubmissions',
  'verifyDiscordGuild',
];

const EXPECTED_MUTATIONS = [
  'addEventAdmin',
  'addEventRef',
  'addNodeComment',
  'adminCompleteNode',
  'adminGiveBuff',
  'adminRefundInnPurchase',
  'adminRemoveBuff',
  'adminRemoveBuffFromNode',
  'adminRepairLocationGroupAvailability',
  'adminRestoreLocationGroupSiblings',
  'adminSilentReCompleteNode',
  'adminUncompleteNode',
  'applyBuffToNode',
  'completeEvent',
  'confirmDiscordSetup',
  'createGREvent',
  'createGRTeam',
  'deleteGREvent',
  'deleteGRTeam',
  'deleteNodeComment',
  'generateGRMap',
  'launchEvent',
  'purchaseInnReward',
  'removeEventAdmin',
  'removeEventRef',
  'reviewSubmission',
  'submitNodeCompletion',
  'toggleNodeInProgress',
  'updateEventAdmins',
  'updateGREvent',
  'updateGRTeam',
  'updateNodeProgress',
  'visitInn',
];

describe('Gielinor Rush resolver contract', () => {
  test('preserves the complete pre-refactor Query and Mutation surface', () => {
    expect(Object.keys(resolvers.Query).sort()).toEqual(EXPECTED_QUERIES);
    expect(Object.keys(resolvers.Mutation).sort()).toEqual(EXPECTED_MUTATIONS);
    expect(Object.values(resolvers.Query).every((resolver) => typeof resolver === 'function')).toBe(
      true
    );
    expect(
      Object.values(resolvers.Mutation).every((resolver) => typeof resolver === 'function')
    ).toBe(true);
  });

  test('composes each extracted module without wrappers or replacements', () => {
    expect(resolvers.Query).toBe(queries);

    for (const mutationModule of [lifecycle, teams, staff, submissions, buffs, nodes, inns]) {
      for (const [name, resolver] of Object.entries(mutationModule)) {
        expect(resolvers.Mutation[name]).toBe(resolver);
      }
    }
  });
});
