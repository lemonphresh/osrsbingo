import { formatCountdown } from './useCountdown';

describe('formatCountdown', () => {
  const now = Date.parse('2026-10-12T12:00:00.000Z');

  it.each([
    [null, null],
    ['2026-10-12T11:59:59.000Z', 'Ended'],
    ['2026-10-12T12:00:09.000Z', '9s remaining'],
    ['2026-10-12T12:02:09.000Z', '2m 9s remaining'],
    ['2026-10-12T14:02:09.000Z', '2h 2m 9s remaining'],
    ['2026-10-14T13:00:00.000Z', '2d 1h remaining'],
  ])('formats %s as %s', (target, expected) => {
    expect(formatCountdown(target, now)).toBe(expected);
  });
});
