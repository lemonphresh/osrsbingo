import { CF_EVENT_STATUS_COLORS, CF_EVENT_STATUS_LABELS } from './championForgeStatus';

describe('Champion Forge event status presentation', () => {
  test('defines the canonical event labels', () => {
    expect(CF_EVENT_STATUS_LABELS).toEqual({
      DRAFT: 'Draft',
      GATHERING: 'Gathering',
      OUTFITTING: 'Outfitting',
      BATTLE: 'Battle',
      COMPLETED: 'Completed',
    });
  });

  test('defines the canonical badge colors', () => {
    expect(CF_EVENT_STATUS_COLORS).toEqual({
      DRAFT: 'gray',
      GATHERING: 'green',
      OUTFITTING: 'blue',
      BATTLE: 'red',
      COMPLETED: 'purple',
    });
  });
});
