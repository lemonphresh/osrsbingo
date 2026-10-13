const mockEventFindByPk = jest.fn();
const mockEventFindAll = jest.fn();
const mockTeamFindOne = jest.fn();
const mockTeamFindAll = jest.fn();
const mockNodeFindAll = jest.fn();
const mockSubmissionFindAll = jest.fn();
const mockActivityFindAll = jest.fn();
const mockUserFindByPk = jest.fn();
const mockVerifyGuild = jest.fn();
const mockCheckEventChannels = jest.fn();

jest.mock('../db/models', () => ({
  GREvent: { findByPk: mockEventFindByPk, findAll: mockEventFindAll },
  GRTeam: { findOne: mockTeamFindOne, findAll: mockTeamFindAll },
  GRNode: { findAll: mockNodeFindAll },
  GRSubmission: { findAll: mockSubmissionFindAll },
  GRActivity: { findAll: mockActivityFindAll },
  User: { findByPk: mockUserFindByPk },
}));

jest.mock('../../bot/utils/verify', () => ({
  verifyGuild: mockVerifyGuild,
  checkEventChannels: mockCheckEventChannels,
}));

jest.mock('../utils/logger', () => ({ info: jest.fn() }));

const queries = require('../schema/resolvers/gielinorRush/queries');

describe('Gielinor Rush queries', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('exports the complete existing query surface', () => {
    expect(Object.keys(queries)).toEqual([
      'getGREvent',
      'getGRTeam',
      'getAllGREvents',
      'getMyGREvents',
      'getAssociatedGREvents',
      'getPendingSubmissions',
      'getGREventLeaderboard',
      'getAllSubmissions',
      'getNodeSubmissionSummaries',
      'getNodeSubmissions',
      'getGRActivities',
      'verifyDiscordGuild',
      'checkDiscordChannels',
    ]);
  });

  test('forwards basic event and team lookups unchanged', async () => {
    mockEventFindByPk.mockResolvedValueOnce({ eventId: 'event' });
    mockTeamFindOne.mockResolvedValueOnce({ teamId: 'team' });

    await expect(queries.getGREvent(null, { eventId: 'event' })).resolves.toEqual({
      eventId: 'event',
    });
    await expect(queries.getGRTeam(null, { eventId: 'event', teamId: 'team' })).resolves.toEqual({
      teamId: 'team',
    });
    expect(mockEventFindByPk).toHaveBeenCalledWith('event');
    expect(mockTeamFindOne).toHaveBeenCalledWith({ where: { teamId: 'team', eventId: 'event' } });
  });

  test('filters all events by creator only when a user ID is provided', async () => {
    mockEventFindAll.mockResolvedValue([]);

    await queries.getAllGREvents(null, { userId: 'user' });
    await queries.getAllGREvents(null, {});

    expect(mockEventFindAll).toHaveBeenNthCalledWith(1, {
      where: { creatorId: 'user' },
      order: [['createdAt', 'DESC']],
    });
    expect(mockEventFindAll).toHaveBeenNthCalledWith(2, {
      where: {},
      order: [['createdAt', 'DESC']],
    });
  });

  test('requires authentication for user-owned and Discord queries', async () => {
    await expect(queries.getMyGREvents(null, {}, {})).rejects.toThrow('Not authenticated');
    await expect(queries.getAssociatedGREvents(null, {}, {})).rejects.toThrow('Not authenticated');
    await expect(queries.verifyDiscordGuild(null, { guildId: 'guild' }, {})).rejects.toThrow(
      'Not authenticated'
    );
    await expect(
      queries.checkDiscordChannels(null, { guildId: 'guild', eventId: 'event' }, {})
    ).rejects.toThrow('Not authenticated');
  });

  test('combines staff and unique team-member events', async () => {
    const staffEvent = { eventId: 'staff-event' };
    const memberEvent = { eventId: 'member-event' };
    mockUserFindByPk.mockResolvedValueOnce({ discordUserId: 'discord-user' });
    mockEventFindAll.mockResolvedValueOnce([staffEvent]).mockResolvedValueOnce([memberEvent]);
    mockTeamFindAll.mockResolvedValueOnce([
      { eventId: 'staff-event' },
      { eventId: 'member-event' },
      { eventId: 'member-event' },
    ]);

    await expect(
      queries.getAssociatedGREvents(null, {}, { user: { id: 'web-user' } })
    ).resolves.toEqual([staffEvent, memberEvent]);
    expect(mockUserFindByPk).toHaveBeenCalledWith('web-user', {
      attributes: ['discordUserId'],
    });
    expect(mockEventFindAll).toHaveBeenCalledTimes(2);
  });

  test('skips team event lookups when the user has no linked Discord account', async () => {
    const staffEvents = [{ eventId: 'staff-event' }];
    mockUserFindByPk.mockResolvedValueOnce(null);
    mockEventFindAll.mockResolvedValueOnce(staffEvents);

    await expect(
      queries.getAssociatedGREvents(null, {}, { user: { id: 'web-user' } })
    ).resolves.toEqual(staffEvents);
    expect(mockTeamFindAll).not.toHaveBeenCalled();
    expect(mockEventFindAll).toHaveBeenCalledTimes(1);
  });

  test('removes completed, sibling-completed, and detached submissions', async () => {
    const keep = { nodeId: 'node-c', team: { completedNodes: ['node-a'] } };
    mockSubmissionFindAll.mockResolvedValueOnce([
      { nodeId: 'node-a', team: { completedNodes: ['node-a'] } },
      { nodeId: 'node-b', team: { completedNodes: ['node-a'] } },
      keep,
      { nodeId: 'node-c', team: null },
    ]);
    mockNodeFindAll.mockResolvedValueOnce([
      { nodeId: 'node-a', locationGroupId: 'group-1' },
      { nodeId: 'node-b', locationGroupId: 'group-1' },
      { nodeId: 'node-c', locationGroupId: 'group-2' },
    ]);

    await expect(queries.getAllSubmissions(null, { eventId: 'event' })).resolves.toEqual([keep]);
  });

  test('aggregates submission counts only for completed team nodes', async () => {
    mockTeamFindAll.mockResolvedValueOnce([
      { teamId: 'team-1', teamName: 'One', completedNodes: ['node-a', 'node-b'] },
      { teamId: 'team-2', teamName: 'Two', completedNodes: [] },
    ]);
    mockSubmissionFindAll.mockResolvedValueOnce([
      { nodeId: 'node-a', teamId: 'team-1', status: 'PENDING_REVIEW' },
      { nodeId: 'node-a', teamId: 'team-1', status: 'PENDING_REVIEW' },
      { nodeId: 'node-a', teamId: 'team-1', status: 'APPROVED' },
      { nodeId: 'node-c', teamId: 'team-1', status: 'APPROVED' },
    ]);

    await expect(queries.getNodeSubmissionSummaries(null, { eventId: 'event' })).resolves.toEqual([
      {
        nodeId: 'node-a',
        teamId: 'team-1',
        teamName: 'One',
        pendingCount: 2,
        approvedCount: 1,
      },
    ]);
  });

  test('avoids submission work when an event has no teams', async () => {
    mockTeamFindAll.mockResolvedValueOnce([]);

    await expect(queries.getNodeSubmissionSummaries(null, { eventId: 'event' })).resolves.toEqual(
      []
    );
    expect(mockSubmissionFindAll).not.toHaveBeenCalled();
  });

  test('normalizes activity timestamps and preserves pagination defaults', async () => {
    mockActivityFindAll.mockResolvedValueOnce([
      { dataValues: { id: 'one' }, timestamp: new Date('2026-10-12T12:00:00.000Z') },
      { dataValues: { id: 'two' }, timestamp: 'already-a-string' },
    ]);

    await expect(queries.getGRActivities(null, { eventId: 'event' })).resolves.toEqual([
      { id: 'one', timestamp: '2026-10-12T12:00:00.000Z' },
      { id: 'two', timestamp: 'already-a-string' },
    ]);
    expect(mockActivityFindAll).toHaveBeenCalledWith({
      where: { eventId: 'event' },
      order: [['timestamp', 'DESC']],
      limit: 50,
      offset: 0,
    });
  });

  test('delegates authenticated Discord checks', async () => {
    mockVerifyGuild.mockResolvedValueOnce({ success: true });
    mockCheckEventChannels.mockResolvedValueOnce({ channels: [] });
    const context = { user: { id: 'user' } };

    await expect(queries.verifyDiscordGuild(null, { guildId: 'guild' }, context)).resolves.toEqual({
      success: true,
    });
    await expect(
      queries.checkDiscordChannels(null, { guildId: 'guild', eventId: 'event' }, context)
    ).resolves.toEqual({ channels: [] });
    expect(mockVerifyGuild).toHaveBeenCalledWith('guild');
    expect(mockCheckEventChannels).toHaveBeenCalledWith('guild', 'event');
  });
});
