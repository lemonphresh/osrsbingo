import { calculateGpSplit, formatSplitGp } from './gpSplitCalculator';

const member = (discordUserId) => ({ discordUserId });
const team = (teamId, currentPot, memberCount = 2) => ({
  teamId,
  teamName: teamId,
  currentPot,
  members: Array.from({ length: memberCount }, (_, index) => member(`${teamId}-${index}`)),
});
const event = (prizePoolTotal) => ({
  eventConfig: { prize_pool_total: prizePoolTotal },
});

describe('formatSplitGp', () => {
  it.each([
    [0, '0'],
    [999, '999'],
    [1_499, '1k'],
    [1_500, '2k'],
    [1_250_000, '1.25M'],
  ])('formats %s as %s', (value, expected) => {
    expect(formatSplitGp(value)).toBe(expected);
  });
});

describe('calculateGpSplit', () => {
  it('sorts teams by pot and divides each pot among its members', () => {
    const result = calculateGpSplit(
      event(10_000),
      [team('second', 2_000), team('first', 4_000)],
      false,
      false
    );

    expect(result.totalEarned).toBe(6_000);
    expect(result.prizePoolLeftover).toBe(4_000);
    expect(result.teamSplits.map(({ team: splitTeam }) => splitTeam.teamId)).toEqual([
      'first',
      'second',
    ]);
    expect(result.teamSplits.map(({ pot, perMember }) => ({ pot, perMember }))).toEqual([
      { pot: 4_000, perMember: 2_000 },
      { pot: 2_000, perMember: 1_000 },
    ]);
  });

  it('can award all leftover GP to the leading team', () => {
    const result = calculateGpSplit(
      event(10_000),
      [team('first', 4_000), team('second', 2_000)],
      true,
      false
    );

    expect(result.teamSplits.map(({ pot }) => pot)).toEqual([8_000, 2_000]);
  });

  it('can split leftover GP between two teams tied for first', () => {
    const result = calculateGpSplit(
      event(11_001),
      [team('a', 4_000), team('b', 4_000)],
      false,
      true
    );

    expect(result.isTopTied).toBe(true);
    expect(result.prizePoolLeftover).toBe(3_001);
    expect(result.teamSplits.map(({ pot }) => pot)).toEqual([5_500, 5_500]);
  });

  it('never reports a negative leftover', () => {
    const result = calculateGpSplit(event(1_000), [team('a', 2_000)], false, false);

    expect(result.prizePoolLeftover).toBe(0);
  });

  it('uses zero per-member GP for an empty team', () => {
    const result = calculateGpSplit(event(0), [team('a', 2_000, 0)], false, false);

    expect(result.teamSplits[0].memberCount).toBe(0);
    expect(result.teamSplits[0].perMember).toBe(0);
  });
});
