const mockEventFindByPk = jest.fn();
const mockTeamFindOne = jest.fn();
const mockTeamCreate = jest.fn();

jest.mock('uuid', () => ({ v4: () => 'abcdefgh-rest-of-uuid' }));

jest.mock('../db/models', () => ({
  GREvent: { findByPk: mockEventFindByPk },
  GRTeam: { findOne: mockTeamFindOne, create: mockTeamCreate },
  GRNode: { modelName: 'GRNode' },
}));

jest.mock('../utils/logger', () => ({ info: jest.fn() }));

const teamMutations = require('../schema/resolvers/gielinorRush/teams');
const staffMutations = require('../schema/resolvers/gielinorRush/staff');

describe('Gielinor Rush team mutations', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('exports the existing team mutation surface', () => {
    expect(Object.keys(teamMutations)).toEqual(['deleteGRTeam', 'createGRTeam', 'updateGRTeam']);
  });

  test('creates a team from loader-provided nodes with reset game state', async () => {
    const input = { teamName: 'Team One', members: ['member'] };
    const created = { teamId: 'team_abcdefgh' };
    const load = jest.fn().mockResolvedValue([{ nodeId: 'start', nodeType: 'START' }]);
    mockTeamCreate.mockResolvedValueOnce(created);

    await expect(
      teamMutations.createGRTeam(
        null,
        { eventId: 'event', input },
        { loaders: { nodesByEventId: { load } } }
      )
    ).resolves.toBe(created);
    expect(load).toHaveBeenCalledWith('event');
    expect(mockEventFindByPk).not.toHaveBeenCalled();
    expect(mockTeamCreate).toHaveBeenCalledWith({
      teamId: 'team_abcdefgh',
      eventId: 'event',
      ...input,
      currentPot: '0',
      keysHeld: [],
      completedNodes: [],
      availableNodes: ['start'],
      innTransactions: [],
    });
  });

  test('falls back to event node loading and preserves an empty start state', async () => {
    mockEventFindByPk.mockResolvedValueOnce({
      nodes: [{ nodeId: 'standard', nodeType: 'STANDARD' }],
    });
    mockTeamCreate.mockResolvedValueOnce({ teamId: 'team_abcdefgh' });

    await teamMutations.createGRTeam(null, { eventId: 'event', input: { teamName: 'Team' } }, {});
    expect(mockEventFindByPk).toHaveBeenCalledWith('event', {
      include: [{ model: expect.anything(), as: 'nodes' }],
    });
    expect(mockTeamCreate).toHaveBeenCalledWith(
      expect.objectContaining({ availableNodes: [], teamId: 'team_abcdefgh' })
    );
  });

  test('rejects team creation when the event lookup has no nodes', async () => {
    mockEventFindByPk.mockResolvedValueOnce(null);

    await expect(
      teamMutations.createGRTeam(null, { eventId: 'event', input: { teamName: 'Team' } }, {})
    ).rejects.toThrow('Event not found');
    expect(mockTeamCreate).not.toHaveBeenCalled();
  });

  test('updates and deletes only the requested event team', async () => {
    const team = { update: jest.fn(), destroy: jest.fn() };
    mockTeamFindOne.mockResolvedValue(team);

    await expect(
      teamMutations.updateGRTeam(null, {
        eventId: 'event',
        teamId: 'team',
        input: { teamName: 'Renamed' },
      })
    ).resolves.toBe(team);
    await expect(
      teamMutations.deleteGRTeam(null, { eventId: 'event', teamId: 'team' })
    ).resolves.toEqual({ success: true, message: 'Team deleted successfully' });
    expect(mockTeamFindOne).toHaveBeenCalledTimes(2);
    expect(mockTeamFindOne).toHaveBeenCalledWith({ where: { teamId: 'team', eventId: 'event' } });
    expect(team.update).toHaveBeenCalledWith({ teamName: 'Renamed' });
    expect(team.destroy).toHaveBeenCalled();
  });

  test('preserves missing-team errors for updates and deletion', async () => {
    mockTeamFindOne.mockResolvedValue(null);
    await expect(
      teamMutations.updateGRTeam(null, { eventId: 'event', teamId: 'team', input: {} })
    ).rejects.toThrow('Team not found');
    await expect(
      teamMutations.deleteGRTeam(null, { eventId: 'event', teamId: 'team' })
    ).rejects.toThrow('Team not found');
  });
});

describe('Gielinor Rush event staff mutations', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('exports the existing staff mutation surface', () => {
    expect(Object.keys(staffMutations)).toEqual([
      'addEventAdmin',
      'removeEventAdmin',
      'updateEventAdmins',
      'addEventRef',
      'removeEventRef',
    ]);
  });

  test.each([
    ['addEventAdmin', { eventId: 'event', userId: '2' }],
    ['removeEventAdmin', { eventId: 'event', userId: '2' }],
    ['updateEventAdmins', { eventId: 'event', adminIds: [] }],
    ['addEventRef', { eventId: 'event', userId: '2' }],
    ['removeEventRef', { eventId: 'event', userId: '2' }],
  ])('%s rejects unauthenticated requests before database access', async (name, args) => {
    await expect(staffMutations[name](null, args, {})).rejects.toThrow('Not authenticated');
    expect(mockEventFindByPk).not.toHaveBeenCalled();
  });

  test('allows an existing admin to add a numerically normalized admin ID', async () => {
    const event = { creatorId: 1, adminIds: [2], update: jest.fn() };
    mockEventFindByPk.mockResolvedValue(event);

    await expect(
      staffMutations.addEventAdmin(null, { eventId: 'event', userId: '3' }, { user: { id: 2 } })
    ).resolves.toBe(event);
    expect(event.update).toHaveBeenCalledWith({ adminIds: [2, 3] });
    expect(mockEventFindByPk).toHaveBeenCalledTimes(2);
  });

  test('does not rewrite the event when an admin ID is already present', async () => {
    const event = { creatorId: 1, adminIds: [2], update: jest.fn() };
    mockEventFindByPk.mockResolvedValue(event);

    await staffMutations.addEventAdmin(
      null,
      { eventId: 'event', userId: '2' },
      { user: { id: 1 } }
    );
    expect(event.update).not.toHaveBeenCalled();
  });

  test('reserves admin removal and replacement for the creator', async () => {
    const event = { creatorId: 1, adminIds: [1, 2], update: jest.fn() };
    mockEventFindByPk.mockResolvedValue(event);

    await expect(
      staffMutations.removeEventAdmin(null, { eventId: 'event', userId: '2' }, { user: { id: 2 } })
    ).rejects.toThrow('Only the event creator');
    await expect(
      staffMutations.removeEventAdmin(null, { eventId: 'event', userId: '1' }, { user: { id: 1 } })
    ).rejects.toThrow('Cannot remove the event creator');

    await staffMutations.updateEventAdmins(
      null,
      { eventId: 'event', adminIds: [2, 2] },
      { user: { id: 1 } }
    );
    expect(event.update).toHaveBeenCalledWith({ adminIds: [1, 2] });
  });

  test('allows admins to add and remove numerically normalized ref IDs', async () => {
    const event = { creatorId: 1, adminIds: [2], refIds: [4], update: jest.fn() };
    mockEventFindByPk.mockResolvedValue(event);

    await staffMutations.addEventRef(null, { eventId: 'event', userId: '3' }, { user: { id: 2 } });
    expect(event.update).toHaveBeenNthCalledWith(1, { refIds: [4, 3] });

    await staffMutations.removeEventRef(
      null,
      { eventId: 'event', userId: '4' },
      { user: { id: 2 } }
    );
    expect(event.update).toHaveBeenNthCalledWith(2, { refIds: [] });
  });

  test.each(['addEventAdmin', 'addEventRef', 'removeEventRef'])(
    '%s preserves event-admin authorization',
    async (name) => {
      const event = { creatorId: 1, adminIds: [2], refIds: [], update: jest.fn() };
      mockEventFindByPk.mockResolvedValue(event);
      await expect(
        staffMutations[name](null, { eventId: 'event', userId: '3' }, { user: { id: 99 } })
      ).rejects.toThrow('Not authorized');
      expect(event.update).not.toHaveBeenCalled();
    }
  );
});
