const mockEventFindByPk = jest.fn();
const mockTeamFindOne = jest.fn();
const mockSubmissionCreate = jest.fn();
const mockSubmissionFindByPk = jest.fn();
const mockPublish = jest.fn();
const mockIsEventAdminOrRef = jest.fn();
const mockApprovalNotification = jest.fn();
const mockDenialNotification = jest.fn();
const mockLoggerError = jest.fn();

jest.mock('uuid', () => ({ v4: () => 'abcdefgh-rest-of-uuid' }));

jest.mock('../db/models', () => ({
  GREvent: { findByPk: mockEventFindByPk },
  GRTeam: { findOne: mockTeamFindOne },
  GRNode: { modelName: 'GRNode' },
  GRSubmission: { create: mockSubmissionCreate, findByPk: mockSubmissionFindByPk },
}));

jest.mock('../schema/pubsub', () => ({ pubsub: { publish: mockPublish } }));
jest.mock('../schema/resolvers/gielinorRush/auth', () => ({
  isEventAdminOrRef: mockIsEventAdminOrRef,
}));
jest.mock('../utils/discordNotifications', () => ({
  sendSubmissionApprovalNotification: mockApprovalNotification,
  sendSubmissionDenialNotification: mockDenialNotification,
}));
jest.mock('../utils/logger', () => ({
  info: jest.fn(),
  warn: jest.fn(),
  error: mockLoggerError,
}));

const mutations = require('../schema/resolvers/gielinorRush/submissions');

const submitArgs = {
  eventId: 'event',
  teamId: 'team',
  nodeId: 'node-a',
  proofUrl: 'https://proof.example/image.png',
  submittedBy: 'discord-user',
  submittedByUsername: 'Player',
  channelId: 'channel',
};

function makeSubmission(overrides = {}) {
  return {
    submissionId: 'submission',
    nodeId: 'node-a',
    submittedBy: 'discord-user',
    proofUrl: submitArgs.proofUrl,
    channelId: 'channel',
    status: 'PENDING_REVIEW',
    team: {
      eventId: 'event',
      teamId: 'team',
      teamName: 'Team One',
      completedNodes: [],
    },
    update: jest.fn(),
    reload: jest.fn(),
    ...overrides,
  };
}

describe('Gielinor Rush submission mutations', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockPublish.mockResolvedValue(undefined);
    mockApprovalNotification.mockResolvedValue(undefined);
    mockDenialNotification.mockResolvedValue(undefined);
  });

  test('exports the existing submission mutation surface', () => {
    expect(Object.keys(mutations)).toEqual(['submitNodeCompletion', 'reviewSubmission']);
  });

  test('creates and publishes a pending submission for an available node', async () => {
    const event = { startDate: null, mapStructure: { locationGroups: [] } };
    const team = { availableNodes: ['node-a'], completedNodes: [] };
    const submission = { submissionId: 'sub_abcdefgh' };
    const load = jest.fn().mockResolvedValue([{ nodeId: 'node-a' }]);
    mockEventFindByPk.mockResolvedValueOnce(event);
    mockTeamFindOne.mockResolvedValueOnce(team);
    mockSubmissionCreate.mockResolvedValueOnce(submission);

    await expect(
      mutations.submitNodeCompletion(null, submitArgs, {
        loaders: { nodesByEventId: { load } },
      })
    ).resolves.toBe(submission);
    expect(mockSubmissionCreate).toHaveBeenCalledWith({
      submissionId: 'sub_abcdefgh',
      teamId: 'team',
      nodeId: 'node-a',
      submittedBy: 'discord-user',
      proofUrl: submitArgs.proofUrl,
      status: 'PENDING_REVIEW',
      channelId: 'channel',
      submittedByUsername: 'Player',
    });
    expect(mockPublish).toHaveBeenCalledWith('SUBMISSION_ADDED_event', {
      submissionAdded: submission,
    });
  });

  test('preserves missing event and team errors', async () => {
    mockEventFindByPk.mockResolvedValueOnce(null);
    mockTeamFindOne.mockResolvedValueOnce({});
    await expect(mutations.submitNodeCompletion(null, submitArgs, {})).rejects.toThrow(
      'Event not found'
    );

    mockEventFindByPk.mockResolvedValueOnce({ startDate: null });
    mockTeamFindOne.mockResolvedValueOnce(null);
    await expect(mutations.submitNodeCompletion(null, submitArgs, {})).rejects.toThrow(
      'Team not found'
    );
    expect(mockSubmissionCreate).not.toHaveBeenCalled();
  });

  test('rejects submissions before the event start or for unavailable nodes', async () => {
    mockEventFindByPk.mockResolvedValueOnce({ startDate: '2999-01-01T00:00:00.000Z' });
    mockTeamFindOne.mockResolvedValueOnce({ availableNodes: ['node-a'] });
    await expect(mutations.submitNodeCompletion(null, submitArgs, {})).rejects.toThrow(
      "Event hasn't started yet"
    );

    mockEventFindByPk
      .mockResolvedValueOnce({ startDate: null })
      .mockResolvedValueOnce({ nodes: [] });
    mockTeamFindOne.mockResolvedValueOnce({ availableNodes: [], completedNodes: [] });
    await expect(mutations.submitNodeCompletion(null, submitArgs, {})).rejects.toThrow(
      'not available'
    );
    expect(mockSubmissionCreate).not.toHaveBeenCalled();
  });

  test('enforces one completed difficulty per location group', async () => {
    const event = {
      startDate: null,
      mapStructure: { locationGroups: [{ groupId: 'group', nodeIds: ['node-a', 'node-b'] }] },
    };
    const team = { availableNodes: ['node-a'], completedNodes: ['node-b'] };
    const load = jest.fn().mockResolvedValue([
      { nodeId: 'node-a', title: 'Hard', mapLocation: 'Lumbridge', locationGroupId: 'group' },
      { nodeId: 'node-b', title: 'Easy', mapLocation: 'Lumbridge', locationGroupId: 'group' },
    ]);
    mockEventFindByPk.mockResolvedValueOnce(event);
    mockTeamFindOne.mockResolvedValueOnce(team);

    await expect(
      mutations.submitNodeCompletion(null, submitArgs, {
        loaders: { nodesByEventId: { load } },
      })
    ).rejects.toThrow('already completed "Easy" at Lumbridge');
    expect(mockSubmissionCreate).not.toHaveBeenCalled();
  });

  test('requires an admin or ref and a still-pending submission', async () => {
    const submission = makeSubmission();
    mockSubmissionFindByPk.mockResolvedValue(submission);
    mockIsEventAdminOrRef.mockResolvedValueOnce(false);
    await expect(
      mutations.reviewSubmission(null, { submissionId: 'submission', approved: true }, {})
    ).rejects.toThrow('Not authorized');

    submission.status = 'APPROVED';
    mockIsEventAdminOrRef.mockResolvedValueOnce(true);
    await expect(
      mutations.reviewSubmission(
        null,
        { submissionId: 'submission', approved: true },
        { user: { id: 'admin' } }
      )
    ).rejects.toThrow('already been approved');
    expect(submission.update).not.toHaveBeenCalled();
  });

  test('approves, publishes, and sends the existing notification payload', async () => {
    const submission = makeSubmission();
    const load = jest
      .fn()
      .mockResolvedValue([
        { nodeId: 'node-a', title: 'Task', mapLocation: 'Varrock', difficultyTier: 3 },
      ]);
    mockSubmissionFindByPk.mockResolvedValueOnce(submission);
    mockIsEventAdminOrRef.mockResolvedValueOnce(true);

    await expect(
      mutations.reviewSubmission(
        null,
        { submissionId: 'submission', approved: true, reviewerId: 'reviewer' },
        {
          user: { id: 'admin', displayName: 'Admin Name' },
          loaders: { nodesByEventId: { load } },
        }
      )
    ).resolves.toBe(submission);
    expect(submission.update).toHaveBeenCalledWith({
      status: 'APPROVED',
      reviewedBy: 'reviewer',
      reviewedAt: expect.any(Date),
    });
    expect(submission.reload).toHaveBeenCalled();
    expect(mockPublish).toHaveBeenCalledWith('SUBMISSION_REVIEWED_event', {
      submissionReviewed: submission,
    });
    expect(mockApprovalNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        channelId: 'channel',
        nodeName: 'Task',
        nodeLocation: 'Varrock',
        difficultyTier: 3,
        teamName: 'Team One',
        reviewerName: 'Admin Name',
      })
    );
  });

  test('denies with the existing default reason and tolerates notification failure', async () => {
    const submission = makeSubmission();
    mockSubmissionFindByPk.mockResolvedValueOnce(submission);
    mockIsEventAdminOrRef.mockResolvedValueOnce(true);
    mockDenialNotification.mockRejectedValueOnce(new Error('Discord unavailable'));

    await expect(
      mutations.reviewSubmission(
        null,
        { submissionId: 'submission', approved: false, reviewerId: 'reviewer' },
        { user: { id: 'admin' } }
      )
    ).resolves.toBe(submission);
    expect(mockDenialNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        denialReason:
          'No specific reason provided, but common issues include missing proof or incorrect event password.',
      })
    );
    expect(mockLoggerError).toHaveBeenCalledWith(
      '[reviewSubmission] ❌ Discord notification failed:',
      'Discord unavailable'
    );
  });

  test('skips Discord notification for a node the team already completed', async () => {
    const submission = makeSubmission({
      team: {
        eventId: 'event',
        teamId: 'team',
        teamName: 'Team One',
        completedNodes: ['node-a'],
      },
    });
    mockSubmissionFindByPk.mockResolvedValueOnce(submission);
    mockIsEventAdminOrRef.mockResolvedValueOnce(true);

    await mutations.reviewSubmission(
      null,
      { submissionId: 'submission', approved: true, reviewerId: 'reviewer' },
      { user: { id: 'admin' } }
    );
    expect(mockApprovalNotification).not.toHaveBeenCalled();
    expect(mockDenialNotification).not.toHaveBeenCalled();
  });
});
