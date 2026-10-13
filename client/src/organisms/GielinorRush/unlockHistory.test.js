import { formatUnlockTime, getUnlockHistorySections } from './unlockHistory';

describe('getUnlockHistorySections', () => {
  const nodes = [{ nodeId: 'known', title: 'Known Node' }];
  const teams = [
    {
      teamId: 'alpha',
      teamName: 'Alpha',
      nodeUnlockTimes: {
        older: '2026-10-12T01:00:00Z',
        known: '2026-10-13T02:00:00Z',
      },
    },
    {
      teamId: 'beta',
      teamName: 'Beta',
      nodeUnlockTimes: { newest: '2026-10-13T03:00:00Z' },
    },
  ];

  it('sorts newest first, groups by UTC date, and resolves known nodes', () => {
    const sections = getUnlockHistorySections(teams, nodes, true);

    expect(sections.map(([date]) => date)).toEqual(['2026-10-13', '2026-10-12']);
    expect(sections[0][1].map(({ nodeId }) => nodeId)).toEqual(['newest', 'known']);
    expect(sections[0][1][1].node).toBe(nodes[0]);
    expect(sections[0][1][0].node).toBeUndefined();
  });

  it('ignores teams without unlock timestamps', () => {
    expect(getUnlockHistorySections([{ teamId: 'empty' }], nodes, true)).toEqual([]);
  });
});

describe('formatUnlockTime', () => {
  it('formats UTC time with the existing suffix', () => {
    expect(formatUnlockTime('2026-10-12T01:23:00Z', true)).toBe('01:23 UTC');
  });
});
