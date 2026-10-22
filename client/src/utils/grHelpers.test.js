import { formatCompactGP, formatGP, formatGPInMillions } from './grHelpers';

describe('Gielinor Rush GP formatting', () => {
  describe('formatGP', () => {
    test('uses the compact zero label expected by summary displays', () => {
      expect(formatGP(0)).toBe('0');
      expect(formatGP(null)).toBe('0');
    });

    test('formats non-zero amounts in millions with one decimal', () => {
      expect(formatGP(500_000)).toBe('0.5M');
      expect(formatGP(2_500_000)).toBe('2.5M');
    });
  });

  describe('formatGPInMillions', () => {
    test('always renders zero in the millions-based form', () => {
      expect(formatGPInMillions(0)).toBe('0.0M');
      expect(formatGPInMillions(null)).toBe('0.0M');
    });

    test('accepts numeric strings from GraphQL scalar fields', () => {
      expect(formatGPInMillions('1250000')).toBe('1.3M');
    });
  });

  describe('formatCompactGP', () => {
    test.each([
      [undefined, '0'],
      [0, '0'],
      [999, '999'],
      [1_499, '1K'],
      [1_500, '2K'],
      [1_250_000, '1.3M'],
      ['2500000', '2.5M'],
    ])('formats %p as %s', (amount, expected) => {
      expect(formatCompactGP(amount)).toBe(expected);
    });
  });
});
