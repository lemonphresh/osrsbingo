// server/__tests__/graphql.test.js
//
// Schema validation tests - no database required!
// Tests that all queries/mutations are valid against the schema.
// Run with: npm test

const { parse, validate } = require('graphql');
const { makeExecutableSchema } = require('@graphql-tools/schema');
const { typeDefs } = require('../schema');

// Build schema with mock resolvers (just need structure, not implementation)
const mockResolvers = {
  Query: {},
  Mutation: {},
  Subscription: {},
  DateTime: require('graphql-scalars').DateTimeResolver,
  JSON: require('graphql-scalars').JSONResolver,
};

const schema = makeExecutableSchema({
  typeDefs,
  resolvers: mockResolvers,
  resolverValidationOptions: { requireResolversForResolveType: 'ignore' },
});

// Helper to validate an operation
const validateOperation = (operationString) => {
  try {
    const document = parse(operationString);
    const errors = validate(schema, document);
    return { valid: errors.length === 0, errors };
  } catch (parseError) {
    return { valid: false, errors: [parseError] };
  }
};

// ============================================================
// USER QUERIES
// ============================================================

describe('User Queries', () => {
  test('GET_USERS', () => {
    const result = validateOperation(`
      query GetUsers {
        getUsers {
          id
          admin
          displayName
          username
          rsn
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('GET_USER', () => {
    const result = validateOperation(`
      query GetUser($id: ID!) {
        getUser(id: $id) {
          id
          displayName
          username
          rsn
          admin
          discordUserId
          editorBoards {
            id
            name
          }
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('SEARCH_USERS', () => {
    const result = validateOperation(`
      query SearchUsers($search: String!) {
        searchUsers(search: $search) {
          id
          displayName
          username
          rsn
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('SEARCH_USERS_BY_IDS', () => {
    const result = validateOperation(`
      query SearchUsersByIds($ids: [ID!]!) {
        searchUsersByIds(ids: $ids) {
          id
          displayName
          username
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('GET_USER_BY_DISCORD_ID', () => {
    const result = validateOperation(`
      query GetUserByDiscordId($discordUserId: String!) {
        getUserByDiscordId(discordUserId: $discordUserId) {
          id
          displayName
          username
          rsn
          discordUserId
        }
      }
    `);
    expect(result.valid).toBe(true);
  });
});

// ============================================================
// BINGO BOARD QUERIES
// ============================================================

describe('BingoBoard Queries', () => {
  test('GET_BOARD', () => {
    const result = validateOperation(`
      query GetBingoBoard($id: ID!) {
        getBingoBoard(id: $id) {
          id
          name
          description
          type
          category
          layout
          isPublic
          theme
          userId
          team
          totalValue
          totalValueCompleted
          bonusSettings {
            allowDiagonals
            horizontalBonus
            verticalBonus
            diagonalBonus
            blackoutBonus
          }
          editors {
            id
            displayName
            username
            rsn
          }
          tiles {
            id
            name
            value
            icon
            isComplete
            completedBy
            dateCompleted
          }
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('GET_PUBLIC_BOARDS', () => {
    const result = validateOperation(`
      query GetPublicBoards($limit: Int, $offset: Int, $category: String, $searchQuery: String) {
        getPublicBoards(limit: $limit, offset: $offset, category: $category, searchQuery: $searchQuery) {
          totalCount
          boards {
            id
            name
            category
            layout
            theme
          }
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('GET_ALL_BOARDS', () => {
    const result = validateOperation(`
      query GetAllBoards($limit: Int, $offset: Int) {
        getAllBoards(limit: $limit, offset: $offset) {
          totalCount
          boards {
            id
            name
            category
            isPublic
          }
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('GET_FEATURED_BOARDS', () => {
    const result = validateOperation(`
      query GetFeaturedBoards($limit: Int, $offset: Int) {
        getFeaturedBoards(limit: $limit, offset: $offset) {
          totalCount
          boards {
            id
            name
          }
        }
      }
    `);
    expect(result.valid).toBe(true);
  });
});

// ============================================================
// EDITOR INVITATION QUERIES
// ============================================================

describe('EditorInvitation Queries', () => {
  test('GET_PENDING_INVITATIONS', () => {
    const result = validateOperation(`
      query GetPendingInvitations {
        pendingInvitations {
          id
          boardId
          status
          boardDetails {
            id
            name
          }
          inviterUser {
            displayName
            username
          }
        }
      }
    `);
    expect(result.valid).toBe(true);
  });
});

// ============================================================
// TREASURE HUNT QUERIES
// ============================================================

describe('GielinorRush Queries', () => {
  test('GET_GR_EVENT', () => {
    const result = validateOperation(`
      query GetGREvent($eventId: ID!) {
        getGREvent(eventId: $eventId) {
          eventId
          eventName
          eventPassword
          status
          clanId
          startDate
          endDate
          eventConfig
          derivedValues
          contentSelections
          mapStructure
          discordConfig
          creatorId
          adminIds
          admins {
            id
            displayName
            username
          }
          teams {
            teamId
            teamName
            currentPot
            completedNodes
            availableNodes
          }
          nodes {
            nodeId
            nodeType
            title
            description
            coordinates
            mapLocation
          }
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('GET_ALL_GR_EVENTS', () => {
    const result = validateOperation(`
      query GetAllGREvents($userId: ID) {
        getAllGREvents(userId: $userId) {
          eventId
          eventName
          status
          startDate
          endDate
          teams {
            teamId
            teamName
          }
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('GET_MY_GR_EVENTS', () => {
    const result = validateOperation(`
      query GetMyGREvents {
        getMyGREvents {
          eventId
          eventName
          status
          startDate
          endDate
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('GET_GR_TEAM', () => {
    const result = validateOperation(`
      query GetGRTeam($eventId: ID!, $teamId: ID!) {
        getGRTeam(eventId: $eventId, teamId: $teamId) {
          teamId
          teamName
          members {
            discordUserId
            discordUsername
            discordAvatar
            username
          }
          currentPot
          keysHeld
          completedNodes
          availableNodes
          activeBuffs
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('GET_GR_LEADERBOARD', () => {
    const result = validateOperation(`
      query GetGREventLeaderboard($eventId: ID!) {
        getGREventLeaderboard(eventId: $eventId) {
          teamId
          teamName
          currentPot
          completedNodes
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('GET_PENDING_SUBMISSIONS', () => {
    const result = validateOperation(`
      query GetPendingSubmissions($eventId: ID!) {
        getPendingSubmissions(eventId: $eventId) {
          submissionId
          teamId
          nodeId
          status
          team {
            teamId
            teamName
          }
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('GET_ALL_SUBMISSIONS', () => {
    const result = validateOperation(`
      query GetAllSubmissions($eventId: ID!) {
        getAllSubmissions(eventId: $eventId) {
          submissionId
          teamId
          nodeId
          submittedBy
          submittedByUsername
          channelId
          proofUrl
          status
          reviewedBy
          reviewedAt
          submittedAt
          team {
            teamId
            teamName
          }
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('GET_GR_ACTIVITIES', () => {
    const result = validateOperation(`
      query GetGRActivities($eventId: ID!, $limit: Int) {
        getGRActivities(eventId: $eventId, limit: $limit) {
          id
          eventId
          teamId
          type
          data
          timestamp
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('GET_ASSOCIATED_GR_EVENTS', () => {
    const result = validateOperation(`
      query GetAssociatedGREvents {
        getAssociatedGREvents {
          eventId
          eventName
          status
          startDate
          endDate
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('GET_ASSOCIATED_EVENTS', () => {
    const result = validateOperation(`
      query GetAssociatedEvents {
        getAssociatedEvents {
          type
          eventId
          eventName
          status
          url
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('GET_NODE_SUBMISSIONS', () => {
    const result = validateOperation(`
      query GetNodeSubmissions($nodeId: ID!, $teamId: ID!) {
        getNodeSubmissions(nodeId: $nodeId, teamId: $teamId) {
          submissionId
          teamId
          nodeId
          status
          proofUrl
          submittedBy
          submittedAt
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('GET_NODE_SUBMISSION_SUMMARIES', () => {
    const result = validateOperation(`
      query GetNodeSubmissionSummaries($eventId: ID!) {
        getNodeSubmissionSummaries(eventId: $eventId) {
          nodeId
          teamId
          teamName
          pendingCount
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('VERIFY_DISCORD_GUILD', () => {
    const result = validateOperation(`
      query VerifyDiscordGuild($guildId: String!) {
        verifyDiscordGuild(guildId: $guildId) {
          success
          guildName
          error
        }
      }
    `);
    expect(result.valid).toBe(true);
  });
});

// ============================================================
// SITE STATS QUERIES
// ============================================================

describe('SiteStats Queries', () => {
  test('GET_VISIT_COUNT', () => {
    const result = validateOperation(`
      query GetVisitCount {
        getVisitCount
      }
    `);
    expect(result.valid).toBe(true);
  });
});

// ============================================================
// USER MUTATIONS
// ============================================================

describe('User Mutations', () => {
  test('CREATE_USER', () => {
    const result = validateOperation(`
      mutation CreateUser($username: String!, $displayName: String!, $password: String!, $rsn: String, $permissions: String!) {
        createUser(username: $username, displayName: $displayName, password: $password, rsn: $rsn, permissions: $permissions) {
          id
          displayName
          username
          token
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('LOGIN_USER', () => {
    const result = validateOperation(`
      mutation LoginUser($username: String!, $password: String!) {
        loginUser(username: $username, password: $password) {
          user {
            id
            displayName
            username
          }
          token
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('UPDATE_USER', () => {
    const result = validateOperation(`
      mutation UpdateUser($id: ID!, $input: UserUpdateInput!) {
        updateUser(id: $id, input: $input) {
          id
          displayName
          rsn
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('DELETE_USER', () => {
    const result = validateOperation(`
      mutation DeleteUser($id: ID!) {
        deleteUser(id: $id) {
          success
          message
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('LINK_DISCORD_ACCOUNT', () => {
    const result = validateOperation(`
      mutation LinkDiscordAccount($userId: ID!, $discordUserId: String!) {
        linkDiscordAccount(userId: $userId, discordUserId: $discordUserId) {
          token
          user {
            id
            discordUserId
          }
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('UNLINK_DISCORD_ACCOUNT', () => {
    const result = validateOperation(`
      mutation UnlinkDiscordAccount($userId: ID!) {
        unlinkDiscordAccount(userId: $userId) {
          id
          discordUserId
        }
      }
    `);
    expect(result.valid).toBe(true);
  });
});

// ============================================================
// BINGO BOARD MUTATIONS
// ============================================================

describe('BingoBoard Mutations', () => {
  test('CREATE_BINGO_BOARD', () => {
    const result = validateOperation(`
      mutation CreateBingoBoard($input: CreateBingoBoardInput!) {
        createBingoBoard(input: $input) {
          id
          name
          type
          category
          isPublic
          theme
          layout
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('UPDATE_BINGO_BOARD', () => {
    const result = validateOperation(`
      mutation UpdateBingoBoard($id: ID!, $input: UpdateBingoBoardInput!) {
        updateBingoBoard(id: $id, input: $input) {
          id
          name
          description
          isPublic
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('DELETE_BINGO_BOARD', () => {
    const result = validateOperation(`
      mutation DeleteBingoBoard($id: ID!) {
        deleteBingoBoard(id: $id) {
          success
          message
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('DUPLICATE_BINGO_BOARD', () => {
    const result = validateOperation(`
      mutation DuplicateBingoBoard($boardId: ID!) {
        duplicateBingoBoard(boardId: $boardId) {
          id
          name
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('SHUFFLE_BINGO_BOARD_LAYOUT', () => {
    const result = validateOperation(`
      mutation ShuffleBingoBoardLayout($boardId: ID!) {
        shuffleBingoBoardLayout(boardId: $boardId) {
          id
          layout
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('REPLACE_LAYOUT', () => {
    const result = validateOperation(`
      mutation ReplaceLayout($boardId: ID!, $newType: String!) {
        replaceLayout(boardId: $boardId, newType: $newType) {
          id
          type
          layout
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('UPDATE_BOARD_EDITORS', () => {
    const result = validateOperation(`
      mutation UpdateBoardEditors($boardId: ID!, $editorIds: [ID!]!) {
        updateBoardEditors(boardId: $boardId, editorIds: $editorIds) {
          id
          editors {
            id
            displayName
          }
        }
      }
    `);
    expect(result.valid).toBe(true);
  });
});

// ============================================================
// BINGO TILE MUTATIONS
// ============================================================

describe('BingoTile Mutations', () => {
  test('EDIT_BINGO_TILE', () => {
    const result = validateOperation(`
      mutation EditBingoTile($id: ID!, $input: UpdateBingoTileInput!) {
        editBingoTile(id: $id, input: $input) {
          id
          name
          value
          icon
          isComplete
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('REPAIR_BINGO_TILE_ICON', () => {
    const result = validateOperation(`
      mutation RepairBingoTileIcon($id: ID!) {
        repairBingoTileIcon(id: $id) {
          id
          icon
        }
      }
    `);
    expect(result.valid).toBe(true);
  });
});

// ============================================================
// ADMIN MONITORING
// ============================================================

describe('Admin Monitoring', () => {
  test('MONITOR_OVERVIEW', () => {
    const result = validateOperation(`
      query MonitorOverview($days: Int) {
        monitorOverview(days: $days) {
          totals { totalUsers activeToday active7d active30d visitsToday openIssues }
          days {
            day signups boards grEvents cfEvents bsEvents draftRooms groupDashboards
            whodunnitCases activeUsers visits clientErrors serverErrors slowRequests
          }
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('MONITOR_ISSUES', () => {
    const result = validateOperation(`
      query MonitorIssues($source: String, $status: String, $limit: Int) {
        monitorIssues(source: $source, status: $status, limit: $limit) {
          id source name message stack operation lastUrl lastUserAgent lastUserId lastUserName
          count firstSeenAt lastSeenAt resolvedAt lastDurationMs maxDurationMs trend
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('RESOLVE_MONITOR_ISSUE', () => {
    const result = validateOperation(`
      mutation ResolveMonitorIssue($id: ID!, $resolved: Boolean!) {
        resolveMonitorIssue(id: $id, resolved: $resolved) { id resolvedAt }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('SUPPORT_PROGRESS', () => {
    const result = validateOperation(`
      query SupportProgress {
        supportProgress { month raised goal currency percent }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('RECENT_TIPS', () => {
    const result = validateOperation(`
      query RecentTips {
        recentTips { id name amount currency isSubscription receivedAt }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('MONITOR_KOFI_TIPS + SET_KOFI_TIP_HIDDEN', () => {
    expect(
      validateOperation(`
        query MonitorKofiTips($limit: Int) {
          monitorKofiTips(limit: $limit) {
            id publicName amount currency type isSubscription hidden receivedAt
          }
        }
      `).valid
    ).toBe(true);
    expect(
      validateOperation(`
        mutation SetKofiTipHidden($id: ID!, $hidden: Boolean!) {
          setKofiTipHidden(id: $id, hidden: $hidden) { id hidden }
        }
      `).valid
    ).toBe(true);
  });

  test('ADD_MANUAL_TIP + DELETE_MANUAL_TIP', () => {
    expect(
      validateOperation(`
        mutation AddManualTip($input: ManualTipInput!) {
          addManualTip(input: $input) { id publicName amount currency channel manual receivedAt }
        }
      `).valid
    ).toBe(true);
    expect(
      validateOperation(`
        mutation DeleteManualTip($id: ID!) { deleteManualTip(id: $id) }
      `).valid
    ).toBe(true);
  });

  test('MONITOR_SUPPORT_FUNNEL', () => {
    const result = validateOperation(`
      query MonitorSupportFunnel($days: Int) {
        monitorSupportFunnel(days: $days) {
          totals { visits linkClicks views payClicks }
          days { day visits linkClicks views payClicks }
          placements { placement linkClicks views payClicks }
          payMethods { method clicks }
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('DELETE_MONITOR_ISSUE', () => {
    const result = validateOperation(`
      mutation DeleteMonitorIssue($id: ID!) {
        deleteMonitorIssue(id: $id)
      }
    `);
    expect(result.valid).toBe(true);
  });
});

// ============================================================
// EDITOR INVITATION MUTATIONS
// ============================================================

describe('EditorInvitation Mutations', () => {
  test('SEND_EDITOR_INVITATION', () => {
    const result = validateOperation(`
      mutation SendEditorInvitation($boardId: ID!, $invitedUserId: ID!) {
        sendEditorInvitation(boardId: $boardId, invitedUserId: $invitedUserId) {
          id
          boardId
          invitedUser {
            id
            displayName
          }
          status
        }
      }
    `);
    if (!result.valid) {
      console.log(
        'SEND_EDITOR_INVITATION errors:',
        result.errors.map((e) => e.message)
      );
    }
    expect(result.valid).toBe(true);
  });

  test('SEND_EDITOR_INVITATIONS', () => {
    const result = validateOperation(`
      mutation SendEditorInvitations($boardId: ID!, $invitedUserIds: [ID!]!) {
        sendEditorInvitations(boardId: $boardId, invitedUserIds: $invitedUserIds) {
          success
          message
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('RESPOND_TO_INVITATION', () => {
    const result = validateOperation(`
      mutation RespondToInvitation($invitationId: ID!, $response: String!) {
        respondToInvitation(invitationId: $invitationId, response: $response) {
          id
          status
        }
      }
    `);
    expect(result.valid).toBe(true);
  });
});

// ============================================================
// TREASURE HUNT MUTATIONS
// ============================================================

describe('GielinorRush Mutations', () => {
  test('CREATE_GR_EVENT', () => {
    const result = validateOperation(`
      mutation CreateGREvent($input: CreateGREventInput!) {
        createGREvent(input: $input) {
          eventId
          eventName
          status
          eventConfig
          derivedValues
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('UPDATE_GR_EVENT', () => {
    const result = validateOperation(`
      mutation UpdateGREvent($eventId: ID!, $input: UpdateGREventInput!) {
        updateGREvent(eventId: $eventId, input: $input) {
          eventId
          eventName
          status
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('DELETE_GR_EVENT', () => {
    const result = validateOperation(`
      mutation DeleteGREvent($eventId: ID!) {
        deleteGREvent(eventId: $eventId) {
          success
          message
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('GENERATE_GR_MAP', () => {
    const result = validateOperation(`
      mutation GenerateGRMap($eventId: ID!) {
        generateGRMap(eventId: $eventId) {
          eventId
          mapStructure
          nodes {
            nodeId
            nodeType
            title
          }
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('CREATE_GR_TEAM', () => {
    const result = validateOperation(`
      mutation CreateGRTeam($eventId: ID!, $input: CreateGRTeamInput!) {
        createGRTeam(eventId: $eventId, input: $input) {
          teamId
          teamName
          members {
            discordUserId
            discordUsername
            discordAvatar
            username
          }
          currentPot
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('UPDATE_GR_TEAM', () => {
    const result = validateOperation(`
      mutation UpdateGRTeam($eventId: ID!, $teamId: ID!, $input: JSON!) {
        updateGRTeam(eventId: $eventId, teamId: $teamId, input: $input) {
          teamId
          teamName
          currentPot
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('DELETE_GR_TEAM', () => {
    const result = validateOperation(`
      mutation DeleteGRTeam($eventId: ID!, $teamId: ID!) {
        deleteGRTeam(eventId: $eventId, teamId: $teamId) {
          success
          message
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('ADD_EVENT_ADMIN', () => {
    const result = validateOperation(`
      mutation AddEventAdmin($eventId: ID!, $userId: ID!) {
        addEventAdmin(eventId: $eventId, userId: $userId) {
          eventId
          adminIds
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('REMOVE_EVENT_ADMIN', () => {
    const result = validateOperation(`
      mutation RemoveEventAdmin($eventId: ID!, $userId: ID!) {
        removeEventAdmin(eventId: $eventId, userId: $userId) {
          eventId
          adminIds
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('UPDATE_EVENT_ADMINS', () => {
    const result = validateOperation(`
      mutation UpdateEventAdmins($eventId: ID!, $adminIds: [ID!]!) {
        updateEventAdmins(eventId: $eventId, adminIds: $adminIds) {
          eventId
          adminIds
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('LAUNCH_EVENT', () => {
    const result = validateOperation(`
      mutation LaunchEvent($eventId: ID!) {
        launchEvent(eventId: $eventId) {
          eventId
          status
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('COMPLETE_EVENT', () => {
    const result = validateOperation(`
      mutation CompleteEvent($eventId: ID!) {
        completeEvent(eventId: $eventId) {
          eventId
          status
          eventName
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('CONFIRM_DISCORD_SETUP', () => {
    const result = validateOperation(`
      mutation ConfirmDiscordSetup($eventId: ID!, $guildId: String!) {
        confirmDiscordSetup(eventId: $eventId, guildId: $guildId) {
          success
          guildId
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('ADD_EVENT_REF', () => {
    const result = validateOperation(`
      mutation AddEventRef($eventId: ID!, $userId: ID!) {
        addEventRef(eventId: $eventId, userId: $userId) {
          eventId
          adminIds
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('REMOVE_EVENT_REF', () => {
    const result = validateOperation(`
      mutation RemoveEventRef($eventId: ID!, $userId: ID!) {
        removeEventRef(eventId: $eventId, userId: $userId) {
          eventId
          adminIds
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('ADMIN_COMPLETE_NODE', () => {
    const result = validateOperation(`
      mutation AdminCompleteNode($eventId: ID!, $teamId: ID!, $nodeId: ID!, $congratsMessage: String) {
        adminCompleteNode(eventId: $eventId, teamId: $teamId, nodeId: $nodeId, congratsMessage: $congratsMessage) {
          teamId
          completedNodes
          availableNodes
          currentPot
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('ADMIN_UNCOMPLETE_NODE', () => {
    const result = validateOperation(`
      mutation AdminUncompleteNode($eventId: ID!, $teamId: ID!, $nodeId: ID!) {
        adminUncompleteNode(eventId: $eventId, teamId: $teamId, nodeId: $nodeId) {
          teamId
          completedNodes
          currentPot
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('SUBMIT_NODE_COMPLETION', () => {
    const result = validateOperation(`
      mutation SubmitNodeCompletion($eventId: ID!, $teamId: ID!, $nodeId: ID!, $proofUrl: String!, $submittedBy: String!, $submittedByUsername: String, $channelId: String) {
        submitNodeCompletion(eventId: $eventId, teamId: $teamId, nodeId: $nodeId, proofUrl: $proofUrl, submittedBy: $submittedBy, submittedByUsername: $submittedByUsername, channelId: $channelId) {
          submissionId
          status
          submittedAt
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('REVIEW_SUBMISSION', () => {
    const result = validateOperation(`
      mutation ReviewSubmission($submissionId: ID!, $approved: Boolean!, $reviewerId: String!, $denialReason: String) {
        reviewSubmission(submissionId: $submissionId, approved: $approved, reviewerId: $reviewerId, denialReason: $denialReason) {
          submissionId
          status
          reviewedBy
          reviewedAt
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('PURCHASE_INN_REWARD', () => {
    const result = validateOperation(`
      mutation PurchaseInnReward(
        $eventId: ID!
        $teamId: ID!
        $rewardId: ID!
        $keySelection: [KeySelectionInput!]
      ) {
        purchaseInnReward(
          eventId: $eventId
          teamId: $teamId
          rewardId: $rewardId
          keySelection: $keySelection
        ) {
          teamId
          currentPot
          keysHeld
          innTransactions
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('APPLY_BUFF_TO_NODE', () => {
    const result = validateOperation(`
      mutation ApplyBuffToNode($eventId: ID!, $teamId: ID!, $nodeId: ID!, $buffId: ID!) {
        applyBuffToNode(eventId: $eventId, teamId: $teamId, nodeId: $nodeId, buffId: $buffId) {
          teamId
          activeBuffs
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('ADMIN_GIVE_BUFF', () => {
    const result = validateOperation(`
      mutation AdminGiveBuff($eventId: ID!, $teamId: ID!, $buffType: String!) {
        adminGiveBuff(eventId: $eventId, teamId: $teamId, buffType: $buffType) {
          teamId
          activeBuffs
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('ADMIN_REMOVE_BUFF', () => {
    const result = validateOperation(`
      mutation AdminRemoveBuff($eventId: ID!, $teamId: ID!, $buffId: ID!) {
        adminRemoveBuff(eventId: $eventId, teamId: $teamId, buffId: $buffId) {
          teamId
          activeBuffs
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('ADMIN_REMOVE_BUFF_FROM_NODE', () => {
    const result = validateOperation(`
      mutation AdminRemoveBuffFromNode($eventId: ID!, $teamId: ID!, $nodeId: ID!) {
        adminRemoveBuffFromNode(eventId: $eventId, teamId: $teamId, nodeId: $nodeId) {
          teamId
          nodeBuffs
        }
      }
    `);
    expect(result.valid).toBe(true);
  });
});

test('VISIT_INN', () => {
  const result = validateOperation(`
      mutation VisitInn($eventId: ID!, $teamId: ID!, $nodeId: ID!) {
        visitInn(eventId: $eventId, teamId: $teamId, nodeId: $nodeId) {
          teamId
          completedNodes
          availableNodes
          currentPot
          keysHeld
          activeBuffs
          innTransactions
        }
      }
    `);
  expect(result.valid).toBe(true);
});

// ============================================================
// SITE STATS MUTATIONS
// ============================================================

describe('SiteStats Mutations', () => {
  test('INCREMENT_VISIT', () => {
    const result = validateOperation(`
      mutation IncrementVisit {
        incrementVisit
      }
    `);
    expect(result.valid).toBe(true);
  });
});

// ============================================================
// SUBSCRIPTIONS
// ============================================================

describe('Subscriptions', () => {
  test('SUBMISSION_ADDED', () => {
    const result = validateOperation(`
      subscription SubmissionAdded($eventId: ID!) {
        submissionAdded(eventId: $eventId) {
          submissionId
          teamId
          nodeId
          status
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('SUBMISSION_REVIEWED', () => {
    const result = validateOperation(`
      subscription SubmissionReviewed($eventId: ID!) {
        submissionReviewed(eventId: $eventId) {
          submissionId
          status
          reviewedBy
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('NODE_COMPLETED', () => {
    const result = validateOperation(`
      subscription NodeCompleted($eventId: ID!) {
        nodeCompleted(eventId: $eventId) {
          eventId
          teamId
          nodeId
          teamName
          nodeName
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('GR_ACTIVITY', () => {
    const result = validateOperation(`
      subscription GrActivity($eventId: ID!) {
        grActivity(eventId: $eventId) {
          id
          eventId
          teamId
          type
          data
          timestamp
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('TEAM_UPDATED', () => {
    const result = validateOperation(`
      subscription TeamUpdated($eventId: ID!) {
        teamUpdated(eventId: $eventId) {
          teamId
          teamName
          currentPot
          completedNodes
          availableNodes
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('NODE_PROGRESS_UPDATED', () => {
    const result = validateOperation(`
      subscription NodeProgressUpdated($eventId: ID!) {
        nodeProgressUpdated(eventId: $eventId) {
          eventId
          teamId
          nodeId
          value
        }
      }
    `);
    expect(result.valid).toBe(true);
  });
});

describe('Battleship Mutations', () => {
  test('CREATE_BS_EVENT', () => {
    const result = validateOperation(`
      mutation CreateBSEvent($input: CreateBSEventInput!) {
        createBSEvent(input: $input) {
          eventId
          eventName
          status
          contentSelections
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('UPDATE_BS_CONTENT_SELECTIONS', () => {
    const result = validateOperation(`
      mutation UpdateBSContentSelections($eventId: ID!, $contentSelections: JSON!) {
        updateBSContentSelections(eventId: $eventId, contentSelections: $contentSelections) {
          eventId
          contentSelections
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('START_BS_PLACEMENT_PHASE', () => {
    const result = validateOperation(`
      mutation StartBSPlacementPhase($eventId: ID!) {
        startBSPlacementPhase(eventId: $eventId) {
          eventId
          status
          placementStartsAt
          placementEndsAt
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('DELETE_BS_EVENT', () => {
    const result = validateOperation(`
      mutation DeleteBSEvent($eventId: ID!) {
        deleteBSEvent(eventId: $eventId) {
          success
          message
        }
      }
    `);
    expect(result.valid).toBe(true);
  });
});

describe('Battleship Queries', () => {
  test('GET_BS_EVENT with templateBoard and contentSelections', () => {
    const result = validateOperation(`
      query GetBSEvent($eventId: ID!) {
        getBSEvent(eventId: $eventId) {
          eventId
          contentSelections
          templateBoard {
            boardId
            teamId
            tiles {
              tileId
              row
              col
              shipType
              cellIndex
              taskId
            }
          }
          teams {
            teamId
            board {
              boardId
              teamId
            }
          }
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('GET_BS_REF_ACTIVE_SHOTS', () => {
    const result = validateOperation(`
      query GetBSRefActiveShots($eventId: ID!) {
        getBSRefActiveShots(eventId: $eventId) {
          team {
            teamId
            teamName
            color
            board { boardId }
          }
          activeTile {
            tileId
            row
            col
            shipType
            progress
            shotAt
            task {
              taskId
              label
              metricLabel
              metricType
              metricTarget
              validDrops
            }
          }
        }
      }
    `);
    expect(result.valid).toBe(true);
  });
});

// ============================================================
// SPOOPY (Halloween trick-or-treat)
// ============================================================

describe('Spoopy Queries', () => {
  test('SPOOPY_EVENT', () => {
    const result = validateOperation(`
      query SpoopyEvent($eventId: ID!) {
        spoopyEvent(eventId: $eventId) {
          eventId
          eventName
          status
          curfewStart
          curfewEnd
          adminIds
          staffChannelId
          board
          contentById
          hauntedHouse
          startingTileIds
          teams { teamId teamName members }
          admins { id displayName username }
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('SPOOPY_EVENTS', () => {
    const result = validateOperation(`
      query SpoopyEvents {
        spoopyEvents {
          eventId
          eventName
          status
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('SPOOPY_TEAM', () => {
    const result = validateOperation(`
      query SpoopyTeam($teamId: ID!) {
        spoopyTeam(teamId: $teamId) {
          teamId
          eventId
          teamName
          color
          members
          discordChannelId
          teamToken
          gpEarned
          cashedOut
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('SPOOPY_TEAM_BOARD', () => {
    const result = validateOperation(`
      query SpoopyTeamBoard($teamId: ID!) {
        spoopyTeamBoard(teamId: $teamId) {
          eventId
          teamId
          roster
          gpEarned
          cashedOut
          tiles
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('SPOOPY_TEAM_BOARD_BY_TOKEN', () => {
    const result = validateOperation(`
      query SpoopyTeamBoardByToken($token: String!) {
        spoopyTeamBoardByToken(token: $token) {
          teamId
          gpEarned
          tiles
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('GET_ACTIVE_SPOOPY_EVENT', () => {
    const result = validateOperation(`
      query GetActiveSpoopyEvent {
        getActiveSpoopyEvent {
          eventId
          eventName
          status
          curfewStart
          curfewEnd
          board
          contentById
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('MY_SPOOPY_SITUATION', () => {
    const result = validateOperation(`
      query MySpoopySituation($eventId: ID) {
        mySpoopySituation(eventId: $eventId) {
          event {
            eventId
            eventName
            status
            curfewEnd
            board
            contentById
            hauntedHouse
          }
          myTeam {
            teamId
            teamName
            members
            gpEarned
            cashedOut
          }
          teamBoard {
            teamId
            gpEarned
            cashedOut
            tiles
          }
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('SPOOPY_SUBMISSIONS', () => {
    const result = validateOperation(`
      query SpoopySubmissions($eventId: ID!, $status: String, $completed: Boolean) {
        spoopySubmissions(eventId: $eventId, status: $status, completed: $completed) {
          submissionId
          teamId
          tileId
          status
          screenshotUrl
          discordUserId
        }
      }
    `);
    expect(result.valid).toBe(true);
  });
});

describe('Spoopy Mutations', () => {
  test('CREATE_SPOOPY_EVENT', () => {
    const result = validateOperation(`
      mutation CreateSpoopyEvent($input: CreateSpoopyEventInput!) {
        createSpoopyEvent(input: $input) {
          eventId
          eventName
          status
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('UPDATE_SPOOPY_EVENT_STATUS', () => {
    const result = validateOperation(`
      mutation UpdateSpoopyEventStatus($eventId: ID!, $status: SpoopyEventStatus!) {
        updateSpoopyEventStatus(eventId: $eventId, status: $status) {
          eventId
          status
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('SET_SPOOPY_EVENT_PASSWORD', () => {
    const result = validateOperation(`
      mutation SetSpoopyEventPassword($eventId: ID!, $password: String) {
        setSpoopyEventPassword(eventId: $eventId, password: $password) {
          eventId
          eventPassword
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('UPDATE_SPOOPY_EVENT_BOARD', () => {
    const result = validateOperation(`
      mutation UpdateSpoopyEventBoard(
        $eventId: ID!
        $board: JSON
        $contentById: JSON
        $hauntedHouse: JSON
        $startingTileIds: [String!]
      ) {
        updateSpoopyEventBoard(
          eventId: $eventId
          board: $board
          contentById: $contentById
          hauntedHouse: $hauntedHouse
          startingTileIds: $startingTileIds
        ) {
          eventId
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('CREATE_SPOOPY_TEAM', () => {
    const result = validateOperation(`
      mutation CreateSpoopyTeam($eventId: ID!, $input: CreateSpoopyTeamInput!) {
        createSpoopyTeam(eventId: $eventId, input: $input) {
          teamId
          teamName
          discordChannelId
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('UPDATE_SPOOPY_TEAM_MEMBERS', () => {
    const result = validateOperation(`
      mutation UpdateSpoopyTeamMembers($teamId: ID!, $members: [String!]!) {
        updateSpoopyTeamMembers(teamId: $teamId, members: $members) {
          teamId
          members
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('COMPLETE_SPOOPY_TILE', () => {
    const result = validateOperation(`
      mutation CompleteSpoopyTile($teamId: ID!, $tileId: String!) {
        completeSpoopyTile(teamId: $teamId, tileId: $tileId) {
          teamId
          tiles
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('SET_SPOOPY_TILE_PROGRESS', () => {
    const result = validateOperation(`
      mutation SetSpoopyTileProgress($teamId: ID!, $tileId: String!, $progress: Int!) {
        setSpoopyTileProgress(teamId: $teamId, tileId: $tileId, progress: $progress) {
          teamId
          tiles
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('REVIEW_SPOOPY_SUBMISSION', () => {
    const result = validateOperation(`
      mutation ReviewSpoopySubmission($submissionId: ID!, $approved: Boolean!, $denialReason: String) {
        reviewSpoopySubmission(submissionId: $submissionId, approved: $approved, denialReason: $denialReason) {
          submissionId
          status
          reviewedBy
          reviewedAt
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('CREATE_SPOOPY_CHOICE (bot)', () => {
    const result = validateOperation(`
      mutation CreateSpoopyChoice($input: CreateSpoopyChoiceInput!) {
        createSpoopyChoice(input: $input) {
          teamId
          gpEarned
          tiles
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('CREATE_SPOOPY_SUBMISSION (with type)', () => {
    const result = validateOperation(`
      mutation CreateSpoopySubmission($input: CreateSpoopySubmissionInput!) {
        createSpoopySubmission(input: $input) {
          submissionId
          teamId
          tileId
          type
          status
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('ENTER_SPOOPY_HAUNTED_HOUSE (bot)', () => {
    const result = validateOperation(`
      mutation EnterSpoopyHauntedHouse($input: EnterSpoopyHauntedHouseInput!) {
        enterSpoopyHauntedHouse(input: $input) {
          warningDialog
          msRemaining
          candybagTileId
          currentGp
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('ADD_SPOOPY_ADMIN', () => {
    const result = validateOperation(`
      mutation AddSpoopyAdmin($eventId: ID!, $userId: ID!) {
        addSpoopyAdmin(eventId: $eventId, userId: $userId) {
          eventId
          adminIds
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('REFRESH_SPOOPY_EVENT_FROM_MOCK', () => {
    const result = validateOperation(`
      mutation RefreshSpoopyEventFromMock($eventId: ID!) {
        refreshSpoopyEventFromMock(eventId: $eventId) {
          eventId
          board
          contentById
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('SEED_SPOOPY_MOCK_EVENT', () => {
    const result = validateOperation(`
      mutation SeedSpoopyMockEvent {
        seedSpoopyMockEvent { eventId eventName status }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('DELETE_SPOOPY_EVENT', () => {
    const result = validateOperation(`
      mutation DeleteSpoopyEvent($eventId: ID!) {
        deleteSpoopyEvent(eventId: $eventId)
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('DELETE_SPOOPY_TEAM', () => {
    const result = validateOperation(`
      mutation DeleteSpoopyTeam($teamId: ID!) {
        deleteSpoopyTeam(teamId: $teamId)
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('REMOVE_SPOOPY_ADMIN', () => {
    const result = validateOperation(`
      mutation RemoveSpoopyAdmin($eventId: ID!, $userId: ID!) {
        removeSpoopyAdmin(eventId: $eventId, userId: $userId) {
          eventId
          adminIds
        }
      }
    `);
    expect(result.valid).toBe(true);
  });
});

describe('Spoopy Subscriptions', () => {
  test('SPOOPY_SUBMISSION_ADDED', () => {
    const result = validateOperation(`
      subscription SpoopySubmissionAdded($eventId: ID!) {
        spoopySubmissionAdded(eventId: $eventId) {
          submissionId
          tileId
          teamId
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('SPOOPY_SUBMISSION_REVIEWED', () => {
    const result = validateOperation(`
      subscription SpoopySubmissionReviewed($eventId: ID!) {
        spoopySubmissionReviewed(eventId: $eventId) {
          submissionId
          status
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('SPOOPY_TEAM_BOARD_UPDATED', () => {
    const result = validateOperation(`
      subscription SpoopyTeamBoardUpdated($teamId: ID!) {
        spoopyTeamBoardUpdated(teamId: $teamId) {
          teamId
          gpEarned
          tiles
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('SPOOPY_SPECTATOR_BOARD_UPDATED', () => {
    const result = validateOperation(`
      subscription SpoopySpectatorBoardUpdated($teamId: ID!) {
        spoopySpectatorBoardUpdated(teamId: $teamId) {
          teamId
          gpEarned
          tiles
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('SPOOPY_SPECTATOR_EVENT_UPDATED', () => {
    const result = validateOperation(`
      subscription SpoopySpectatorEventUpdated($eventId: ID!) {
        spoopySpectatorEventUpdated(eventId: $eventId) {
          eventId
          status
        }
      }
    `);
    expect(result.valid).toBe(true);
  });
});

console.log('✅ GraphQL Schema Validation Tests Loaded');

// ============================================================
// WHODUNNIT
// ============================================================

describe('Whodunnit Operations', () => {
  test('WHODUNNIT_ANSWER_KEY (admin-only full story)', () => {
    const result = validateOperation(`
      query WhodunnitAnswerKey {
        whodunnitAnswerKey { id title subtitle startNodeId nodes }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('WHODUNNIT_PRESENCE mutation', () => {
    const result = validateOperation(`
      mutation WhodunnitPresence($campaignId: ID!, $clueId: String, $typing: Boolean, $leaving: Boolean) {
        whodunnitPresence(campaignId: $campaignId, clueId: $clueId, typing: $typing, leaving: $leaving)
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('WHODUNNIT_PRESENCE_UPDATED subscription', () => {
    const result = validateOperation(`
      subscription WhodunnitPresenceUpdated($campaignId: ID!) {
        whodunnitPresenceUpdated(campaignId: $campaignId) {
          campaignId userId clueId typing leaving
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('admin ledger: team member guild membership', () => {
    const result = validateOperation(`
      query AllWhodunnitCampaigns($egGuildId: String!) {
        allWhodunnitCampaigns {
          members { userId isCreator inEternalGems: inGuild(guildId: $egGuildId) }
        }
      }
    `);
    expect(result.valid).toBe(true);
  });

  test('team members expose Discord avatar fields', () => {
    const result = validateOperation(`
      query WhodunnitCampaign($campaignId: ID!) {
        whodunnitCampaign(campaignId: $campaignId) {
          members { userId user { id rsn discordUserId discordAvatar } }
        }
      }
    `);
    expect(result.valid).toBe(true);
  });
});
