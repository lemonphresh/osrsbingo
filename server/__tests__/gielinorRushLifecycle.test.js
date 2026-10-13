const mockEventCreate = jest.fn();
const mockEventFindByPk = jest.fn();
const mockTeamUpdate = jest.fn();
const mockNodeDestroy = jest.fn();
const mockNodeBulkCreate = jest.fn();
const mockTransaction = jest.fn();
const mockGenerateMap = jest.fn();
const mockDefaultSelections = jest.fn();
const mockInvalidateEventNodes = jest.fn();
const mockVerifyGuild = jest.fn();
const mockSendLaunchMessage = jest.fn();
const mockSendCompleteMessage = jest.fn();
const mockIsEventAdmin = jest.fn();

jest.mock('uuid', () => ({ v4: () => 'abcdefgh-rest-of-uuid' }));

jest.mock('../db/models', () => ({
  GREvent: {
    create: mockEventCreate,
    findByPk: mockEventFindByPk,
    sequelize: { transaction: mockTransaction },
  },
  GRTeam: { update: mockTeamUpdate },
  GRNode: { destroy: mockNodeDestroy, bulkCreate: mockNodeBulkCreate },
}));

jest.mock('../utils/gielinorRush/grMapGenerator', () => ({ generateMap: mockGenerateMap }));
jest.mock('../utils/gielinorRush/objectiveBuilder', () => ({
  getDefaultContentSelections: mockDefaultSelections,
}));
jest.mock('../utils/gielinorRush/nodeCache', () => ({
  invalidateEventNodes: mockInvalidateEventNodes,
}));
jest.mock('../../bot/utils/verify', () => ({ verifyGuild: mockVerifyGuild }));
jest.mock('../../bot/verify', () => ({
  sendLaunchMessage: mockSendLaunchMessage,
  sendCompleteMessage: mockSendCompleteMessage,
}));
jest.mock('../utils/logger', () => ({ info: jest.fn(), error: jest.fn() }));
jest.mock('../schema/resolvers/gielinorRush/auth', () => ({
  isEventAdmin: mockIsEventAdmin,
}));

const lifecycle = require('../schema/resolvers/gielinorRush/lifecycle');

const baseConfig = {
  prize_pool_total: 1000,
  num_of_teams: 2,
  players_per_team: 5,
  difficulty: 'normal',
};

describe('Gielinor Rush event lifecycle mutations', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSendLaunchMessage.mockResolvedValue(undefined);
    mockSendCompleteMessage.mockResolvedValue(undefined);
  });

  test('exports the complete event lifecycle mutation surface', () => {
    expect(Object.keys(lifecycle)).toEqual([
      'createGREvent',
      'confirmDiscordSetup',
      'launchEvent',
      'completeEvent',
      'generateGRMap',
      'updateGREvent',
      'deleteGREvent',
    ]);
  });

  test('creates a draft event with the existing derived-value calculation', async () => {
    const created = { eventId: 'event_abcdefgh' };
    mockEventCreate.mockResolvedValueOnce(created);
    const input = {
      eventName: 'Rush',
      clanId: '',
      startDate: '2026-10-12T00:00:00.000Z',
      endDate: '2026-10-14T00:00:00.000Z',
      contentSelections: { bosses: true },
      eventConfig: baseConfig,
      eventPassword: 'EXISTING-PASS',
    };

    await expect(
      lifecycle.createGREvent(null, { input }, { user: { id: 'creator' } })
    ).resolves.toBe(created);
    expect(mockEventCreate).toHaveBeenCalledWith({
      eventId: 'event_abcdefgh',
      eventName: 'Rush',
      clanId: null,
      startDate: input.startDate,
      endDate: input.endDate,
      contentSelections: input.contentSelections,
      discordConfig: null,
      eventConfig: baseConfig,
      derivedValues: {
        max_reward_per_team: 500,
        expected_nodes_per_team: 5,
        total_player_hours_per_team: 20,
        hours_per_node: 1.5,
        avg_gp_per_node: 53,
        avg_gp_per_inn: 130,
        num_of_inns: 1,
        total_nodes: 15,
        location_groups: 5,
        completable_nodes_per_team: 5,
      },
      creatorId: 'creator',
      adminIds: ['creator'],
      status: 'DRAFT',
      eventPassword: 'EXISTING-PASS',
    });
  });

  test('preserves event creation authentication and validation', async () => {
    const input = {
      eventName: 'Rush',
      startDate: 'invalid',
      endDate: 'also-invalid',
      eventConfig: baseConfig,
    };
    await expect(lifecycle.createGREvent(null, { input }, {})).rejects.toThrow('Not authenticated');
    await expect(
      lifecycle.createGREvent(null, { input }, { user: { id: 'creator' } })
    ).rejects.toThrow('Invalid start or end date');

    await expect(
      lifecycle.createGREvent(
        null,
        { ...{ input }, input: { ...input, eventConfig: {} } },
        { user: { id: 'creator' } }
      )
    ).rejects.toThrow('Missing required event configuration fields');
    expect(mockEventCreate).not.toHaveBeenCalled();
  });

  test('confirms Discord setup only after guild verification succeeds', async () => {
    const event = { discordConfig: { channelId: 'channel' }, update: jest.fn() };
    mockEventFindByPk.mockResolvedValue(event);
    mockVerifyGuild.mockResolvedValueOnce({ success: false, error: 'No bot' });

    await expect(
      lifecycle.confirmDiscordSetup(null, { eventId: 'event', guildId: 'guild' }, { user: {} })
    ).rejects.toThrow('No bot');
    expect(event.update).not.toHaveBeenCalled();

    mockVerifyGuild.mockResolvedValueOnce({ success: true });
    await expect(
      lifecycle.confirmDiscordSetup(null, { eventId: 'event', guildId: 'guild' }, { user: {} })
    ).resolves.toEqual({ success: true, guildId: 'guild' });
    expect(event.update).toHaveBeenCalledWith({
      discordConfig: { channelId: 'channel', guildId: 'guild', confirmed: true },
    });
  });

  test('launches draft events and sends the existing best-effort announcement', async () => {
    const event = {
      status: 'DRAFT',
      discordConfig: { guildId: 'guild' },
      eventName: 'Rush',
      teams: ['team'],
      startDate: 'start',
      update: jest.fn(),
    };
    mockIsEventAdmin.mockResolvedValueOnce(true);
    mockEventFindByPk.mockResolvedValueOnce(event);

    await expect(
      lifecycle.launchEvent(null, { eventId: 'event' }, { user: { id: 'admin' } })
    ).resolves.toBe(event);
    expect(event.update).toHaveBeenCalledWith({ status: 'PUBLIC' });
    expect(mockSendLaunchMessage).toHaveBeenCalledWith('guild', 'event', 'Rush', ['team'], 'start');
  });

  test('completes public events and sends the existing best-effort announcement', async () => {
    const event = {
      status: 'PUBLIC',
      discordConfig: { guildId: 'guild' },
      eventName: 'Rush',
      teams: ['team'],
      update: jest.fn(),
    };
    mockIsEventAdmin.mockResolvedValueOnce(true);
    mockEventFindByPk.mockResolvedValueOnce(event);

    await expect(
      lifecycle.completeEvent(null, { eventId: 'event' }, { user: { id: 'admin' } })
    ).resolves.toBe(event);
    expect(event.update).toHaveBeenCalledWith({ status: 'COMPLETED' });
    expect(mockSendCompleteMessage).toHaveBeenCalledWith('guild', 'event', 'Rush', ['team']);
  });

  test('rejects lifecycle transitions before loading an event when access is denied', async () => {
    mockIsEventAdmin.mockResolvedValue(false);

    await expect(
      lifecycle.launchEvent(null, { eventId: 'event' }, { user: { id: 'user' } })
    ).rejects.toThrow('Not authorized');
    await expect(
      lifecycle.completeEvent(null, { eventId: 'event' }, { user: { id: 'user' } })
    ).rejects.toThrow('Not authorized');
    expect(mockEventFindByPk).not.toHaveBeenCalled();
  });

  test('generates a map transactionally and resets teams to the start node', async () => {
    const transaction = { commit: jest.fn(), rollback: jest.fn() };
    const event = {
      status: 'DRAFT',
      eventConfig: baseConfig,
      derivedValues: { total_nodes: 2 },
      contentSelections: null,
      update: jest.fn(),
    };
    const refreshed = { eventId: 'event', refreshed: true };
    mockTransaction.mockResolvedValueOnce(transaction);
    mockEventFindByPk.mockResolvedValueOnce(event).mockResolvedValueOnce(refreshed);
    mockDefaultSelections.mockReturnValueOnce({ defaults: true });
    mockGenerateMap.mockReturnValueOnce({
      mapStructure: { locations: [] },
      nodes: [{ nodeId: 'start', nodeType: 'START', title: 'Start' }, { nodeType: 'INVALID' }],
    });

    await expect(lifecycle.generateGRMap(null, { eventId: 'event' })).resolves.toBe(refreshed);
    expect(mockNodeDestroy).toHaveBeenCalledWith({
      where: { eventId: 'event' },
      force: true,
      transaction,
    });
    expect(mockGenerateMap).toHaveBeenCalledWith(
      baseConfig,
      { total_nodes: 2 },
      { defaults: true }
    );
    expect(mockNodeBulkCreate).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ nodeId: 'start', nodeType: 'START', eventId: 'event' }),
        expect.objectContaining({ nodeId: 'node_001', nodeType: 'STANDARD', eventId: 'event' }),
      ]),
      { transaction, validate: true }
    );
    expect(mockTeamUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ completedNodes: [], availableNodes: ['start'], currentPot: '0' }),
      { where: { eventId: 'event' }, transaction }
    );
    expect(transaction.commit).toHaveBeenCalled();
    expect(transaction.rollback).not.toHaveBeenCalled();
    expect(mockInvalidateEventNodes).toHaveBeenCalledWith('event');
  });

  test('rolls back map generation failures and preserves the wrapped error', async () => {
    const transaction = { commit: jest.fn(), rollback: jest.fn(), finished: false };
    mockTransaction.mockResolvedValueOnce(transaction);
    mockEventFindByPk.mockResolvedValueOnce({ status: 'PUBLIC' });

    await expect(lifecycle.generateGRMap(null, { eventId: 'event' })).rejects.toThrow(
      'Failed to generate map: Map cannot be regenerated once the event is public'
    );
    expect(transaction.rollback).toHaveBeenCalled();
    expect(transaction.commit).not.toHaveBeenCalled();
  });

  test('updates derived values and merges Discord configuration', async () => {
    const event = {
      eventConfig: baseConfig,
      startDate: '2026-10-12T00:00:00.000Z',
      endDate: '2026-10-14T00:00:00.000Z',
      discordConfig: { guildId: 'guild', existing: true },
      update: jest.fn(),
    };
    const input = { endDate: '2026-10-15T00:00:00.000Z', discordConfig: { confirmed: true } };
    mockEventFindByPk.mockResolvedValueOnce(event);

    await expect(lifecycle.updateGREvent(null, { eventId: 'event', input })).resolves.toBe(event);
    expect(event.update).toHaveBeenCalledWith(
      expect.objectContaining({
        endDate: input.endDate,
        discordConfig: { guildId: 'guild', existing: true, confirmed: true },
        derivedValues: expect.objectContaining({ total_player_hours_per_team: 30 }),
      })
    );
  });

  test('invalidates cached nodes before deleting an event', async () => {
    const event = { destroy: jest.fn() };
    mockEventFindByPk.mockResolvedValueOnce(event);

    await expect(lifecycle.deleteGREvent(null, { eventId: 'event' })).resolves.toEqual({
      success: true,
      message: 'Event deleted successfully',
    });
    expect(mockInvalidateEventNodes).toHaveBeenCalledWith('event');
    expect(event.destroy).toHaveBeenCalled();
    expect(mockInvalidateEventNodes.mock.invocationCallOrder[0]).toBeLessThan(
      event.destroy.mock.invocationCallOrder[0]
    );
  });
});
