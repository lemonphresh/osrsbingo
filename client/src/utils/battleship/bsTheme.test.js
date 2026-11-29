import { BS_FOREST_THEME, BS_NAVY_THEME } from './bsTheme';

describe('Battleship visual themes', () => {
  it('keeps the forest admin and referee shell tokens together', () => {
    expect(BS_FOREST_THEME).toEqual({
      background: '#060f0a',
      surface: '#091a10',
      border: '#1a4028',
      hoverBorder: '#1a5c2e',
      accent: '#4ade80',
      action: '#22c55e',
      mutedText: '#6b9e78',
      subduedText: '#3d6b4a',
      text: '#d4f0da',
    });
    expect(Object.isFrozen(BS_FOREST_THEME)).toBe(true);
  });

  it('keeps the navy participant and guide shell tokens together', () => {
    expect(BS_NAVY_THEME).toEqual({
      background: '#071523',
      surface: '#0d2137',
      border: '#1e4976',
      accent: '#38bdf8',
      grid: '#0ea5e9',
      mutedText: '#94a3b8',
      text: '#e2e8f0',
    });
    expect(Object.isFrozen(BS_NAVY_THEME)).toBe(true);
  });
});
