import { gql } from '@apollo/client';

// ============================================================
// FRAGMENTS (Reusable field selections)
// ============================================================

// const USER_BASIC_FIELDS = gql`
//   fragment UserBasicFields on User {
//     id
//     displayName
//     username
//     rsn
//   }
// `;

// const USER_ADMIN_FIELDS = gql`
//   fragment UserAdminFields on User {
//     id
//     admin
//     displayName
//     username
//     rsn
//     permissions
//   }
// `;

// const BOARD_CARD_FIELDS = gql`
//   fragment BoardCardFields on BingoBoard {
//     id
//     name
//     category
//     layout
//     theme
//     tiles {
//       id
//       isComplete
//     }
//     editors {
//       displayName
//       username
//     }
//   }
// `;

const BONUS_SETTINGS_FIELDS = gql`
  fragment BonusSettingsFields on BonusSettings {
    allowDiagonals
    horizontalBonus
    verticalBonus
    diagonalBonus
    blackoutBonus
  }
`;

// const TILE_FULL_FIELDS = gql`
//   fragment TileFullFields on BingoTile {
//     id
//     name
//     value
//     icon
//     isComplete
//     completedBy
//     dateCompleted
//     board
//   }
// `;

// const SUBMISSION_FIELDS = gql`
//   fragment SubmissionFields on GRSubmission {
//     submissionId
//     teamId
//     nodeId
//     submittedBy
//     submittedByUsername
//     channelId
//     proofUrl
//     status
//     reviewedBy
//     reviewedAt
//     submittedAt
//     team {
//       teamId
//       teamName
//     }
//   }
// `;

// const TEAM_SUMMARY_FIELDS = gql`
//   fragment TeamSummaryFields on GRTeam {
//     teamId
//     teamName
//     currentPot
//     completedNodes
//   }
// `;

// const TEAM_FULL_FIELDS = gql`
//   fragment TeamFullFields on GRTeam {
//     teamId
//     teamName
//     discordRoleId
//     members
//     currentPot
//     keysHeld
//     completedNodes
//     availableNodes
//     innTransactions
//     activeBuffs
//     buffHistory
//   }
// `;

// const NODE_FIELDS = gql`
//   fragment NodeFields on GRNode {
//     nodeId
//     nodeType
//     title
//     description
//     coordinates
//     mapLocation
//     locationGroupId
//     difficultyTier
//     prerequisites
//     unlocks
//     paths
//     objective
//     rewards
//     innTier
//     availableRewards
//   }
// `;

// ============================================================
// USERS
// ============================================================

export const GET_USERS = gql`
  query GetUsers {
    getUsers {
      id
      admin
      displayName
      username
      rsn
      discordUserId
      discordUsername
      discordAvatar
      createdAt
    }
  }
`;

export const GET_USERS_PAGED = gql`
  query GetUsersPaged($limit: Int, $offset: Int, $search: String, $filter: UserListFilter) {
    getUsersPaged(limit: $limit, offset: $offset, search: $search, filter: $filter) {
      users {
        id
        admin
        displayName
        username
        rsn
        discordUserId
        discordUsername
        discordAvatar
        createdAt
        lastLoginAt
        lastSeenAt
      }
      total
    }
  }
`;

export const GET_USERS_BY_DISCORD_IDS = gql`
  query GetUsersByDiscordIds($discordUserIds: [ID!]!) {
    getUsersByDiscordIds(discordUserIds: $discordUserIds) {
      id
      admin
      displayName
      username
      rsn
      discordUserId
      discordUsername
      discordAvatar
      createdAt
        lastLoginAt
        lastSeenAt
    }
  }
`;

export const GET_USER = gql`
  query GetUser($id: ID!) {
    getUser(id: $id) {
      id
      displayName
      username
      rsn
      admin
      discordUserId
      discordUsername
      discordAvatar
      editorBoards {
        id
        name
        isPublic
        layout
        theme
        editors {
          id
          displayName
          username
          rsn
        }
        tiles {
          id
          isComplete
        }
      }
    }
  }
`;

export const GET_USER_BY_DISCORD_ID = gql`
  query GetUserByDiscordId($discordUserId: String!) {
    getUserByDiscordId(discordUserId: $discordUserId) {
      id
      username
      displayName
      rsn
      discordUserId
      discordAvatar
      discordUsername
    }
  }
`;

export const SEARCH_USERS = gql`
  query SearchUsers($search: String!) {
    searchUsers(search: $search) {
      id
      admin
      displayName
      username
      rsn
    }
  }
`;

export const SEARCH_USERS_BY_IDS = gql`
  query SearchUsersByIds($ids: [ID!]!) {
    searchUsersByIds(ids: $ids) {
      id
      admin
      displayName
      username
      rsn
    }
  }
`;

export const SEARCH_USERS_BY_DISCORD = gql`
  query SearchUsersByDiscord($query: String!, $limit: Int) {
    searchUsersByDiscord(query: $query, limit: $limit) {
      id
      username
      displayName
      rsn
      discordUserId
      discordUsername
      discordAvatar
    }
  }
`;

// ============================================================
// BINGO BOARDS
// ============================================================

export const GET_BOARD = gql`
  ${BONUS_SETTINGS_FIELDS}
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
      createdAt
      team
      totalValue
      totalValueCompleted
      bonusSettings {
        ...BonusSettingsFields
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
        progress
        progressMax
      }
    }
  }
`;
export const GET_POPULAR_TILES = gql`
  query GetPopularTiles {
    getPopularTiles {
      name
      icon
      usageCount
    }
  }
`;

export const GET_PUBLIC_BOARDS = gql`
  query GetPublicBoards($limit: Int, $offset: Int, $category: String, $searchQuery: String) {
    getPublicBoards(
      limit: $limit
      offset: $offset
      category: $category
      searchQuery: $searchQuery
    ) {
      totalCount
      boards {
        id
        name
        category
        layout
        theme
        tiles {
          id
          isComplete
        }
        editors {
          displayName
          username
        }
      }
    }
  }
`;

export const GET_ALL_BOARDS = gql`
  query GetAllBoards($limit: Int, $offset: Int, $category: String, $searchQuery: String) {
    getAllBoards(limit: $limit, offset: $offset, category: $category, searchQuery: $searchQuery) {
      totalCount
      boards {
        id
        name
        category
        isPublic
        layout
        theme
        tiles {
          id
          isComplete
        }
        editors {
          displayName
          username
        }
      }
    }
  }
`;

export const GET_FEATURED_BOARDS = gql`
  query GetFeaturedBoards($limit: Int, $offset: Int) {
    getFeaturedBoards(limit: $limit, offset: $offset) {
      totalCount
      boards {
        id
        name
        category
        layout
        theme
        tiles {
          id
          isComplete
        }
        editors {
          displayName
          username
        }
      }
    }
  }
`;

// ============================================================
// BINGO TILES
// ============================================================

export const GET_TILE = gql`
  query GetBingoTile($id: ID!) {
    getBingoTile(id: $id) {
      id
      name
      value
      icon
      isComplete
      completedBy
      dateCompleted
      board
    }
  }
`;

// ============================================================
// EDITOR INVITATIONS
// ============================================================

export const GET_PENDING_INVITATIONS = gql`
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
`;

// ============================================================
// CALENDAR EVENTS
// ============================================================

export const GET_CALENDAR_EVENTS = gql`
  query GetCalendarEvents($offset: Int, $limit: Int, $publishStatus: CalendarEventPublishStatus) {
    calendarEvents(offset: $offset, limit: $limit, publishStatus: $publishStatus) {
      totalCount
      items {
        id
        title
        description
        threadUrl
        start
        end
        allDay
        eventType
        publishStatus
      }
    }
  }
`;

export const GET_PUBLIC_CALENDAR_EVENTS = gql`
  query GetPublicCalendarEvents {
    getPublicCalendarEvents {
      id
      title
      description
      threadUrl
      start
      end
      allDay
      eventType
    }
  }
`;

export const GET_SAVED_CALENDAR_EVENTS = gql`
  query GetSavedCalendarEvents($offset: Int, $limit: Int) {
    savedCalendarEvents(offset: $offset, limit: $limit) {
      totalCount
      items {
        id
        title
        description
        eventType
        allDay
        updatedAt
      }
    }
  }
`;

export const GET_CALENDAR_VERSION = gql`
  query GetCalendarVersion {
    calendarVersion {
      lastUpdated
      totalCount
    }
    savedCalendarVersion {
      lastUpdated
      totalCount
    }
  }
`;

// ============================================================
// GIELINOR RUSH: EVENTS
// ============================================================

// Public query — fires for all users. Omits heavy per-team admin-only blobs.
export const GET_GR_EVENT_PUBLIC = gql`
  query GetGREventPublic($eventId: ID!) {
    getGREvent(eventId: $eventId) {
      eventId
      eventName
      eventPassword
      status
      clanId
      startDate
      endDate
      createdAt
      updatedAt
      eventConfig
      derivedValues
      contentSelections
      mapStructure
      discordConfig
      lastMapGeneratedAt
      creatorId
      adminIds
      admins {
        id
        displayName
        username
      }
      refIds
      refs {
        id
        displayName
        username
      }
      teams {
        teamId
        teamName
        discordRoleId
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
      }
      nodes {
        nodeId
        nodeType
        title
        description
        coordinates
        mapLocation
        locationGroupId
        difficultyTier
        prerequisites
        unlocks
        paths
        objective
        rewards
        innTier
        availableRewards
      }
    }
  }
`;

// Admin/ref-only extras — fires only when isEventAdminOrRef is known.
// Fetches the heavy per-team blobs stripped from the public query above.
export const GET_GR_EVENT_ADMIN_TEAMS = gql`
  query GetGREventAdminTeams($eventId: ID!) {
    getGREvent(eventId: $eventId) {
      eventId
      teams {
        teamId
        innTransactions
        activeBuffs
        buffHistory
        nodeNotes
        nodeBuffs
        nodeProgress
        inProgressNodes
        nodeUnlockTimes
      }
    }
  }
`;

// Keep the old name as an alias so any other consumers don't break
export const GET_GR_EVENT = GET_GR_EVENT_PUBLIC;

// Lightweight event query for player team page — no teams block, no heavy config fields
export const GET_GR_EVENT_LEAN = gql`
  query GetGREventLean($eventId: ID!) {
    getGREvent(eventId: $eventId) {
      eventId
      eventName
      status
      clanId
      startDate
      endDate
      eventPassword
      mapStructure
      creatorId
      adminIds
      refIds
      nodes {
        nodeId
        nodeType
        title
        description
        coordinates
        mapLocation
        locationGroupId
        difficultyTier
        prerequisites
        unlocks
        paths
        objective
        rewards
        innTier
        availableRewards
      }
    }
  }
`;

export const GET_ALL_GR_EVENTS = gql`
  query GetAllGREvents($userId: ID) {
    getAllGREvents(userId: $userId) {
      eventId
      eventName
      status
      clanId
      startDate
      endDate
      creatorId
      createdAt
      updatedAt
      adminIds
      derivedValues
      eventConfig
      nodes {
        nodeId
        nodeType
      }
      teams {
        teamId
        teamName
        currentPot
        completedNodes
        updatedAt
      }
    }
  }
`;

export const GET_MY_GR_EVENTS = gql`
  query GetMyGREvents {
    getMyGREvents {
      eventId
      eventName
      status
      clanId
      startDate
      endDate
      createdAt
      updatedAt
      teams {
        teamId
        teamName
        currentPot
        completedNodes
      }
    }
  }
`;

export const GET_ASSOCIATED_EVENTS = gql`
  query GetAssociatedEvents {
    getAssociatedEvents {
      type
      eventId
      eventName
      status
      url
      role
      createdAt
    }
  }
`;

export const GET_ASSOCIATED_GR_EVENTS = gql`
  query GetAssociatedGREvents {
    getAssociatedGREvents {
      eventId
      eventName
      status
      startDate
      endDate
      creatorId
      adminIds
      refIds
      eventConfig
      nodes {
        nodeId
        nodeType
      }
      teams {
        teamId
        teamName
        currentPot
        completedNodes
        updatedAt
      }
    }
  }
`;

// ============================================================
// GIELINOR RUSH: TEAMS
// ============================================================

export const GET_GR_TEAM = gql`
  query GetGRTeam($eventId: ID!, $teamId: ID!) {
    getGRTeam(eventId: $eventId, teamId: $teamId) {
      teamId
      teamName
      members {
        discordUserId
        discordUsername
        discordAvatar
        username
        rsn
      }
      currentPot
      keysHeld
      completedNodes
      availableNodes
      innTransactions
      activeBuffs
      buffHistory
      nodeBuffs
      nodeProgress
      inProgressNodes
      nodeUnlockTimes
    }
  }
`;

export const GET_GR_LEADERBOARD = gql`
  query GetGREventLeaderboard($eventId: ID!) {
    getGREventLeaderboard(eventId: $eventId) {
      teamId
      teamName
      currentPot
      completedNodes
      keysHeld
    }
  }
`;

// ============================================================
// GIELINOR RUSH: SUBMISSIONS
// ============================================================

export const GET_PENDING_SUBMISSIONS = gql`
  query GetPendingSubmissions($eventId: ID!) {
    getPendingSubmissions(eventId: $eventId) {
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
`;

export const GET_ALL_SUBMISSIONS = gql`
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
`;

export const GET_NODE_SUBMISSION_SUMMARIES = gql`
  query GetNodeSubmissionSummaries($eventId: ID!) {
    getNodeSubmissionSummaries(eventId: $eventId) {
      nodeId
      teamId
      teamName
      pendingCount
      approvedCount
    }
  }
`;

export const GET_NODE_SUBMISSIONS = gql`
  query GetNodeSubmissions($nodeId: ID!, $teamId: ID!) {
    getNodeSubmissions(nodeId: $nodeId, teamId: $teamId) {
      submissionId
      teamId
      nodeId
      submittedBy
      submittedByUsername
      proofUrl
      status
      reviewedBy
      reviewedAt
      submittedAt
    }
  }
`;

// ============================================================
// GIELINOR RUSH: ACTIVITY FEED
// ============================================================

export const GET_GR_ACTIVITIES = gql`
  query GetGRActivities($eventId: ID!, $limit: Int, $offset: Int) {
    getGRActivities(eventId: $eventId, limit: $limit, offset: $offset) {
      id
      eventId
      teamId
      type
      data
      timestamp
    }
  }
`;

// ============================================================
// ANALYTICS
// ============================================================

export const GET_VISIT_COUNT = gql`
  query GetVisitCount {
    getVisitCount
  }
`;

export const GET_SITE_STATS = gql`
  query GetSiteStats {
    getSiteStats {
      totalBoards
      totalUsers
      totalTiles
      completedTiles
      boardsThisWeek
      usersThisWeek
      publicBoards
      totalVisits
      completionRate
      totalBlindDrafts
      totalGpWon
      teamsBalanced
      groupsTracked
      championsForged
      navalBattlesWaged
    }
  }
`;


// ============================================================
// GIELINOR RUSH: DISCORD
// ============================================================

export const CHECK_DISCORD_CHANNELS = gql`
  query CheckDiscordChannels($guildId: String!, $eventId: ID!) {
    checkDiscordChannels(guildId: $guildId, eventId: $eventId) {
      success
      error
      eventChannels {
        channelId
        channelName
        topic
      }
    }
  }
`;
