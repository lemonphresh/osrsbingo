import {
  formatHistoryGp,
  getHistoryNodeName,
  getHistoryRewards,
  getHistorySections,
} from './fullHistory';

describe('formatHistoryGp', () => {
  it.each([
    [undefined, null],
    [999, '999 gp'],
    [1_500, '2K gp'],
    [1_250_000, '1.3M gp'],
  ])('formats %p as %p', (amount, expected) => {
    expect(formatHistoryGp(amount)).toBe(expected);
  });
});

describe('getHistorySections', () => {
  const activities = [
    { id: 'a', type: 'node_completed', teamId: 'one', timestamp: '2026-10-12T01:00:00Z' },
    { id: 'b', type: 'gp_gained', teamId: 'one', timestamp: '2026-10-12T02:00:00Z' },
    { id: 'c', type: 'inn_visited', teamId: 'two', timestamp: '2026-10-13T01:00:00Z' },
  ];

  it('omits standalone GP entries and groups UTC dates in input order', () => {
    expect(getHistorySections(activities, null, true)).toEqual([
      ['2026-10-12', [activities[0]]],
      ['2026-10-13', [activities[2]]],
    ]);
  });

  it('filters by team', () => {
    expect(getHistorySections(activities, 'two', true)).toEqual([['2026-10-13', [activities[2]]]]);
  });
});

describe('getHistoryRewards', () => {
  it('preserves reward precedence and display order', () => {
    expect(
      getHistoryRewards({
        type: 'node_uncompleted',
        data: {
          reward: 2_000,
          amount: 9_000,
          keyRewards: [{ color: 'Gold', quantity: 2 }],
          keysRemoved: [{ color: 'unknown', quantity: 1 }],
          keysSpent: [{ color: 'red', quantity: 3 }],
          buffRewards: [{ buffType: 'Scout' }],
          consumedBuffs: ['Shield'],
        },
      }).map(({ text, scheme, variant }) => ({ text, scheme, variant }))
    ).toEqual([
      { text: '−2K gp', scheme: 'yellow', variant: 'subtle' },
      { text: '+2', scheme: 'yellow', variant: 'subtle' },
      { text: '−1', scheme: 'gray', variant: 'outline' },
      { text: '−3', scheme: 'red', variant: 'outline' },
      { text: '+Scout', scheme: 'purple', variant: 'subtle' },
      { text: 'Shield already used', scheme: 'red', variant: 'outline' },
    ]);
  });
});

describe('getHistoryNodeName', () => {
  it('uses the existing fallback order', () => {
    expect(getHistoryNodeName({ data: { innName: 'The Inn', nodeId: 'node' } })).toBe('The Inn');
    expect(getHistoryNodeName({})).toBe('—');
  });
});
