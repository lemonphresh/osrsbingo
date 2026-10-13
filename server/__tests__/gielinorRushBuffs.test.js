const mockEventFindByPk = jest.fn();
const mockTeamFindOne = jest.fn();
const mockNodeFindByPk = jest.fn();
const mockNodeFindOne = jest.fn();
const mockCreateBuff = jest.fn();
const mockCanApplyBuff = jest.fn();
const mockCanPerformTeamAction = jest.fn();
const mockPublish = jest.fn();
const mockLoggerError = jest.fn();

jest.mock('../db/models', () => ({
  GREvent: { findByPk: mockEventFindByPk },
  GRTeam: { findOne: mockTeamFindOne },
  GRNode: { findByPk: mockNodeFindByPk, findOne: mockNodeFindOne },
}));
jest.mock('../utils/gielinorRush/buffHelpers', () => ({
  createBuff: mockCreateBuff,
  canApplyBuff: mockCanApplyBuff,
}));
jest.mock('../schema/pubsub', () => ({ pubsub: { publish: mockPublish } }));
jest.mock('../schema/resolvers/gielinorRush/auth', () => ({
  canPerformTeamAction: mockCanPerformTeamAction,
}));
jest.mock('../utils/logger', () => ({
  info: jest.fn(),
  warn: jest.fn(),
  error: mockLoggerError,
}));

const mutations = require('../schema/resolvers/gielinorRush/buffs');

function makeTeam(overrides = {}) {
  return {
    availableNodes: ['node'],
    activeBuffs: [
      {
        buffId: 'buff',
        buffType: 'kill_reduction_minor',
        buffName: "Slayer's Edge",
        reduction: 0.25,
        usesRemaining: 1,
      },
    ],
    buffHistory: [],
    nodeBuffs: {},
    changed: jest.fn(),
    save: jest.fn(),
    reload: jest.fn(),
    update: jest.fn(),
    ...overrides,
  };
}

describe('Gielinor Rush buff mutations', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockPublish.mockResolvedValue(undefined);
    mockCanApplyBuff.mockReturnValue(true);
  });

  test('exports the existing buff mutation surface', () => {
    expect(Object.keys(mutations)).toEqual([
      'applyBuffToNode',
      'adminGiveBuff',
      'adminRemoveBuff',
      'adminRemoveBuffFromNode',
    ]);
  });

  test('rejects buff application before database access when unauthorized', async () => {
    mockCanPerformTeamAction.mockResolvedValueOnce({ authorized: false });

    await expect(
      mutations.applyBuffToNode(
        null,
        { eventId: 'event', teamId: 'team', nodeId: 'node', buffId: 'buff' },
        { user: { id: 'user' } }
      )
    ).rejects.toThrow('Not authorized');
    expect(mockEventFindByPk).not.toHaveBeenCalled();
    expect(mockTeamFindOne).not.toHaveBeenCalled();
  });

  test('applies a buff to team-specific node state and consumes its final use', async () => {
    const team = makeTeam();
    const node = {
      nodeId: 'node',
      title: 'Boss Task',
      objective: { type: 'boss_kc', quantity: 100 },
    };
    mockCanPerformTeamAction.mockResolvedValueOnce({ authorized: true });
    mockEventFindByPk.mockResolvedValueOnce({ startDate: null });
    mockTeamFindOne.mockResolvedValueOnce(team);
    mockNodeFindByPk.mockResolvedValueOnce(node);

    await expect(
      mutations.applyBuffToNode(
        null,
        { eventId: 'event', teamId: 'team', nodeId: 'node', buffId: 'buff' },
        { user: { id: 'user' } }
      )
    ).resolves.toBe(team);
    expect(team.activeBuffs).toEqual([]);
    expect(team.buffHistory).toEqual([
      expect.objectContaining({
        buffId: 'buff',
        usedOn: 'node',
        originalRequirement: 100,
        reducedRequirement: 75,
        benefit: 'Saved 25 Boss Kill Count',
      }),
    ]);
    expect(team.nodeBuffs).toEqual({
      node: {
        quantity: 75,
        originalQuantity: 100,
        appliedBuff: {
          buffId: 'buff',
          buffType: 'kill_reduction_minor',
          buffName: "Slayer's Edge",
          reduction: 0.25,
          savedAmount: 25,
        },
      },
    });
    expect(team.changed.mock.calls.map(([field]) => field)).toEqual([
      'activeBuffs',
      'buffHistory',
      'nodeBuffs',
    ]);
    expect(team.save).toHaveBeenCalled();
    expect(team.reload).toHaveBeenCalled();
    expect(mockPublish).toHaveBeenCalledWith(
      'GR_ACTIVITY_event',
      expect.objectContaining({
        grActivity: expect.objectContaining({
          type: 'buff_applied',
          data: expect.objectContaining({ nodeId: 'node', savedAmount: 25 }),
        }),
      })
    );
  });

  test('preserves application validation for timing, availability, inventory, and objective fit', async () => {
    mockCanPerformTeamAction.mockResolvedValue({ authorized: true });

    mockEventFindByPk.mockResolvedValueOnce({ startDate: '2999-01-01T00:00:00.000Z' });
    mockTeamFindOne.mockResolvedValueOnce(makeTeam());
    mockNodeFindByPk.mockResolvedValueOnce({ objective: { type: 'boss_kc', quantity: 100 } });
    await expect(
      mutations.applyBuffToNode(
        null,
        { eventId: 'e', teamId: 't', nodeId: 'node', buffId: 'buff' },
        {}
      )
    ).rejects.toThrow("hasn't started");

    mockEventFindByPk.mockResolvedValueOnce({ startDate: null });
    mockTeamFindOne.mockResolvedValueOnce(makeTeam({ availableNodes: [] }));
    mockNodeFindByPk.mockResolvedValueOnce({ objective: { type: 'boss_kc', quantity: 100 } });
    await expect(
      mutations.applyBuffToNode(
        null,
        { eventId: 'e', teamId: 't', nodeId: 'node', buffId: 'buff' },
        {}
      )
    ).rejects.toThrow('not currently available');

    mockEventFindByPk.mockResolvedValueOnce({ startDate: null });
    mockTeamFindOne.mockResolvedValueOnce(makeTeam({ activeBuffs: [] }));
    mockNodeFindByPk.mockResolvedValueOnce({ objective: { type: 'boss_kc', quantity: 100 } });
    await expect(
      mutations.applyBuffToNode(
        null,
        { eventId: 'e', teamId: 't', nodeId: 'node', buffId: 'buff' },
        {}
      )
    ).rejects.toThrow('Buff not found');

    mockEventFindByPk.mockResolvedValueOnce({ startDate: null });
    mockTeamFindOne.mockResolvedValueOnce(makeTeam());
    mockNodeFindByPk.mockResolvedValueOnce({ objective: { type: 'boss_kc', quantity: 100 } });
    mockCanApplyBuff.mockReturnValueOnce(false);
    await expect(
      mutations.applyBuffToNode(
        null,
        { eventId: 'e', teamId: 't', nodeId: 'node', buffId: 'buff' },
        {}
      )
    ).rejects.toThrow('cannot be applied');
  });

  test('persists buff state even when activity publication fails', async () => {
    const team = makeTeam();
    mockCanPerformTeamAction.mockResolvedValueOnce({ authorized: true });
    mockEventFindByPk.mockResolvedValueOnce({ startDate: null });
    mockTeamFindOne.mockResolvedValueOnce(team);
    mockNodeFindByPk.mockResolvedValueOnce({
      title: 'Task',
      objective: { type: 'boss_kc', quantity: 20 },
    });
    mockPublish.mockRejectedValueOnce(new Error('PubSub unavailable'));

    await expect(
      mutations.applyBuffToNode(
        null,
        { eventId: 'event', teamId: 'team', nodeId: 'node', buffId: 'buff' },
        {}
      )
    ).resolves.toBe(team);
    expect(team.save).toHaveBeenCalled();
    expect(mockLoggerError).toHaveBeenCalledWith(
      '[applyBuffToNode] ❌ pubsub failed:',
      'PubSub unavailable'
    );
  });

  test('allows event admins to grant and remove inventory buffs', async () => {
    const existing = { buffId: 'existing' };
    const granted = { buffId: 'new' };
    const team = makeTeam({ activeBuffs: [existing] });
    mockEventFindByPk.mockResolvedValue({ creatorId: 'creator', adminIds: ['admin'] });
    mockTeamFindOne.mockResolvedValue(team);
    mockCreateBuff.mockReturnValueOnce(granted);

    await expect(
      mutations.adminGiveBuff(
        null,
        { eventId: 'event', teamId: 'team', buffType: 'type' },
        { user: { id: 'admin' } }
      )
    ).resolves.toBe(team);
    expect(team.update).toHaveBeenNthCalledWith(1, { activeBuffs: [existing, granted] });

    team.activeBuffs = [existing, granted];
    await expect(
      mutations.adminRemoveBuff(
        null,
        { eventId: 'event', teamId: 'team', buffId: 'existing' },
        { user: { id: 'creator' } }
      )
    ).resolves.toBe(team);
    expect(team.update).toHaveBeenNthCalledWith(2, { activeBuffs: [granted] });
  });

  test('preserves admin authorization and missing-buff errors', async () => {
    const event = { creatorId: 'creator', adminIds: [] };
    const team = makeTeam({ activeBuffs: [] });
    mockEventFindByPk.mockResolvedValue(event);
    mockTeamFindOne.mockResolvedValue(team);

    await expect(
      mutations.adminGiveBuff(
        null,
        { eventId: 'event', teamId: 'team', buffType: 'type' },
        { user: { id: 'stranger' } }
      )
    ).rejects.toThrow('Admin access required');
    await expect(
      mutations.adminRemoveBuff(
        null,
        { eventId: 'event', teamId: 'team', buffId: 'missing' },
        { user: { id: 'creator' } }
      )
    ).rejects.toThrow('Buff not found');
  });

  test('clears both team-specific and legacy node buffs', async () => {
    const team = makeTeam({ nodeBuffs: { node: { quantity: 75 }, untouched: { quantity: 10 } } });
    const node = {
      objective: {
        type: 'boss_kc',
        quantity: 75,
        originalQuantity: 100,
        appliedBuff: { buffId: 'legacy' },
      },
      changed: jest.fn(),
      save: jest.fn(),
    };
    mockEventFindByPk.mockResolvedValueOnce({ creatorId: 'creator', adminIds: [] });
    mockTeamFindOne.mockResolvedValueOnce(team);
    mockNodeFindOne.mockResolvedValueOnce(node);

    await expect(
      mutations.adminRemoveBuffFromNode(
        null,
        { eventId: 'event', teamId: 'team', nodeId: 'node' },
        { user: { id: 'creator' } }
      )
    ).resolves.toBe(team);
    expect(team.nodeBuffs).toEqual({ untouched: { quantity: 10 } });
    expect(team.changed).toHaveBeenCalledWith('nodeBuffs', true);
    expect(team.save).toHaveBeenCalled();
    expect(node.objective).toEqual({ type: 'boss_kc', quantity: 100 });
    expect(node.changed).toHaveBeenCalledWith('objective', true);
    expect(node.save).toHaveBeenCalled();
    expect(team.reload).toHaveBeenCalled();
  });
});
