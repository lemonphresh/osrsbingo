export function getDiscordChannelCheckState(loading, data) {
  if (loading) return { kind: 'loading' };
  if (!data) return { kind: 'idle' };

  const result = data.checkDiscordChannels;
  if (!result.success) {
    return { kind: 'error', message: result.error || 'Unknown error' };
  }

  return { kind: 'success', channels: result.eventChannels };
}
