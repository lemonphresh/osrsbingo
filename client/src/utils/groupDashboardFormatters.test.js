import { formatDashboardValue, formatGoalValue } from './groupDashboardFormatters';

describe('Group Dashboard compact-number formatting', () => {
  test.each([
    [999, '999'],
    [1_250, '1.3K'],
    [1_250_000, '1.25M'],
  ])('goal values preserve higher precision for %p', (value, expected) => {
    expect(formatGoalValue(value)).toBe(expected);
  });

  test.each([
    [undefined, '0'],
    [999, '999'],
    [1_250, '1K'],
    [1_250_000, '1.3M'],
  ])('dashboard values preserve summary precision for %p', (value, expected) => {
    expect(formatDashboardValue(value)).toBe(expected);
  });
});
