import { GROUP_RANK_COLORS } from './groupDashboardTheme';

describe('Group Dashboard rank colors', () => {
  test('uses the canonical gold, silver, and bronze order', () => {
    expect(GROUP_RANK_COLORS).toEqual(['#f5c518', '#c0c0c0', '#cd7f32']);
  });

  test('cannot be mutated by a consumer', () => {
    expect(Object.isFrozen(GROUP_RANK_COLORS)).toBe(true);
  });
});
