const mockFindEventByPk = jest.fn();
const mockFindTeam = jest.fn();
const mockFindUserByPk = jest.fn();

jest.mock('../db/models', () => ({
  GREvent: { findByPk: mockFindEventByPk },
  GRTeam: { findOne: mockFindTeam },
  User: { findByPk: mockFindUserByPk },
}));

const {
  isEventAdmin,
  isEventAdminOrRef,
  isDiscordUserOnTeam,
  isWebUserOnTeam,
  canPerformTeamAction,
} = require('../schema/resolvers/gielinorRush/auth');

describe('Gielinor Rush authorization', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('event staff', () => {
    const event = {
      creatorId: 'creator',
      adminIds: ['admin'],
      refIds: ['ref'],
    };

    test('rejects missing users and events', async () => {
      await expect(isEventAdmin(null, 'event')).resolves.toBe(false);
      expect(mockFindEventByPk).not.toHaveBeenCalled();

      mockFindEventByPk.mockResolvedValueOnce(null);
      await expect(isEventAdmin('user', 'event')).resolves.toBe(false);
    });

    test.each([
      ['creator', true],
      ['admin', true],
      ['ref', false],
      ['member', false],
    ])('checks admin access for %s', async (userId, expected) => {
      mockFindEventByPk.mockResolvedValueOnce(event);
      await expect(isEventAdmin(userId, 'event')).resolves.toBe(expected);
    });

    test.each([
      ['creator', true],
      ['admin', true],
      ['ref', true],
      ['member', false],
    ])('checks admin-or-ref access for %s', async (userId, expected) => {
      mockFindEventByPk.mockResolvedValueOnce(event);
      await expect(isEventAdminOrRef(userId, 'event')).resolves.toBe(expected);
    });
  });

  describe('team membership', () => {
    test('matches Discord IDs after string conversion', async () => {
      mockFindTeam.mockResolvedValueOnce({ members: [123, '456'] });

      await expect(isDiscordUserOnTeam('123', 'team', 'event')).resolves.toBe(true);
      expect(mockFindTeam).toHaveBeenCalledWith({ where: { teamId: 'team', eventId: 'event' } });
    });

    test('rejects missing Discord users and missing member lists', async () => {
      await expect(isDiscordUserOnTeam(null, 'team', 'event')).resolves.toBe(false);
      expect(mockFindTeam).not.toHaveBeenCalled();

      mockFindTeam.mockResolvedValueOnce({ members: null });
      await expect(isDiscordUserOnTeam('123', 'team', 'event')).resolves.toBe(false);
    });

    test('looks up the linked Discord account for web users', async () => {
      mockFindUserByPk.mockResolvedValueOnce({ discordUserId: '123' });
      mockFindTeam.mockResolvedValueOnce({ members: ['123'] });

      await expect(isWebUserOnTeam('web-user', 'team', 'event')).resolves.toBe(true);
      expect(mockFindUserByPk).toHaveBeenCalledWith('web-user');
    });

    test('rejects web users without a linked Discord account', async () => {
      mockFindUserByPk.mockResolvedValueOnce({ discordUserId: null });

      await expect(isWebUserOnTeam('web-user', 'team', 'event')).resolves.toBe(false);
      expect(mockFindTeam).not.toHaveBeenCalled();
    });
  });

  describe('team actions', () => {
    test('prefers event admin authorization without team lookups', async () => {
      mockFindEventByPk.mockResolvedValueOnce({ creatorId: 'user', adminIds: [] });

      await expect(
        canPerformTeamAction({ user: { id: 'user', discordUserId: '123' } }, 'team', 'event')
      ).resolves.toEqual({ authorized: true, reason: 'admin' });
      expect(mockFindTeam).not.toHaveBeenCalled();
      expect(mockFindUserByPk).not.toHaveBeenCalled();
    });

    test('uses the Discord ID already present in the request context', async () => {
      mockFindEventByPk.mockResolvedValueOnce({ creatorId: 'other', adminIds: [] });
      mockFindTeam.mockResolvedValueOnce({ members: ['123'] });

      await expect(
        canPerformTeamAction({ user: { id: 'user', discordUserId: '123' } }, 'team', 'event')
      ).resolves.toEqual({ authorized: true, reason: 'discord_member' });
      expect(mockFindUserByPk).not.toHaveBeenCalled();
    });

    test('falls back to the web user link before rejecting access', async () => {
      mockFindEventByPk.mockResolvedValue({ creatorId: 'other', adminIds: [] });
      mockFindTeam
        .mockResolvedValueOnce({ members: [] })
        .mockResolvedValueOnce({ members: ['456'] });
      mockFindUserByPk.mockResolvedValueOnce({ discordUserId: '456' });

      await expect(
        canPerformTeamAction({ user: { id: 'user', discordUserId: '123' } }, 'team', 'event')
      ).resolves.toEqual({ authorized: true, reason: 'linked_member' });

      mockFindTeam.mockResolvedValueOnce({ members: [] }).mockResolvedValueOnce({ members: [] });
      mockFindUserByPk.mockResolvedValueOnce({ discordUserId: '456' });
      await expect(
        canPerformTeamAction({ user: { id: 'user', discordUserId: '123' } }, 'team', 'event')
      ).resolves.toEqual({ authorized: false, reason: 'not_authorized' });
    });

    test('rejects anonymous requests without database lookups', async () => {
      await expect(canPerformTeamAction({}, 'team', 'event')).resolves.toEqual({
        authorized: false,
        reason: 'not_authorized',
      });
      expect(mockFindEventByPk).not.toHaveBeenCalled();
      expect(mockFindTeam).not.toHaveBeenCalled();
      expect(mockFindUserByPk).not.toHaveBeenCalled();
    });
  });
});
