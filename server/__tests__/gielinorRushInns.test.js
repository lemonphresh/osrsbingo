const mockEventFindByPk = jest.fn();
const mockTeamFindOne = jest.fn();
const mockNodeFindByPk = jest.fn();
const mockActivityCreate = jest.fn();
const mockTransaction = jest.fn(async (callback) => callback({ LOCK: { UPDATE: 'UPDATE' } }));

jest.mock('../db/models', () => ({
  GREvent: { findByPk: mockEventFindByPk },
  GRTeam: {
    findOne: mockTeamFindOne,
    sequelize: { transaction: mockTransaction },
  },
  GRNode: { findByPk: mockNodeFindByPk },
  GRSubmission: {},
  GRActivity: { create: mockActivityCreate },
  User: {},
}));

const mockCreateBuff = jest.fn((buffType) => ({
  buffId: `buff-${buffType}`,
  buffType,
  usesRemaining: 2,
  maxUses: 2,
}));
jest.mock('../utils/gielinorRush/buffHelpers', () => ({
  createBuff: mockCreateBuff,
  canApplyBuff: jest.fn(),
}));

const mockIsEventAdminOrRef = jest.fn();
const mockCanPerformTeamAction = jest.fn();
jest.mock('../schema/resolvers/gielinorRush/auth', () => ({
  isEventAdminOrRef: mockIsEventAdminOrRef,
  canPerformTeamAction: mockCanPerformTeamAction,
}));

const mockPublish = jest.fn();
jest.mock('../schema/pubsub', () => ({ pubsub: { publish: mockPublish } }));
jest.mock('../utils/discordNotifications', () => ({
  sendSubmissionApprovalNotification: jest.fn(),
  sendSubmissionDenialNotification: jest.fn(),
  sendNodeCompletionNotification: jest.fn(),
  sendAllNodesCompletedNotification: jest.fn(),
}));
jest.mock('../utils/gielinorRush/grMapGenerator', () => ({ generateMap: jest.fn() }));
jest.mock('../utils/gielinorRush/objectiveBuilder', () => ({
  getDefaultContentSelections: jest.fn(),
}));
jest.mock('../utils/gielinorRush/nodeCache', () => ({ invalidateEventNodes: jest.fn() }));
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

const innMutations = require('../schema/resolvers/gielinorRush/inns');

const EVENT_ID = 'event-1';
const TEAM_ID = 'team-1';
const INN_ID = 'inn-1';
const USER_CONTEXT = { user: { id: 'admin-1' } };

function makeEvent(overrides = {}) {
  return {
    eventId: EVENT_ID,
    startDate: new Date(Date.now() - 60_000).toISOString(),
    ...overrides,
  };
}

function makeInn(overrides = {}) {
  return {
    nodeId: INN_ID,
    eventId: EVENT_ID,
    nodeType: 'INN',
    title: 'The Crooked Tankard',
    unlocks: ['node-next'],
    availableRewards: [
      {
        reward_id: 'reward-1',
        key_cost: [
          { color: 'red', quantity: 2 },
          { color: 'any', quantity: 2 },
        ],
        payout: 1000,
        buffs: [{ buffType: 'LUCKY' }],
      },
    ],
    ...overrides,
  };
}

function makeTeam(overrides = {}) {
  const team = {
    teamId: TEAM_ID,
    availableNodes: [INN_ID],
    completedNodes: [],
    nodeUnlockTimes: {},
    currentPot: '100',
    keysHeld: [
      { color: 'red', quantity: 3 },
      { color: 'blue', quantity: 2 },
      { color: 'green', quantity: 1 },
    ],
    activeBuffs: [],
    innTransactions: [],
    changed: jest.fn(),
    save: jest.fn(async () => team),
    reload: jest.fn(async () => team),
    ...overrides,
  };
  return team;
}

function purchaseContext(nodes = [makeInn()]) {
  return {
    ...USER_CONTEXT,
    loaders: { nodesByEventId: { load: jest.fn().mockResolvedValue(nodes) } },
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  mockEventFindByPk.mockResolvedValue(makeEvent());
  mockCanPerformTeamAction.mockResolvedValue({ authorized: true, reason: 'admin' });
  mockIsEventAdminOrRef.mockResolvedValue(true);
});

describe('Gielinor Rush inn mutations', () => {
  test('visitInn validates access without completing or mutating the inn', async () => {
    const team = makeTeam();
    mockTeamFindOne.mockResolvedValue(team);
    mockNodeFindByPk.mockResolvedValue(makeInn());

    const result = await innMutations.visitInn(
      null,
      { eventId: EVENT_ID, teamId: TEAM_ID, nodeId: INN_ID },
      USER_CONTEXT
    );

    expect(result).toBe(team);
    expect(team.reload).toHaveBeenCalledTimes(1);
    expect(team.save).not.toHaveBeenCalled();
    expect(team.completedNodes).toEqual([]);
  });

  test('visitInn rejects access before the event starts', async () => {
    mockEventFindByPk.mockResolvedValue(
      makeEvent({ startDate: new Date(Date.now() + 60_000).toISOString() })
    );
    mockTeamFindOne.mockResolvedValue(makeTeam());
    mockNodeFindByPk.mockResolvedValue(makeInn());

    await expect(
      innMutations.visitInn(
        null,
        { eventId: EVENT_ID, teamId: TEAM_ID, nodeId: INN_ID },
        USER_CONTEXT
      )
    ).rejects.toThrow("Event hasn't started yet.");
  });

  test('purchaseInnReward locks the team and applies exact plus selected-any costs and rewards', async () => {
    const team = makeTeam();
    mockTeamFindOne.mockResolvedValue(team);

    const result = await innMutations.purchaseInnReward(
      null,
      {
        eventId: EVENT_ID,
        teamId: TEAM_ID,
        rewardId: 'reward-1',
        keySelection: [{ color: 'blue', quantity: 2 }],
      },
      purchaseContext()
    );

    expect(result).toBe(team);
    expect(mockTeamFindOne).toHaveBeenCalledWith({
      where: { eventId: EVENT_ID, teamId: TEAM_ID },
      lock: 'UPDATE',
      transaction: expect.any(Object),
    });
    expect(team.keysHeld).toEqual([
      { color: 'red', quantity: 1 },
      { color: 'green', quantity: 1 },
    ]);
    expect(team.currentPot).toBe('1100');
    expect(team.activeBuffs).toEqual([expect.objectContaining({ buffId: 'buff-LUCKY' })]);
    expect(team.completedNodes).toEqual([INN_ID]);
    expect(team.availableNodes).toEqual(['node-next']);
    expect(team.nodeUnlockTimes).toEqual({ 'node-next': expect.any(String) });
    expect(team.innTransactions).toEqual([
      expect.objectContaining({
        nodeId: INN_ID,
        rewardId: 'reward-1',
        keysSpent: [
          { color: 'red', quantity: 2 },
          { color: 'blue', quantity: 2 },
        ],
        payout: 1000,
        buffIds: ['buff-LUCKY'],
      }),
    ]);
    expect(team.save).toHaveBeenCalledWith({ transaction: expect.any(Object) });
    expect(mockActivityCreate).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'inn_purchased', teamId: TEAM_ID })
    );
  });

  test('purchaseInnReward does not let exact-color costs also satisfy an any-key cost', async () => {
    const team = makeTeam({ keysHeld: [{ color: 'red', quantity: 2 }] });
    mockTeamFindOne.mockResolvedValue(team);

    await expect(
      innMutations.purchaseInnReward(
        null,
        { eventId: EVENT_ID, teamId: TEAM_ID, rewardId: 'reward-1', keySelection: null },
        purchaseContext()
      )
    ).rejects.toThrow('Insufficient keys');
    expect(team.save).not.toHaveBeenCalled();
  });

  test('purchaseInnReward rejects a second purchase from the same inn', async () => {
    const team = makeTeam({ innTransactions: [{ nodeId: INN_ID, rewardId: 'old-reward' }] });
    mockTeamFindOne.mockResolvedValue(team);

    await expect(
      innMutations.purchaseInnReward(
        null,
        { eventId: EVENT_ID, teamId: TEAM_ID, rewardId: 'reward-1', keySelection: null },
        purchaseContext()
      )
    ).rejects.toThrow('Team has already purchased from this Inn');
  });

  test('adminRefundInnPurchase restores keys and removes payout, granted buffs, and completion', async () => {
    const transaction = {
      nodeId: INN_ID,
      rewardId: 'reward-1',
      keysSpent: [
        { color: 'red', quantity: 2 },
        { color: 'blue', quantity: 1 },
      ],
      payout: 1000,
      buffsGranted: [{ buffType: 'LUCKY' }],
      buffIds: ['buff-from-inn'],
    };
    const team = makeTeam({
      availableNodes: ['node-next'],
      completedNodes: [INN_ID],
      currentPot: '1600',
      keysHeld: [{ color: 'red', quantity: 1 }],
      activeBuffs: [
        { buffId: 'buff-from-inn', buffType: 'LUCKY' },
        { buffId: 'keep-me', buffType: 'SPEED' },
      ],
      innTransactions: [transaction],
    });
    mockTeamFindOne.mockResolvedValue(team);

    const result = await innMutations.adminRefundInnPurchase(
      null,
      { eventId: EVENT_ID, teamId: TEAM_ID, nodeId: INN_ID },
      USER_CONTEXT
    );

    expect(result).toBe(team);
    expect(team.keysHeld).toEqual([
      { color: 'red', quantity: 3 },
      { color: 'blue', quantity: 1 },
    ]);
    expect(team.currentPot).toBe('600');
    expect(team.activeBuffs).toEqual([{ buffId: 'keep-me', buffType: 'SPEED' }]);
    expect(team.innTransactions).toEqual([]);
    expect(team.completedNodes).toEqual([]);
    expect(team.availableNodes).toEqual(['node-next', INN_ID]);
    expect(mockActivityCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'inn_refunded',
        data: expect.objectContaining({ refundedBy: 'admin-1' }),
      })
    );
  });
});
