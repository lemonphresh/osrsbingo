const mockEventFindByPk = jest.fn();
const mockTeamFindOne = jest.fn();
const mockTeamFindAll = jest.fn();
const mockNodeFindByPk = jest.fn();
const mockNodeFindOne = jest.fn();
const mockSubmissionFindAll = jest.fn();
const mockActivityCreate = jest.fn();
const mockUserFindByPk = jest.fn();

jest.mock('../db/models', () => ({
  GREvent: { findByPk: mockEventFindByPk },
  GRTeam: { findOne: mockTeamFindOne, findAll: mockTeamFindAll },
  GRNode: { findByPk: mockNodeFindByPk, findOne: mockNodeFindOne },
  GRSubmission: { findAll: mockSubmissionFindAll },
  GRActivity: { create: mockActivityCreate },
  User: { findByPk: mockUserFindByPk },
}));

jest.mock('uuid', () => ({ v4: () => '12345678-aaaa-bbbb-cccc-123456789012' }));

const mockCreateBuff = jest.fn((buffType) => ({
  buffId: `buff-${buffType}`,
  buffType,
  usesRemaining: 2,
  maxUses: 2,
}));
jest.mock('../utils/gielinorRush/buffHelpers', () => ({
  createBuff: mockCreateBuff,
  canApplyBuff: jest.fn(),
}));

const mockIsEventAdminOrRef = jest.fn();
const mockCanPerformTeamAction = jest.fn();
jest.mock('../schema/resolvers/gielinorRush/auth', () => ({
  isEventAdminOrRef: mockIsEventAdminOrRef,
  canPerformTeamAction: mockCanPerformTeamAction,
}));

const mockSendNodeCompletionNotification = jest.fn().mockResolvedValue(undefined);
const mockSendAllNodesCompletedNotification = jest.fn().mockResolvedValue(undefined);
jest.mock('../utils/discordNotifications', () => ({
  sendSubmissionApprovalNotification: jest.fn(),
  sendSubmissionDenialNotification: jest.fn(),
  sendNodeCompletionNotification: mockSendNodeCompletionNotification,
  sendAllNodesCompletedNotification: mockSendAllNodesCompletedNotification,
}));

const mockPublish = jest.fn();
jest.mock('../schema/pubsub', () => ({ pubsub: { publish: mockPublish } }));
jest.mock('../utils/gielinorRush/grMapGenerator', () => ({ generateMap: jest.fn() }));
jest.mock('../utils/gielinorRush/objectiveBuilder', () => ({
  getDefaultContentSelections: jest.fn(),
}));
jest.mock('../utils/gielinorRush/nodeCache', () => ({ invalidateEventNodes: jest.fn() }));
jest.mock('../../bot/utils/verify', () => ({
  verifyGuild: jest.fn(),
  checkEventChannels: jest.fn(),
}));
jest.mock('../../bot/verify', () => ({
  sendLaunchMessage: jest.fn(),
  sendCompleteMessage: jest.fn(),
}));
jest.mock('../utils/logger', () => ({
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
}));

const nodeMutations = require('../schema/resolvers/gielinorRush/nodes');

const EVENT_ID = 'event-1';
const TEAM_ID = 'team-1';
const NODE_ID = 'node-1';
const USER_CONTEXT = { user: { id: 'admin-1' } };

function makeEvent() {
  return {
    eventId: EVENT_ID,
    mapStructure: {
      locationGroups: [{ groupId: 'group-1', nodeIds: [NODE_ID, 'node-sibling'] }],
    },
    discordConfig: {},
  };
}

function makeNode() {
  return {
    nodeId: NODE_ID,
    eventId: EVENT_ID,
    title: 'The Test Node',
    mapLocation: 'Lumbridge',
    locationGroupId: 'group-1',
    difficultyTier: 2,
    nodeType: 'BOSS',
    unlocks: ['node-next'],
    rewards: {
      gp: 500,
      keys: [{ color: 'red', quantity: 2 }],
      buffs: [{ buffType: 'LUCKY' }],
    },
  };
}

function makeTeam(overrides = {}) {
  const team = {
    teamId: TEAM_ID,
    teamName: 'Test Team',
    completedNodes: [],
    availableNodes: [NODE_ID, 'node-sibling'],
    inProgressNodes: [NODE_ID, 'node-sibling'],
    nodeUnlockTimes: {},
    currentPot: '100',
    keysHeld: [{ color: 'red', quantity: 1 }],
    activeBuffs: [],
    buffHistory: [],
    update: jest.fn(async (patch) => Object.assign(team, patch)),
    changed: jest.fn(),
    save: jest.fn(async () => team),
    reload: jest.fn(async () => team),
    ...overrides,
  };
  return team;
}

function arrange({ team = makeTeam(), event = makeEvent(), node = makeNode(), nodes } = {}) {
  const allNodes = nodes ?? [node, { nodeId: 'node-next', nodeType: 'BOSS', rewards: { gp: 50 } }];
  mockEventFindByPk.mockResolvedValue(event);
  mockTeamFindOne.mockResolvedValue(team);
  mockNodeFindByPk.mockResolvedValue(node);
  mockSubmissionFindAll.mockResolvedValue([]);
  mockIsEventAdminOrRef.mockResolvedValue(true);
  mockCanPerformTeamAction.mockResolvedValue({ authorized: true, reason: 'admin' });
  return {
    team,
    event,
    node,
    context: {
      ...USER_CONTEXT,
      loaders: { nodesByEventId: { load: jest.fn().mockResolvedValue(allNodes) } },
    },
  };
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe('Gielinor Rush node completion mutations', () => {
  test('adminCompleteNode requires an authenticated admin or ref', async () => {
    arrange();

    await expect(
      nodeMutations.adminCompleteNode(
        null,
        { eventId: EVENT_ID, teamId: TEAM_ID, nodeId: NODE_ID },
        {}
      )
    ).rejects.toThrow('Not authenticated');
    expect(mockTeamFindOne).not.toHaveBeenCalled();
  });

  test('adminCompleteNode applies progression and every reward type', async () => {
    const { team, context } = arrange();

    await nodeMutations.adminCompleteNode(
      null,
      { eventId: EVENT_ID, teamId: TEAM_ID, nodeId: NODE_ID },
      context
    );

    expect(team.update).toHaveBeenCalledWith(
      expect.objectContaining({
        completedNodes: [NODE_ID],
        availableNodes: ['node-next'],
        inProgressNodes: [],
        currentPot: '600',
        keysHeld: [{ color: 'red', quantity: 3 }],
        activeBuffs: [expect.objectContaining({ buffType: 'LUCKY' })],
        nodeUnlockTimes: { 'node-next': expect.any(String) },
      })
    );
    expect(mockActivityCreate).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'node_completed', teamId: TEAM_ID })
    );
    expect(mockActivityCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'gp_gained',
        data: expect.objectContaining({ newTotal: '600' }),
      })
    );
    expect(mockPublish).toHaveBeenCalledWith(
      `NODE_COMPLETED_${EVENT_ID}`,
      expect.objectContaining({ nodeCompleted: expect.objectContaining({ nodeId: NODE_ID }) })
    );
  });

  test('adminCompleteNode sends proof and all-nodes-completed notifications', async () => {
    const node = makeNode();
    const { context } = arrange({
      node,
      nodes: [
        node,
        { nodeId: 'start', nodeType: 'START', rewards: { gp: 0 } },
        { nodeId: 'inn', nodeType: 'INN', rewards: { gp: 0 } },
      ],
    });
    mockSubmissionFindAll
      .mockResolvedValueOnce([
        {
          channelId: 'proof-channel',
          submittedBy: 'discord-1',
          submittedByUsername: 'Ghost Hunter',
        },
      ])
      .mockResolvedValueOnce([{ channelId: 'proof-channel' }]);

    await nodeMutations.adminCompleteNode(
      null,
      { eventId: EVENT_ID, teamId: TEAM_ID, nodeId: NODE_ID },
      context
    );

    expect(mockSendNodeCompletionNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        channelIds: ['proof-channel'],
        submitters: [{ discordId: 'discord-1', username: 'Ghost Hunter' }],
        nodeName: 'The Test Node',
      })
    );
    expect(mockSendAllNodesCompletedNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        channelIds: ['proof-channel'],
        finalPot: '600',
        nodesCompleted: 1,
        gpFromNodes: 500,
      })
    );
  });

  test('adminCompleteNode rejects a second difficulty in the same location group', async () => {
    const team = makeTeam({ completedNodes: ['node-sibling'] });
    const sibling = { nodeId: 'node-sibling', title: 'Hard Test Node', nodeType: 'BOSS' };
    const { context } = arrange({ team, nodes: [makeNode(), sibling] });

    await expect(
      nodeMutations.adminCompleteNode(
        null,
        { eventId: EVENT_ID, teamId: TEAM_ID, nodeId: NODE_ID },
        context
      )
    ).rejects.toThrow('Team has already completed "Hard Test Node" at this location.');
    expect(team.update).not.toHaveBeenCalled();
  });

  test('adminUncompleteNode reverses rewards and restores its location choices', async () => {
    const team = makeTeam({
      completedNodes: [NODE_ID],
      availableNodes: ['node-next'],
      currentPot: '400',
      keysHeld: [{ color: 'red', quantity: 3 }],
      activeBuffs: [mockCreateBuff('LUCKY')],
      nodeUnlockTimes: { 'node-next': '2026-10-01T00:00:00.000Z' },
    });
    const { context } = arrange({ team });

    await nodeMutations.adminUncompleteNode(
      null,
      { eventId: EVENT_ID, teamId: TEAM_ID, nodeId: NODE_ID },
      context
    );

    expect(team.update).toHaveBeenCalledWith({
      completedNodes: [],
      availableNodes: [NODE_ID, 'node-sibling'],
      currentPot: '0',
      keysHeld: [{ color: 'red', quantity: 1 }],
      activeBuffs: [],
      nodeUnlockTimes: {},
    });
    expect(mockActivityCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'node_uncompleted',
        data: expect.objectContaining({ consumedBuffs: [], uncompletedBy: 'admin-1' }),
      })
    );
  });

  test('adminUncompleteNode preserves a spent reward buff and records that it cannot be returned', async () => {
    const spentBuff = {
      buffId: 'spent-lucky',
      buffType: 'LUCKY',
      usesRemaining: 1,
      maxUses: 2,
    };
    const team = makeTeam({
      completedNodes: [NODE_ID],
      activeBuffs: [spentBuff],
    });
    const { context } = arrange({ team });

    await nodeMutations.adminUncompleteNode(
      null,
      { eventId: EVENT_ID, teamId: TEAM_ID, nodeId: NODE_ID },
      context
    );

    expect(team.update).toHaveBeenCalledWith(expect.objectContaining({ activeBuffs: [spentBuff] }));
    expect(mockActivityCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'node_uncompleted',
        data: expect.objectContaining({ consumedBuffs: ['LUCKY'] }),
      })
    );
  });

  test('adminSilentReCompleteNode restores state without completion notifications', async () => {
    const { team, context } = arrange();

    await nodeMutations.adminSilentReCompleteNode(
      null,
      { eventId: EVENT_ID, teamId: TEAM_ID, nodeId: NODE_ID },
      context
    );

    expect(team.update).toHaveBeenCalledWith(
      expect.objectContaining({
        completedNodes: [NODE_ID],
        availableNodes: ['node-next'],
        currentPot: '600',
      })
    );
    expect(mockActivityCreate).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'node_recompleted' })
    );
    expect(mockSendNodeCompletionNotification).not.toHaveBeenCalled();
    expect(mockSendAllNodesCompletedNotification).not.toHaveBeenCalled();
  });
});

describe('Gielinor Rush node state and repair mutations', () => {
  test('adminRestoreLocationGroupSiblings restores only incomplete siblings', async () => {
    const team = makeTeam({
      completedNodes: ['node-complete'],
      availableNodes: [NODE_ID],
    });
    const event = makeEvent();
    event.mapStructure.locationGroups[0].nodeIds.push('node-complete');
    arrange({ team, event });

    await nodeMutations.adminRestoreLocationGroupSiblings(
      null,
      { eventId: EVENT_ID, teamId: TEAM_ID, nodeId: NODE_ID },
      USER_CONTEXT
    );

    expect(team.update).toHaveBeenCalledWith({
      availableNodes: [NODE_ID, 'node-sibling'],
    });
  });

  test('adminRepairLocationGroupAvailability updates only teams with a partial available group', async () => {
    const event = makeEvent();
    const partialTeam = makeTeam({ teamId: 'partial', availableNodes: [NODE_ID] });
    const unavailableTeam = makeTeam({ teamId: 'unavailable', availableNodes: [] });
    mockEventFindByPk.mockResolvedValue(event);
    mockTeamFindAll.mockResolvedValue([partialTeam, unavailableTeam]);
    mockIsEventAdminOrRef.mockResolvedValue(true);

    const result = await nodeMutations.adminRepairLocationGroupAvailability(
      null,
      { eventId: EVENT_ID },
      USER_CONTEXT
    );

    expect(partialTeam.update).toHaveBeenCalledWith({
      availableNodes: [NODE_ID, 'node-sibling'],
    });
    expect(unavailableTeam.update).not.toHaveBeenCalled();
    expect(result).toEqual([partialTeam]);
  });

  test('addNodeComment records the authenticated ref and preserves existing notes', async () => {
    const team = makeTeam({
      nodeNotes: { other: [{ id: 'existing' }] },
    });
    mockTeamFindOne.mockResolvedValue(team);
    mockUserFindByPk.mockResolvedValue({ displayName: 'Ref Pumpkin' });
    mockIsEventAdminOrRef.mockResolvedValue(true);

    await nodeMutations.addNodeComment(
      null,
      { eventId: EVENT_ID, teamId: TEAM_ID, nodeId: NODE_ID, text: 'needs a clearer screenshot' },
      USER_CONTEXT
    );

    expect(team.update).toHaveBeenCalledWith({
      nodeNotes: {
        other: [{ id: 'existing' }],
        [NODE_ID]: [
          expect.objectContaining({
            id: 'c_12345678',
            text: 'needs a clearer screenshot',
            authorId: 'admin-1',
            authorName: 'Ref Pumpkin',
            timestamp: expect.any(String),
          }),
        ],
      },
    });
  });

  test("deleteNodeComment prevents a ref from deleting another author's note", async () => {
    const team = makeTeam({
      nodeNotes: {
        [NODE_ID]: [{ id: 'comment-1', authorId: 'someone-else', text: 'keep me' }],
      },
    });
    mockTeamFindOne.mockResolvedValue(team);
    mockIsEventAdminOrRef.mockResolvedValue(true);

    await expect(
      nodeMutations.deleteNodeComment(
        null,
        { eventId: EVENT_ID, teamId: TEAM_ID, nodeId: NODE_ID, commentId: 'comment-1' },
        USER_CONTEXT
      )
    ).rejects.toThrow('You can only delete your own comments.');
    expect(team.update).not.toHaveBeenCalled();
  });

  test('updateNodeProgress clamps to the objective and publishes the stored value', async () => {
    const team = makeTeam({ nodeProgress: { other: 3 } });
    mockTeamFindOne.mockResolvedValue(team);
    mockNodeFindOne.mockResolvedValue({ nodeId: NODE_ID, objective: { quantity: 10 } });
    mockIsEventAdminOrRef.mockResolvedValue(true);

    await nodeMutations.updateNodeProgress(
      null,
      { eventId: EVENT_ID, teamId: TEAM_ID, nodeId: NODE_ID, value: 99 },
      USER_CONTEXT
    );

    expect(team.nodeProgress).toEqual({ other: 3, [NODE_ID]: 10 });
    expect(team.changed).toHaveBeenCalledWith('nodeProgress', true);
    expect(mockPublish).toHaveBeenCalledWith(`NODE_PROGRESS_UPDATED_${EVENT_ID}`, {
      nodeProgressUpdated: { eventId: EVENT_ID, teamId: TEAM_ID, nodeId: NODE_ID, value: 10 },
    });
  });

  test('toggleNodeInProgress replaces a sibling from the same location group', async () => {
    const team = makeTeam({ inProgressNodes: ['node-sibling', 'unrelated'] });
    const event = makeEvent();
    mockTeamFindOne.mockResolvedValue(team);
    mockNodeFindOne.mockResolvedValue(makeNode());
    mockEventFindByPk.mockResolvedValue(event);
    mockCanPerformTeamAction.mockResolvedValue({ authorized: true, reason: 'admin' });

    await nodeMutations.toggleNodeInProgress(
      null,
      { eventId: EVENT_ID, teamId: TEAM_ID, nodeId: NODE_ID },
      USER_CONTEXT
    );

    expect(team.inProgressNodes).toEqual(['unrelated', NODE_ID]);
    expect(mockPublish).toHaveBeenCalledWith(`TEAM_UPDATED_${EVENT_ID}`, {
      teamUpdated: team,
    });
  });
});
