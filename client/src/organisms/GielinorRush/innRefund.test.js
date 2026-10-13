import { formatInnRefundGp, getInnRefundGroups } from './innRefund';

describe('formatInnRefundGp', () => {
  it.each([
    [undefined, '0 gp'],
    [0, '0 gp'],
    [999, '999 gp'],
    [1_499, '1K gp'],
    [1_500, '2K gp'],
    [1_250_000, '1.3M gp'],
  ])('formats %p as %s', (amount, expected) => {
    expect(formatInnRefundGp(amount)).toBe(expected);
  });
});

describe('getInnRefundGroups', () => {
  it('groups transactions by team while preserving team and transaction order', () => {
    const alphaTransactions = [{ nodeId: 'a1' }, { nodeId: 'a2' }];
    const betaTransactions = [{ nodeId: 'b1' }];
    const teams = [
      { teamId: 'alpha', teamName: 'Alpha', innTransactions: alphaTransactions },
      { teamId: 'empty', teamName: 'Empty' },
      { teamId: 'beta', teamName: 'Beta', innTransactions: betaTransactions },
    ];

    expect(getInnRefundGroups(teams)).toEqual([
      { team: teams[0], transactions: alphaTransactions },
      { team: teams[2], transactions: betaTransactions },
    ]);
  });

  it('returns no groups when there are no transactions', () => {
    expect(getInnRefundGroups([{ teamId: 'alpha' }])).toEqual([]);
  });
});
