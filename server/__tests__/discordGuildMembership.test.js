'use strict';

// Guild membership lookup: Discord responses are mocked; no network calls.

const { isGuildMember, _resetGuildMembershipCache } = require('../utils/discordGuildMembership');

const GUILD = '649974578424184833';
const USER = '123456789012345678';

const json = (status, body = {}) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body,
});

describe('isGuildMember', () => {
  const realFetch = global.fetch;
  beforeEach(() => {
    _resetGuildMembershipCache();
    process.env.DISCORD_BOT_TOKEN = 'test-token';
    global.fetch = jest.fn();
  });
  afterAll(() => {
    global.fetch = realFetch;
  });

  test('member -> true, using the bot token', async () => {
    global.fetch.mockResolvedValue(json(200, { user: { id: USER } }));
    await expect(isGuildMember(GUILD, USER)).resolves.toBe(true);
    const [url, opts] = global.fetch.mock.calls[0];
    expect(url).toBe(`https://discord.com/api/v10/guilds/${GUILD}/members/${USER}`);
    expect(opts.headers.Authorization).toBe('Bot test-token');
  });

  test('Unknown Member -> false', async () => {
    global.fetch.mockResolvedValue(json(404, { code: 10007, message: 'Unknown Member' }));
    await expect(isGuildMember(GUILD, USER)).resolves.toBe(false);
  });

  test('bot not in guild (Unknown Guild) -> null, not false', async () => {
    global.fetch.mockResolvedValue(json(404, { code: 10004, message: 'Unknown Guild' }));
    await expect(isGuildMember(GUILD, USER)).resolves.toBeNull();
  });

  test('forbidden / server error / network error -> null', async () => {
    global.fetch.mockResolvedValueOnce(json(403, { code: 50001 }));
    await expect(isGuildMember(GUILD, USER)).resolves.toBeNull();
    _resetGuildMembershipCache();
    global.fetch.mockResolvedValueOnce(json(502));
    await expect(isGuildMember(GUILD, USER)).resolves.toBeNull();
    _resetGuildMembershipCache();
    global.fetch.mockRejectedValueOnce(new Error('ECONNRESET'));
    await expect(isGuildMember(GUILD, USER)).resolves.toBeNull();
  });

  test('retries once after a 429', async () => {
    global.fetch
      .mockResolvedValueOnce(json(429, { retry_after: 0.01 }))
      .mockResolvedValueOnce(json(200, {}));
    await expect(isGuildMember(GUILD, USER)).resolves.toBe(true);
    expect(global.fetch).toHaveBeenCalledTimes(2);
  });

  test('caches answers and de-duplicates concurrent lookups', async () => {
    global.fetch.mockResolvedValue(json(200, {}));
    const [a, b] = await Promise.all([isGuildMember(GUILD, USER), isGuildMember(GUILD, USER)]);
    expect([a, b]).toEqual([true, true]);
    await isGuildMember(GUILD, USER);
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  test('invalid ids or missing token -> null without calling Discord', async () => {
    await expect(isGuildMember('nope', USER)).resolves.toBeNull();
    await expect(isGuildMember(GUILD, null)).resolves.toBeNull();
    delete process.env.DISCORD_BOT_TOKEN;
    await expect(isGuildMember(GUILD, USER)).resolves.toBeNull();
    expect(global.fetch).not.toHaveBeenCalled();
  });
});

describe('WhodunnitTeamMember.inGuild', () => {
  test('returns null for non-admins without any lookup', async () => {
    const { WhodunnitTeamMember } = require('../schema/resolvers/Whodunnit');
    global.fetch = jest.fn();
    await expect(
      WhodunnitTeamMember.inGuild({ userId: '1' }, { guildId: GUILD }, { user: { id: 2, admin: false } }),
    ).resolves.toBeNull();
    await expect(WhodunnitTeamMember.inGuild({ userId: '1' }, { guildId: GUILD }, {})).resolves.toBeNull();
    expect(global.fetch).not.toHaveBeenCalled();
  });
});
