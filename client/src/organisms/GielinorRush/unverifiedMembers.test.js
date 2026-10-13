import { buildDiscordMentions, getUnverifiedMemberGroups } from './unverifiedMembers';

describe('getUnverifiedMemberGroups', () => {
  const verified = { discordUserId: '1', username: 'linked-user' };
  const unverified = { discordUserId: '2', discordUsername: 'discord-user' };

  it('groups unverified members by team and drops empty groups', () => {
    const result = getUnverifiedMemberGroups([
      { teamId: 'a', teamName: 'Alpha', members: [verified, unverified] },
      { teamId: 'b', teamName: 'Beta', members: [verified] },
      { teamId: 'c', teamName: 'Gamma' },
    ]);

    expect(result).toEqual([{ teamId: 'a', teamName: 'Alpha', members: [unverified] }]);
  });

  it('treats an empty site username as unverified', () => {
    const member = { discordUserId: '3', username: '' };

    expect(
      getUnverifiedMemberGroups([{ teamId: 'a', teamName: 'Alpha', members: [member] }])
    ).toEqual([{ teamId: 'a', teamName: 'Alpha', members: [member] }]);
  });
});

describe('buildDiscordMentions', () => {
  it('builds mentions in team and member order', () => {
    expect(
      buildDiscordMentions([
        { members: [{ discordUserId: '111' }, { discordUserId: '222' }] },
        { members: [{ discordUserId: '333' }] },
      ])
    ).toBe('<@111> <@222> <@333>');
  });

  it('returns an empty string when there are no members', () => {
    expect(buildDiscordMentions([])).toBe('');
  });
});
