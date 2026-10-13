import { formatRewriteTime, getRewriteHistoryState } from './rewriteHistory';

const activity = (id, teamId, nodeId, timestamp) => ({
  id,
  teamId,
  type: 'node_completed',
  timestamp,
  data: { nodeId },
});

describe('getRewriteHistoryState', () => {
  const older = activity('older', 'alpha', 'a', '2026-10-12T01:00:00Z');
  const newer = activity('newer', 'alpha', 'b', '2026-10-12T03:00:00Z');
  const newestTeam = activity('beta', 'beta', 'c', '2026-10-12T04:00:00Z');
  const ignored = { ...activity('ignored', 'alpha', 'd', '2026-10-12T05:00:00Z'), type: 'other' };
  const teams = [
    { teamId: 'alpha', completedNodes: ['a', 'b'] },
    { teamId: 'beta', completedNodes: ['c'] },
  ];

  it('groups teams and completions newest first and identifies the safe undo', () => {
    const result = getRewriteHistoryState(
      [older, ignored, newer, newestTeam],
      teams,
      new Set(),
      new Set()
    );

    expect(result.completionGroups.map(({ teamId }) => teamId)).toEqual(['beta', 'alpha']);
    expect(result.completionGroups[1].activities.map(({ activity: item }) => item.id)).toEqual([
      'newer',
      'older',
    ]);
    expect(result.completionGroups[1].activities.map(({ isSafeToUndo }) => isSafeToUndo)).toEqual([
      true,
      false,
    ]);
    expect(result.completionCount).toBe(3);
  });

  it('promotes the next current completion when the newest is locally uncompleted', () => {
    const result = getRewriteHistoryState(
      [older, newer],
      teams,
      new Set(['alpha:b']),
      new Set()
    );

    expect(result.completionGroups[0].activities.map(({ isSafeToUndo }) => isSafeToUndo)).toEqual([
      false,
      true,
    ]);
    expect(result.completionGroups[0].activities[0].isCurrentlyCompleted).toBe(false);
  });

  it('deduplicates uncompleted nodes and hides locally recompleted entries', () => {
    const missing = activity('missing-new', 'alpha', 'missing', '2026-10-12T03:00:00Z');
    const duplicate = activity('missing-old', 'alpha', 'missing', '2026-10-12T01:00:00Z');

    expect(
      getRewriteHistoryState([missing, duplicate], teams, new Set(), new Set()).uncompleted
    ).toEqual([missing]);
    expect(
      getRewriteHistoryState(
        [missing, duplicate],
        teams,
        new Set(),
        new Set(['alpha:missing'])
      ).uncompleted
    ).toEqual([]);
  });
});

describe('formatRewriteTime', () => {
  it('preserves the UTC date and time format', () => {
    expect(formatRewriteTime('2026-10-12T01:23:00Z', true)).toBe('2026-10-12 01:23 UTC');
  });
});
