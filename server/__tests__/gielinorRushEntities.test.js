const mockEventFindByPk = jest.fn();
const mockTeamFindOne = jest.fn();
const mockNodeFindByPk = jest.fn();

jest.mock('../db/models', () => ({
  GREvent: { findByPk: mockEventFindByPk },
  GRTeam: { findOne: mockTeamFindOne },
  GRNode: { findByPk: mockNodeFindByPk },
}));

const {
  loadEventAndTeam,
  loadEventTeamNode,
} = require('../schema/resolvers/gielinorRush/entities');

beforeEach(() => {
  jest.clearAllMocks();
});

describe('Gielinor Rush entity loaders', () => {
  test('loadEventAndTeam returns the event and event-scoped team', async () => {
    const event = { eventId: 'event-1' };
    const team = { teamId: 'team-1', eventId: 'event-1' };
    mockEventFindByPk.mockResolvedValue(event);
    mockTeamFindOne.mockResolvedValue(team);

    await expect(loadEventAndTeam('event-1', 'team-1')).resolves.toEqual({ event, team });
    expect(mockTeamFindOne).toHaveBeenCalledWith({
      where: { teamId: 'team-1', eventId: 'event-1' },
    });
  });

  test.each([
    ['event', null, { teamId: 'team-1' }, 'Event not found'],
    ['team', { eventId: 'event-1' }, null, 'Team not found'],
  ])('loadEventAndTeam rejects a missing %s', async (_, event, team, message) => {
    mockEventFindByPk.mockResolvedValue(event);
    mockTeamFindOne.mockResolvedValue(team);

    await expect(loadEventAndTeam('event-1', 'team-1')).rejects.toThrow(message);
  });

  test('loadEventTeamNode returns all three entities', async () => {
    const event = { eventId: 'event-1' };
    const team = { teamId: 'team-1', eventId: 'event-1' };
    const node = { nodeId: 'node-1', eventId: 'event-1' };
    mockEventFindByPk.mockResolvedValue(event);
    mockTeamFindOne.mockResolvedValue(team);
    mockNodeFindByPk.mockResolvedValue(node);

    await expect(loadEventTeamNode('event-1', 'team-1', 'node-1')).resolves.toEqual({
      event,
      team,
      node,
    });
  });

  test('loadEventTeamNode rejects a node belonging to another event', async () => {
    mockEventFindByPk.mockResolvedValue({ eventId: 'event-1' });
    mockTeamFindOne.mockResolvedValue({ teamId: 'team-1', eventId: 'event-1' });
    mockNodeFindByPk.mockResolvedValue({ nodeId: 'node-1', eventId: 'event-2' });

    await expect(loadEventTeamNode('event-1', 'team-1', 'node-1')).rejects.toThrow(
      'Node not found'
    );
  });
});
