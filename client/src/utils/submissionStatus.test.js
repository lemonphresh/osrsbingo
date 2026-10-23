import { SUBMISSION_STATUS_COLORS, SUBMISSION_STATUS_LABELS } from './submissionStatus';

describe('submission status presentation', () => {
  test('defines the canonical badge colors', () => {
    expect(SUBMISSION_STATUS_COLORS).toEqual({
      PENDING: 'yellow',
      APPROVED: 'green',
      DENIED: 'red',
    });
  });

  test('defines lowercase labels for sentence-case feeds', () => {
    expect(SUBMISSION_STATUS_LABELS).toEqual({
      PENDING: 'pending',
      APPROVED: 'approved',
      DENIED: 'denied',
    });
  });
});
