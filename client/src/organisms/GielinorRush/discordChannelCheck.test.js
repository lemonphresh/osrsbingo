import { getDiscordChannelCheckState } from './discordChannelCheck';

describe('getDiscordChannelCheckState', () => {
  it('gives loading precedence over existing data', () => {
    expect(
      getDiscordChannelCheckState(true, {
        checkDiscordChannels: { success: true, eventChannels: [] },
      })
    ).toEqual({ kind: 'loading' });
  });

  it('returns idle before a query has produced data', () => {
    expect(getDiscordChannelCheckState(false, undefined)).toEqual({ kind: 'idle' });
  });

  it('returns the server error or the existing fallback', () => {
    expect(
      getDiscordChannelCheckState(false, {
        checkDiscordChannels: { success: false, error: 'Missing permissions' },
      })
    ).toEqual({ kind: 'error', message: 'Missing permissions' });
    expect(
      getDiscordChannelCheckState(false, {
        checkDiscordChannels: { success: false },
      })
    ).toEqual({ kind: 'error', message: 'Unknown error' });
  });

  it('preserves successful channel results and their order', () => {
    const channels = [
      { channelId: '1', channelName: 'alpha' },
      { channelId: '2', channelName: 'beta' },
    ];

    expect(
      getDiscordChannelCheckState(false, {
        checkDiscordChannels: { success: true, eventChannels: channels },
      })
    ).toEqual({ kind: 'success', channels });
  });
});
