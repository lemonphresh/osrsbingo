const { gql } = require('graphql-tag');

const typeDefs = gql`
  scalar DateTime
  scalar JSON

  # ============================================================
  # USER & AUTHENTICATION
  # ============================================================

  type User {
    id: ID!
    username: String!
    displayName: String!
    rsn: String
    discordUserId: String
    discordUsername: String
    discordAvatar: String
    admin: Boolean
    permissions: [String]
    token: String
    teams: [String]
    createdAt: DateTime
    # Site admins only (null for everyone else)
    lastLoginAt: DateTime
    lastSeenAt: DateTime
    editorBoards: [BingoBoard!]!
  }

  type AuthPayload {
    user: User
    token: String
  }

  input UserUpdateInput {
    username: String
    displayName: String
    password: String
    rsn: String
    admin: Boolean
  }

  type DeleteUserResponse {
    success: Boolean!
    message: String!
  }

  enum UserListFilter {
    ALL
    DISCORD_LINKED
    NOT_LINKED
    ADMINS
  }

  type PagedUsers {
    users: [User!]!
    total: Int!
  }

  # ============================================================
  # BINGO BOARDS
  # ============================================================

  enum BingoBoardType {
    FIVE
    SEVEN
  }

  enum BingoBoardCategory {
    PvP
    PvM
    Skilling
    Social
    Featured
    Other
  }

  type BingoBoard {
    id: ID!
    name: String!
    description: String
    type: BingoBoardType!
    category: BingoBoardCategory!
    layout: [[ID]]!
    tiles: [BingoTile!]!
    isPublic: Boolean!
    theme: String
    userId: ID!
    editors: [User!]!
    team: ID
    totalValue: Int!
    totalValueCompleted: Int!
    bonusSettings: BonusSettings!
    createdAt: String
  }

  type BingoTile {
    id: ID!
    board: ID!
    name: String!
    value: Int!
    icon: String
    isComplete: Boolean!
    completedBy: String
    dateCompleted: String
    progress: Int
    progressMax: Int
  }

  type PopularTile {
    name: String!
    icon: String
    usageCount: Int!
  }

  type BonusSettings {
    allowDiagonals: Boolean
    horizontalBonus: Float
    verticalBonus: Float
    diagonalBonus: Float
    blackoutBonus: Int
  }

  type PaginatedBoards {
    boards: [BingoBoard!]!
    totalCount: Int!
  }

  input CreateBingoBoardInput {
    name: String!
    type: BingoBoardType!
    category: BingoBoardCategory
    description: String
    layout: [[Int!]!]
    isPublic: Boolean
    theme: String
    userId: ID!
    editors: [ID!]
    team: Int
    totalValue: Int!
    totalValueCompleted: Int!
    baseTileValue: Int
    bonusSettings: BonusSettingsInput!
  }

  input UpdateBingoBoardInput {
    name: String
    type: String
    category: BingoBoardCategory
    description: String
    layout: [[Int!]!]
    isPublic: Boolean
    theme: String
    bonusSettings: BonusSettingsInput
  }

  input UpdateBingoTileInput {
    name: String
    value: Int
    icon: String
    isComplete: Boolean
    completedBy: String
    dateCompleted: String
    progress: Int
    progressMax: Int
  }

  input BonusSettingsInput {
    allowDiagonals: Boolean!
    horizontalBonus: Float!
    verticalBonus: Float!
    diagonalBonus: Float!
    blackoutBonus: Int!
  }

  # ============================================================
  # EDITOR INVITATIONS
  # ============================================================

  type EditorInvitation {
    id: ID!
    boardId: ID!
    invitedUser: User!
    inviterUser: User!
    status: String!
    boardDetails: BingoBoard!
    createdAt: String!
    updatedAt: String!
  }

  type BatchInvitationResponse {
    success: Boolean!
    message: String
    failedUserIds: [ID!]
  }

  # ============================================================
  # CALENDAR EVENTS
  # ============================================================

  enum CalendarEventType {
    PVM
    MASS
    SKILLING
    MISC
    MIXED_CONTENT
    JAGEX
  }

  enum CalendarEventStatus {
    ACTIVE
    SAVED
  }

  enum CalendarEventPublishStatus {
    DRAFT
    OFFICIAL
  }

  type CalendarEvent {
    id: ID!
    title: String!
    description: String
    threadUrl: String
    start: DateTime!
    end: DateTime!
    allDay: Boolean!
    eventType: CalendarEventType!
    status: CalendarEventStatus!
    publishStatus: CalendarEventPublishStatus!
    createdAt: DateTime!
    updatedAt: DateTime!
  }

  type CalendarEventsPage {
    items: [CalendarEvent!]!
    totalCount: Int!
  }

  type CalendarVersion {
    lastUpdated: DateTime!
    totalCount: Int!
  }

  type CalendarAuthResult {
    ok: Boolean!
  }

  input CreateCalendarEventInput {
    title: String!
    description: String
    threadUrl: String
    start: DateTime!
    end: DateTime!
    allDay: Boolean = false
    eventType: CalendarEventType!
    publishStatus: CalendarEventPublishStatus = OFFICIAL
  }

  input UpdateCalendarEventInput {
    title: String
    description: String
    threadUrl: String
    start: DateTime
    end: DateTime
    allDay: Boolean
    eventType: CalendarEventType
  }

  # ============================================================
  # GIELINOR RUSH: EVENTS
  # ============================================================

  enum GREventStatus {
    DRAFT
    PUBLIC
    COMPLETED
    ARCHIVED
  }

  type NodeProgressUpdate {
    eventId: ID!
    teamId: ID!
    nodeId: ID!
    value: Int!
  }

  type AssociatedEvent {
    type: String!
    eventId: ID!
    eventName: String!
    status: String!
    url: String!
    role: String!
    createdAt: DateTime
  }

  type GREvent {
    eventId: ID!
    eventName: String!
    eventPassword: String
    status: GREventStatus!
    clanId: String
    startDate: DateTime
    endDate: DateTime
    createdAt: DateTime
    updatedAt: DateTime
    eventConfig: JSON
    derivedValues: JSON
    contentSelections: JSON
    mapStructure: JSON
    discordConfig: JSON
    teams: [GRTeam!]
    nodes: [GRNode!]
    creatorId: ID
    creator: User
    adminIds: [ID!]
    admins: [User!]
    refIds: [ID!]
    refs: [User!]
    lastMapGeneratedAt: DateTime
  }

  input CreateGREventInput {
    eventName: String!
    clanId: String
    eventPassword: String
    startDate: DateTime
    endDate: DateTime
    eventConfig: JSON!
    contentSelections: JSON
    discordConfig: JSON
  }

  input UpdateGREventInput {
    eventName: String
    status: GREventStatus
    startDate: DateTime
    endDate: DateTime
    eventConfig: JSON
    contentSelections: JSON
    mapStructure: JSON
    discordConfig: JSON
  }

  # ============================================================
  # GIELINOR RUSH: DISCORD
  # ============================================================

  type DiscordVerifyResponse {
    success: Boolean!
    guildName: String
    error: String
  }

  type DiscordConfirmResponse {
    success: Boolean!
    guildId: String
  }

  type DiscordChannelInfo {
    channelId: String!
    channelName: String!
    topic: String
  }

  type DiscordChannelCheckResult {
    success: Boolean!
    error: String
    eventChannels: [DiscordChannelInfo!]
  }

  # ============================================================
  # GIELINOR RUSH: TEAMS
  # ============================================================

  type GRTeamMember {
    discordUserId: String!
    discordUsername: String
    discordAvatar: String
    username: String
    rsn: String
  }

  type GRTeam {
    teamId: ID!
    eventId: ID!
    teamName: String!
    discordRoleId: String
    members: [GRTeamMember!]!
    currentPot: String
    completedNodes: [String!]
    availableNodes: [String!]
    keysHeld: JSON
    activeBuffs: JSON
    buffHistory: JSON
    innTransactions: JSON
    nodeNotes: JSON
    nodeBuffs: JSON
    nodeProgress: JSON
    inProgressNodes: [String]
    nodeUnlockTimes: JSON
    submissions: [GRSubmission!]
    event: GREvent
    updatedAt: String
  }

  input CreateGRTeamInput {
    teamName: String!
    discordRoleId: String
    members: [String!]
  }

  input KeySelectionInput {
    color: String!
    quantity: Int!
  }

  # ============================================================
  # GIELINOR RUSH: NODES
  # ============================================================

  enum GRNodeType {
    START
    STANDARD
    INN
    TREASURE
  }

  type GRNode {
    nodeId: ID!
    eventId: ID!
    nodeType: GRNodeType!
    title: String!
    description: String
    coordinates: JSON
    mapLocation: String
    locationGroupId: String
    prerequisites: [String!]
    unlocks: [String!]
    paths: [String!]
    objective: JSON
    rewards: JSON
    difficultyTier: Int
    innTier: Int
    availableRewards: JSON
  }

  # ============================================================
  # GIELINOR RUSH: SUBMISSIONS
  # ============================================================

  enum GRSubmissionStatus {
    PENDING_REVIEW
    APPROVED
    DENIED
  }

  type GRSubmission {
    submissionId: ID!
    eventId: ID!
    teamId: ID!
    nodeId: ID!
    submittedBy: String!
    submittedByUsername: String
    channelId: String
    proofUrl: String
    status: GRSubmissionStatus!
    reviewedBy: String
    reviewedAt: DateTime
    submittedAt: DateTime!
    team: GRTeam
  }

  type NodeSubmissionSummary {
    nodeId: ID!
    teamId: ID!
    teamName: String!
    pendingCount: Int!
    approvedCount: Int!
  }

  # ============================================================
  # GIELINOR RUSH: ACTIVITY FEED
  # ============================================================

  type GRActivity {
    id: ID!
    eventId: ID!
    teamId: ID!
    type: String!
    data: JSON
    timestamp: String!
  }

  # ============================================================
  # GIELINOR RUSH: SUBSCRIPTION PAYLOADS
  # ============================================================

  type NodeCompletionPayload {
    eventId: ID!
    teamId: ID!
    nodeId: ID!
    teamName: String!
    nodeName: String!
    rewards: JSON
  }

  # ============================================================
  # BLIND DRAFT ROOM
  # ============================================================

  enum DraftFormat {
    SNAKE
    LINEAR
    AUCTION
  }

  enum DraftStatus {
    LOBBY
    DRAFTING
    REVEALED
    COMPLETED
  }

  type DraftTeamSlot {
    index: Int!
    name: String!
    captainJoined: Boolean!
    captainUserId: ID
    budget: Int
  }

  type DraftPlayerCard {
    id: ID!
    alias: String!
    rsn: String
    womData: JSON
    tierBadge: String
    teamIndex: Int
    pickOrder: Int
  }

  type PlayerCompRecentEntry {
    id: String!
    title: String!
  }

  type PlayerCompPerformanceMetric {
    gained: Float!
    durationDays: Float!
    competitions: Int!
  }

  type PlayerCompPerformance {
    ehp: PlayerCompPerformanceMetric!
    ehb: PlayerCompPerformanceMetric!
  }

  type PlayerCompHistory {
    rsn: String!
    analysisStatus: String!
    count: Int!
    recent: [PlayerCompRecentEntry!]!
    performance: PlayerCompPerformance!
  }

  type DraftRoom {
    roomId: ID!
    roomName: String!
    status: DraftStatus!
    draftFormat: DraftFormat!
    numberOfTeams: Int!
    teams: [DraftTeamSlot!]!
    players: [DraftPlayerCard!]!
    pickTimeSeconds: Int!
    picksPerTurn: Int!
    currentPickIndex: Int!
    currentPickStartedAt: DateTime
    auctionState: JSON
    organizerUserId: ID!
    createdAt: DateTime!
  }

  type DraftRoomUpdate {
    type: String!
    room: DraftRoom!
  }

  # Returned only on joinDraftRoomAsCaptain — captainToken is NOT exposed elsewhere
  type CaptainJoinResult {
    room: DraftRoom!
    captainToken: String!
    teamIndex: Int!
  }

  input CreateDraftRoomInput {
    roomName: String!
    rsns: [String!]!
    numberOfTeams: Int!
    teamNames: [String!]!
    draftFormat: DraftFormat!
    pickTimeSeconds: Int
    picksPerTurn: Int
    tierFormula: JSON
    roomPin: String
  }

  # ============================================================
  # COMMON TYPES
  # ============================================================

  type MutationResponse {
    success: Boolean!
    message: String
  }

  type SyncTeamWomResult {
    updatedTiles: Int!
    lastWomSync: DateTime
  }

  type StartTeamWomSyncResult {
    tileCodes: [String!]!
  }

  type SyncTeamWomTileResult {
    tileCode: String!
    progress: Int
  }

  type FinalizeTeamWomSyncResult {
    lastWomSync: DateTime
  }

  type SiteStats {
    totalBoards: Int!
    totalUsers: Int!
    totalTiles: Int!
    completedTiles: Int!
    boardsThisWeek: Int!
    usersThisWeek: Int!
    publicBoards: Int!
    totalVisits: Int!
    completionRate: Int!
    totalBlindDrafts: Int!
    totalGpWon: Float!
    teamsBalanced: Int!
    groupsTracked: Int!
    championsForged: Int!
    navalBattlesWaged: Int!
  }

  # ============================================================
  # ADMIN MONITORING
  # ============================================================

  type MonitorDay {
    day: String!
    signups: Int!
    boards: Int!
    grEvents: Int!
    cfEvents: Int!
    bsEvents: Int!
    draftRooms: Int!
    groupDashboards: Int!
    whodunnitCases: Int!
    activeUsers: Int!
    visits: Int!
    clientErrors: Int!
    serverErrors: Int!
    slowRequests: Int!
  }

  type MonitorTotals {
    totalUsers: Int!
    activeToday: Int!
    active7d: Int!
    active30d: Int!
    visitsToday: Int!
    openIssues: Int!
  }

  type MonitorOverview {
    days: [MonitorDay!]!
    totals: MonitorTotals!
  }

  type SupportProgress {
    "Calendar month (UTC), e.g. 2026-12"
    month: String!
    raised: Float!
    goal: Float!
    currency: String!
    percent: Int!
  }

  type RecentTip {
    id: ID!
    name: String!
    amount: Float!
    currency: String!
    isSubscription: Boolean!
    receivedAt: String!
  }

  "Admin view of a Ko-fi payment (includes anonymous and hidden ones)."
  type KofiTipAdmin {
    id: ID!
    publicName: String
    amount: Float!
    currency: String!
    type: String!
    isSubscription: Boolean!
    hidden: Boolean!
    channel: String!
    manual: Boolean!
    receivedAt: String!
  }

  input ManualTipInput {
    amount: Float!
    "ISO 4217 code, defaults to USD"
    currency: String
    "YYYY-MM-DD, defaults to today"
    date: String
    "Shown publicly in the recent-tips strip; leave empty to keep anonymous"
    publicName: String
    "'kofi' or 'cashapp', defaults to kofi"
    channel: String
  }

  type SupportFunnelDay {
    day: String!
    visits: Int!
    linkClicks: Int!
    views: Int!
    payClicks: Int!
  }

  type SupportFunnelTotals {
    visits: Int!
    linkClicks: Int!
    views: Int!
    payClicks: Int!
  }

  type SupportPlacement {
    placement: String!
    linkClicks: Int!
    views: Int!
    payClicks: Int!
  }

  type SupportPayMethod {
    method: String!
    clicks: Int!
  }

  type SupportFunnel {
    days: [SupportFunnelDay!]!
    totals: SupportFunnelTotals!
    placements: [SupportPlacement!]!
    payMethods: [SupportPayMethod!]!
  }

  type MonitorIssue {
    id: ID!
    source: String!
    name: String
    message: String
    stack: String
    operation: String
    lastUrl: String
    lastUserAgent: String
    lastUserId: Int
    lastUserName: String
    count: Int!
    firstSeenAt: String!
    lastSeenAt: String!
    resolvedAt: String
    lastDurationMs: Int
    maxDurationMs: Int
    "Daily occurrence counts for the last 14 days, oldest first."
    trend: [Int!]!
  }

  # ============================================================
  # RAINBOW BINGO
  # ============================================================

  enum RainbowEventStatus {
    SETUP
    ACTIVE
    COMPLETE
  }
  enum RainbowTileStatus {
    LOCKED
    UNLOCKED
    SUBMITTED
    COMPLETE
  }
  enum RainbowSubmissionType {
    PRE
    FINAL
  }
  enum RainbowSubmissionStatus {
    PENDING
    APPROVED
    DENIED
  }

  type RainbowTileDef {
    tileCode: String!
    color: String!
    colorIndex: Int!
    bossOrSkill: String!
    metricType: String!
    metricTarget: Float
    metricUnit: String
    metricLabel: String!
    hoursEstimate: Float
    theme: String
    funName: String
    validDrops: [String]
    notes: String
  }

  type RainbowEvent {
    eventId: ID!
    eventName: String!
    status: RainbowEventStatus!
    startDate: DateTime
    endDate: DateTime
    adminIds: [String!]!
    staffChannelId: String
    guildId: String
    womCompetitionId: String
    tileGraph: JSON!
    teams: [RainbowTeam!]!
    admins: [User!]!
    createdAt: DateTime
    updatedAt: DateTime
  }

  type RainbowTeam {
    teamId: ID!
    eventId: ID!
    teamName: String!
    discordChannelId: String!
    discordRoleId: String
    captainDiscordId: String
    notes: String
    teamToken: String
    tiles: [RainbowTeamTile!]!
    createdAt: DateTime
    lastWomSync: DateTime
  }

  type RainbowTeamTile {
    teamTileId: ID!
    teamId: ID!
    eventId: ID!
    tileCode: String!
    status: RainbowTileStatus!
    progress: Int!
    womBaseline: Float
    unlockedAt: DateTime
    completedAt: DateTime
    tileDef: RainbowTileDef!
    hasSubmissions: Boolean!
  }

  type RainbowSubmission {
    submissionId: ID!
    teamId: ID!
    eventId: ID!
    tileCode: String!
    type: RainbowSubmissionType!
    screenshotUrl: String
    discordMessageId: String
    channelId: String!
    status: RainbowSubmissionStatus!
    discordUsername: String
    discordUserId: String
    reviewedBy: String
    reviewedAt: DateTime
    denialReason: String
    submittedAt: DateTime
    team: RainbowTeam
  }

  input CreateRainbowEventInput {
    eventName: String!
    startDate: DateTime
    endDate: DateTime
    staffChannelId: String
  }

  input CreateRainbowTeamInput {
    teamName: String!
    discordChannelId: String!
    discordRoleId: String
  }

  input CreateRainbowSubmissionInput {
    tileCode: String!
    type: RainbowSubmissionType!
    screenshotUrl: String
    discordMessageId: String
    channelId: String!
    submittedAt: DateTime
    discordUsername: String
    discordUserId: String
  }

  # ============================================================
  # SPOOPY (halloween trick-or-treat)
  # ============================================================

  enum SpoopyEventStatus {
    SETUP
    ACTIVE
    COMPLETE
  }
  # Tile statuses are exchanged as strings ('locked'|'unlocked'|'submitted'|'complete')
  # to match the state machine's lowercase constants exactly.

  type SpoopyEvent {
    eventId: ID!
    eventName: String!
    status: SpoopyEventStatus!
    curfewStart: DateTime
    curfewEnd: DateTime
    eventPassword: String
    adminIds: [String!]!
    staffChannelId: String
    board: JSON!
    contentById: JSON!
    hauntedHouse: JSON
    startingTileIds: [String!]!
    # Total gp budget the admin allocated for house rewards. Editable while
    # status=SETUP via setSpoopyEventPrizePool. Split evenly across teams at
    # activation; haunted house pays 3× the per-house share on top.
    prizePool: Int!
    # WOM team competition id — enables auto-fill of tile progress for
    # skilling_xp / boss_kc tasks. Editable at any time.
    womCompetitionId: String
    # Last successful WOM sync (server enforces a cooldown on top of this).
    lastWomSyncAt: DateTime
    # Hours to backdate the PRE-submission anchor by when summing WOM gains
    # for a tile. Catches xp/kc earned shortly before the PRE but after the
    # last WOM snapshot. Default 12. Mirrors Battleship's
    # womShotAnchorBufferHours.
    womPreAnchorBufferHours: Float!
    teams: [SpoopyTeam!]!
    admins: [User!]!
    createdAt: DateTime
    updatedAt: DateTime
  }

  type SpoopyTeam {
    teamId: ID!
    eventId: ID!
    teamName: String!
    color: String
    members: [String!]!
    discordChannelId: String!
    discordRoleId: String
    teamToken: String
    gpEarned: Int!
    cashedOut: JSON
    # Escalating counter for the spooky-house step-inside gauntlet. See
    # bot/commands/spoopy.js for the command sequence and reset rules.
    hauntedGauntletLevel: Int!
    # Snapshot of the team's share of event.prizePool, set at SETUP→ACTIVE.
    poolAllocation: Int!
    # Count of SpoopyTeamTile rows with status='complete' for this team.
    # Used by the game-over recap as a tiebreaker when two teams tie on gp.
    tilesCompleted: Int!
    mossyWildyLocation: Int
    createdAt: DateTime
  }

  # Snapshot of a team's per-tile progress, returned by spoopyTeamBoard(teamId).
  type SpoopyTeamBoardState {
    eventId: ID!
    teamId: ID!
    roster: [String!]!
    gpEarned: Int!
    cashedOut: JSON
    # Mirrors SpoopyTeam.hauntedGauntletLevel — surfaced here so the
    # team-board subscription can drive live updates to the spooky-house
    # modal without a separate team query.
    hauntedGauntletLevel: Int!
    tiles: JSON! # { [tileId]: { status, choice, outcome, submissionId, completedAt, rewardEarned } }
  }

  # Public, read-only projection used by the live spectator page. Deliberately
  # excludes rosters, Discord configuration, team tokens, event passwords,
  # hidden content, and haunted-house state.
  type SpoopySpectatorEvent {
    eventId: ID!
    eventName: String!
    status: String!
    curfewStart: DateTime
    curfewEnd: DateTime
    board: JSON!
    teams: [SpoopySpectatorTeam!]!
  }

  type SpoopySpectatorTeam {
    teamId: ID!
    eventId: ID!
    teamName: String!
    color: String
    gpEarned: Int!
    cashedOut: JSON
  }

  type SpoopySpectatorBoardState {
    eventId: ID!
    teamId: ID!
    gpEarned: Int!
    cashedOut: JSON
    tiles: JSON!
  }

  type SpoopySpectatorEventUpdate {
    eventId: ID!
    status: String!
  }

  enum SpoopySubmissionType {
    PRE
    FINAL
  }

  # Per-team, per-tile state used by refs (progress slider) and the team's
  # tile-detail modal. Field resolver on SpoopySubmission surfaces the current
  # row for the submitting team so we don't need extra client round-trips.
  type SpoopyTeamTile {
    teamTileId: ID!
    teamId: ID!
    eventId: ID!
    tileId: String!
    status: String!
    choice: String
    outcome: String
    submissionId: String
    completedAt: DateTime
    rewardEarned: Int
    progress: Int!
  }

  type SpoopySubmission {
    submissionId: ID!
    teamId: ID!
    eventId: ID!
    tileId: String!
    type: SpoopySubmissionType!
    screenshotUrl: String
    discordMessageId: String
    channelId: String!
    status: String!
    discordUsername: String
    discordUserId: String
    reviewedBy: String
    reviewedAt: DateTime
    denialReason: String
    submittedAt: DateTime
    teamTile: SpoopyTeamTile
  }

  # Returned by enterSpoopyHauntedHouse — the team must acknowledge the warning
  # before the candybag task is actually attempted (via createSpoopySubmission).
  type SpoopyHauntedHouseResult {
    warningDialog: String
    msRemaining: Float!
    candybagTileId: String
    currentGp: Int!
  }

  # One-shot response used by /spoopy-event: gives the client everything it
  # needs to render (event, caller's team on this event, and team board state).
  # All fields may be null so the page can render empty states cleanly.
  type SpoopySituation {
    event: SpoopyEvent
    myTeam: SpoopyTeam
    teamBoard: SpoopyTeamBoardState
  }

  # Returned by importSpoopyEventFromFixtures — bundles the updated event with
  # soft warnings surfaced by parseBoard (isolated tiles, ambiguous cells, etc.)
  # so the admin can see them in the toast without having to check server logs.
  type SpoopyImportResult {
    event: SpoopyEvent!
    warnings: [String!]!
  }

  input CreateSpoopyEventInput {
    eventName: String!
    curfewStart: DateTime
    curfewEnd: DateTime
    eventPassword: String
    staffChannelId: String
    board: JSON
    contentById: JSON
    hauntedHouse: JSON
    startingTileIds: [String!]
  }

  input CreateSpoopyTeamInput {
    teamName: String!
    color: String
    members: [String!]
    discordChannelId: String!
    discordRoleId: String
  }

  # Team-member actions — caller must be logged in with a Discord id linked
  # to their site profile that appears in the team members list, or hold staff
  # privileges. Bot-originated actions bypass this resolver via direct DB
  # access, matching the battleship pattern.

  input CreateSpoopyChoiceInput {
    teamId: ID!
    tileId: String!
    option: String! # 'a' | 'b'
  }

  input CreateSpoopySubmissionInput {
    teamId: ID!
    tileId: String!
    type: SpoopySubmissionType!
    screenshotUrl: String
    discordMessageId: String
    submittedAt: DateTime
    # Staff may override discordUserId / discordUsername (dev/testing).
    # Regular members are always recorded as themselves.
    discordUsername: String
    discordUserId: String
  }

  input EnterSpoopyHauntedHouseInput {
    teamId: ID!
  }

  # ============================================================
  # QUERIES
  # ============================================================

  type Query {
    # --- Users ---
    getUser(id: ID!): User
    getUsers: [User!]
    getUsersPaged(
      limit: Int = 50
      offset: Int = 0
      search: String
      filter: UserListFilter = ALL
    ): PagedUsers!
    getUsersByDiscordIds(discordUserIds: [ID!]!): [User!]!
    getUserByDiscordId(discordUserId: String!): User
    searchUsers(search: String!): [User]
    searchUsersByIds(ids: [ID!]): [User]
    searchUsersByDiscord(query: String!, limit: Int): [User!]!

    # --- Bingo Boards ---
    getBingoBoard(id: ID!): BingoBoard
    getBingoTile(id: ID!): BingoTile
    getPublicBoards(
      limit: Int
      offset: Int
      category: String
      searchQuery: String
    ): PaginatedBoards!
    getAllBoards(limit: Int, offset: Int, category: String, searchQuery: String): PaginatedBoards!
    getFeaturedBoards(limit: Int, offset: Int): PaginatedBoards!
    getPopularTiles: [PopularTile!]

    # --- Editor Invitations ---
    pendingInvitations: [EditorInvitation!]!

    # --- Calendar ---
    calendarEvents(
      offset: Int = 0
      limit: Int = 500
      status: CalendarEventStatus = ACTIVE
      publishStatus: CalendarEventPublishStatus
    ): CalendarEventsPage!
    savedCalendarEvents(offset: Int = 0, limit: Int = 500): CalendarEventsPage!
    calendarVersion: CalendarVersion!
    savedCalendarVersion: CalendarVersion!
    getPublicCalendarEvents(limit: Int = 20): [CalendarEvent!]!

    # --- Gielinor Rush ---
    getGREvent(eventId: ID!): GREvent
    getGRTeam(eventId: ID!, teamId: ID!): GRTeam
    getAllGREvents(userId: ID): [GREvent!]
    getMyGREvents: [GREvent!]
    getAssociatedGREvents: [GREvent!]!
    getAssociatedEvents: [AssociatedEvent!]!
    getPendingSubmissions(eventId: ID!): [GRSubmission!]
    getAllSubmissions(eventId: ID!): [GRSubmission!]
    getNodeSubmissionSummaries(eventId: ID!): [NodeSubmissionSummary!]!
    getNodeSubmissions(nodeId: ID!, teamId: ID!): [GRSubmission!]!
    getGREventLeaderboard(eventId: ID!): [GRTeam!]
    getGRActivities(eventId: ID!, limit: Int, offset: Int): [GRActivity!]
    verifyDiscordGuild(guildId: String!): DiscordVerifyResponse!
    checkDiscordChannels(guildId: String!, eventId: ID!): DiscordChannelCheckResult!

    # --- Analytics ---
    getVisitCount: Int!
    getSiteStats: SiteStats!
    # Public: monthly Ko-fi support meter for the nav banner
    supportProgress: SupportProgress!
    # Public: last few Ko-fi tips from supporters who chose to be public
    recentTips: [RecentTip!]!
    # Site admin only
    monitorKofiTips(limit: Int): [KofiTipAdmin!]!
    # Site admin only
    monitorOverview(days: Int): MonitorOverview!
    monitorIssues(source: String, status: String, limit: Int): [MonitorIssue!]!
    monitorSupportFunnel(days: Int): SupportFunnel!

    # --- Blind Draft Room ---
    getDraftRoom(roomId: ID!): DraftRoom
    getMyDraftRooms: [DraftRoom!]!
    fetchWomStats(rsns: [String!]!): [JSON!]!
    fetchPlayerCompHistory(
      rsns: [String!]!
      forceRefresh: Boolean = false
      maxDetailRequests: Int
    ): [PlayerCompHistory!]!

    # --- Champion Forge ---
    getCFEvent(eventId: ID!): CFEvent
    getAllCFEvents: [CFEvent!]!
    getMyCFEvents: [CFEvent!]!
    getCFTeam(eventId: ID!, teamId: ID!): CFTeam
    getCFWarChest(teamId: ID!): [CFItem!]!
    getCFSubmissions(
      eventId: ID!
      status: CFSubmissionStatus
      limit: Int
      offset: Int
    ): [CFSubmission!]!
    getCFSubmissionSummaries(eventId: ID!): [CFSubmissionSummary!]!
    getCFTaskSubmissions(eventId: ID!, taskId: String!, teamId: ID!): [CFSubmission!]!
    getCFPreScreenshots(eventId: ID!, limit: Int, offset: Int): [CFPreScreenshot!]!
    getBattleViewerCount(eventId: ID!): Int!
    getCFBattle(battleId: ID!): CFBattle
    getCFBattleLog(battleId: ID!, limit: Int, offset: Int): [CFBattleEvent!]!
    getCFBattlesByEvent(eventId: ID!): [CFBattle!]!
    getCFTaskPool(eventId: ID!): [CFTask!]!

    # --- Rainbow Bingo ---
    isRainbowBingoChannelActive(channelId: String!): Boolean!
    getActiveRainbowEvent: RainbowEvent
    getRainbowEvent(eventId: ID!): RainbowEvent
    getRainbowTeams(eventId: ID!): [RainbowTeam!]!
    getRainbowTeamBoard(teamId: ID!): [RainbowTeamTile!]!
    getRainbowTeamByToken(token: String!): RainbowTeam
    getRainbowSubmissions(
      eventId: ID!
      status: RainbowSubmissionStatus
      teamId: ID
      tileCode: String
    ): [RainbowSubmission!]!
    getRainbowTileDefs: [RainbowTileDef!]!
    getRainbowSyncInProgress: Boolean!

    # --- Spoopy Halloween ---
    spoopyEvent(eventId: ID!): SpoopyEvent
    spoopyEvents: [SpoopyEvent!]!
    getActiveSpoopyEvent: SpoopyEvent
    mySpoopySituation(eventId: ID): SpoopySituation!
    spoopyTeam(teamId: ID!): SpoopyTeam
    spoopyTeamBoard(teamId: ID!): SpoopyTeamBoardState
    spoopyTeamBoardByToken(token: String!): SpoopyTeamBoardState
    # Public only while an event is ACTIVE. These return intentionally limited
    # projections for anonymous and logged-in spectators.
    spoopySpectatorEvent: SpoopySpectatorEvent
    spoopySpectatorTeamBoard(teamId: ID!): SpoopySpectatorBoardState
    spoopySpectatorAllTeamBoards(eventId: ID!): [SpoopySpectatorBoardState!]!
    # Admin-only. Returns the current board state for every team on the event
    # in a single call so the spectator view can overlay all teams at once.
    spoopyAllTeamBoards(eventId: ID!): [SpoopyTeamBoardState!]!
    spoopySubmissions(eventId: ID!, status: String, completed: Boolean): [SpoopySubmission!]!

    # --- Group Goal Dashboard ---
    getGroupDashboard(slug: String!): GroupDashboard
    getGroupDashboardProgress(eventId: ID!): [GroupGoalProgress!]!
    getMyGroupDashboards: [GroupDashboard!]!
    getGroupCompetitions(slug: String!): [WOMCompetition!]!
    getMyGroupActivity: [GroupActivityItem!]!
    getUnreadGroupNotificationCount: Int!
    getMyGroupAssociations: [GroupAssociation!]!

    # --- Battleship ---
    getBSEvent(eventId: ID!): BSEvent
    getAllBSEvents(creatorId: ID): [BSEvent!]!
    getBSTaskPool(eventId: ID!): [BSTask!]!
    getBSBoard(boardId: ID!): BSBoard
    getBSShotLog(eventId: ID!): [BSShotLog!]!
    getBSProposalLog(eventId: ID!): [BSProposalLogEntry!]!
    getBSViewerCount(eventId: ID!): Int!
    getBSSubmissions(eventId: ID!, status: BSSubmissionStatus, tileId: ID): [BSSubmission!]!
    getActiveBSProposal(teamId: ID!): BSProposal
    getActiveBSSkipProposal(teamId: ID!): BSSkipProposal
    getBSPlacementSuggestions(teamId: ID!): [BSPlacementSuggestion!]!
    exportBSDraftWorkbook(eventId: ID!): BSDraftWorkbookFile!
    getBSRefActiveShots(eventId: ID!): [BSRefActiveShot!]!

    # --- A Gielinor Whodunnit ---
    myWhodunnitCampaigns: [WhodunnitCampaign!]!
    whodunnitCampaign(campaignId: ID!): WhodunnitCampaign
    allWhodunnitCampaigns: [WhodunnitCampaign!]!
    # Sanitized story tree (no answers/accepts/hints). Requires auth.
    whodunnitStory: WhodunnitStory!
    # Full story tree WITH every answer/accept/hint intact. Admin only —
    # used by the site admin answer-key page.
    whodunnitAnswerKey: WhodunnitStory!
  }

  # ============================================================
  # MUTATIONS
  # ============================================================

  type Mutation {
    # --- Analytics ---
    incrementVisit: Int!
    # Site admin only
    resolveMonitorIssue(id: ID!, resolved: Boolean!): MonitorIssue
    deleteMonitorIssue(id: ID!): Boolean!
    setKofiTipHidden(id: ID!, hidden: Boolean!): KofiTipAdmin
    addManualTip(input: ManualTipInput!): KofiTipAdmin!
    deleteManualTip(id: ID!): Boolean!
    incrementTeamBalance: Int!

    # --- User Management ---
    createUser(
      username: String!
      displayName: String!
      password: String!
      rsn: String
      permissions: String!
    ): User
    updateUser(id: ID!, input: UserUpdateInput!): User
    deleteUser(id: ID!): DeleteUserResponse!
    loginUser(username: String!, password: String!): AuthPayload

    # --- Discord Linking ---
    linkDiscordAccount(userId: ID!, discordUserId: String!): AuthPayload!
    unlinkDiscordAccount(userId: ID!): User!

    # --- Bingo Boards ---
    createBingoBoard(input: CreateBingoBoardInput!): BingoBoard
    updateBingoBoard(id: ID!, input: UpdateBingoBoardInput!): BingoBoard
    deleteBingoBoard(id: ID!): MutationResponse
    duplicateBingoBoard(boardId: ID!): BingoBoard!
    shuffleBingoBoardLayout(boardId: ID!): BingoBoard!
    replaceLayout(boardId: ID!, newType: String!): BingoBoard!

    # --- Bingo Tiles ---
    createBingoTile(board: ID!, name: String!, value: Int!, icon: String): BingoTile
    editBingoTile(id: ID!, input: UpdateBingoTileInput!): BingoTile
    # Re-resolves a dead OSRS wiki icon. Open to any viewer: it only ever swaps
    # a 404ing wiki URL for the same image's current wiki URL.
    repairBingoTileIcon(id: ID!): BingoTile

    # --- Board Editors ---
    updateBoardEditors(boardId: ID!, editorIds: [ID!]!): BingoBoard!
    sendEditorInvitation(boardId: ID!, invitedUserId: ID!): EditorInvitation!
    sendEditorInvitations(boardId: ID!, invitedUserIds: [ID!]!): BatchInvitationResponse!
    respondToInvitation(invitationId: ID!, response: String!): EditorInvitation!

    # --- Calendar ---
    authenticateCalendar(password: String!): CalendarAuthResult!
    createCalendarEvent(input: CreateCalendarEventInput!): CalendarEvent!
    updateCalendarEvent(id: ID!, input: UpdateCalendarEventInput!): CalendarEvent!
    deleteCalendarEvent(id: ID!): Boolean!
    saveCalendarEvent(id: ID!): CalendarEvent!
    restoreCalendarEvent(id: ID!, start: DateTime!, end: DateTime!): CalendarEvent!
    promoteCalendarEvent(id: ID!): CalendarEvent!
    demoteCalendarEvent(id: ID!): CalendarEvent!

    # --- Gielinor Rush: Events ---
    createGREvent(input: CreateGREventInput!): GREvent!
    updateGREvent(eventId: ID!, input: UpdateGREventInput!): GREvent!
    deleteGREvent(eventId: ID!): MutationResponse!
    generateGRMap(eventId: ID!): GREvent!
    launchEvent(eventId: ID!): GREvent!
    completeEvent(eventId: ID!): GREvent!

    # --- Gielinor Rush: Discord ---
    confirmDiscordSetup(eventId: ID!, guildId: String!): DiscordConfirmResponse!

    # --- Gielinor Rush: Event Admins ---
    addEventAdmin(eventId: ID!, userId: ID!): GREvent!
    removeEventAdmin(eventId: ID!, userId: ID!): GREvent!
    updateEventAdmins(eventId: ID!, adminIds: [ID!]!): GREvent!

    # --- Gielinor Rush: Event Refs ---
    addEventRef(eventId: ID!, userId: ID!): GREvent!
    removeEventRef(eventId: ID!, userId: ID!): GREvent!

    # --- Gielinor Rush: Teams ---
    createGRTeam(eventId: ID!, input: CreateGRTeamInput!): GRTeam!
    updateGRTeam(eventId: ID!, teamId: ID!, input: JSON!): GRTeam!
    deleteGRTeam(eventId: ID!, teamId: ID!): MutationResponse!

    # --- Gielinor Rush: Node Completion ---
    adminCompleteNode(eventId: ID!, teamId: ID!, nodeId: ID!, congratsMessage: String): GRTeam!
    visitInn(eventId: ID!, teamId: ID!, nodeId: ID!): GRTeam
    adminUncompleteNode(eventId: ID!, teamId: ID!, nodeId: ID!): GRTeam!
    adminSilentReCompleteNode(eventId: ID!, teamId: ID!, nodeId: ID!): GRTeam!
    adminRestoreLocationGroupSiblings(eventId: ID!, teamId: ID!, nodeId: ID!): GRTeam!
    adminRepairLocationGroupAvailability(eventId: ID!): [GRTeam!]!

    # --- Gielinor Rush: Submissions ---
    submitNodeCompletion(
      eventId: ID!
      teamId: ID!
      nodeId: ID!
      proofUrl: String!
      submittedBy: String!
      submittedByUsername: String
      channelId: String
    ): GRSubmission!
    reviewSubmission(
      submissionId: ID!
      approved: Boolean!
      reviewerId: String!
      denialReason: String
    ): GRSubmission!

    # --- Gielinor Rush: Buffs ---
    applyBuffToNode(eventId: ID!, teamId: ID!, nodeId: ID!, buffId: ID!): GRTeam!
    adminGiveBuff(eventId: ID!, teamId: ID!, buffType: String!): GRTeam!
    adminRemoveBuff(eventId: ID!, teamId: ID!, buffId: ID!): GRTeam!
    adminRemoveBuffFromNode(eventId: ID!, teamId: ID!, nodeId: ID!): GRTeam!

    # --- Gielinor Rush: Admin Notes ---
    addNodeComment(eventId: ID!, teamId: ID!, nodeId: ID!, text: String!): GRTeam!
    deleteNodeComment(eventId: ID!, teamId: ID!, nodeId: ID!, commentId: ID!): GRTeam!
    updateNodeProgress(eventId: ID!, teamId: ID!, nodeId: ID!, value: Int!): GRTeam!
    toggleNodeInProgress(eventId: ID!, teamId: ID!, nodeId: ID!): GRTeam!

    # --- Gielinor Rush: Inns ---
    purchaseInnReward(
      eventId: ID!
      teamId: ID!
      rewardId: ID!
      keySelection: [KeySelectionInput!]
    ): GRTeam!
    adminRefundInnPurchase(eventId: ID!, teamId: ID!, nodeId: ID!): GRTeam!

    # --- Blind Draft Room ---
    createDraftRoom(input: CreateDraftRoomInput!): DraftRoom!
    joinDraftRoomAsCaptain(roomId: ID!, teamIndex: Int!, pin: String): CaptainJoinResult!
    startDraft(roomId: ID!): DraftRoom!
    makeDraftPick(roomId: ID!, playerId: ID!, captainToken: String): DraftRoom!
    placeBid(roomId: ID!, teamIndex: Int!, amount: Int!, captainToken: String): DraftRoom!
    revealNames(roomId: ID!): DraftRoom!

    # --- Champion Forge: Events ---
    createCFEvent(input: CreateCFEventInput!): CFEvent!
    updateCFEventStatus(eventId: ID!, status: CFEventStatus!): CFEvent!
    updateCFEventSettings(eventId: ID!, input: UpdateCFEventSettingsInput!): CFEvent!
    joinTaskInProgress(eventId: ID!, teamId: ID!, taskId: ID!): CFTeam!
    leaveTaskInProgress(eventId: ID!, teamId: ID!, taskId: ID!): CFTeam!
    deleteCFEvent(eventId: ID!): MutationResponse!
    generateCFBracket(eventId: ID!, bracketType: String): CFEvent!
    addCFAdmin(eventId: ID!, userId: ID!): CFEvent!
    removeCFAdmin(eventId: ID!, userId: ID!): CFEvent!
    addCFRef(eventId: ID!, userId: ID!): CFEvent!
    removeCFRef(eventId: ID!, userId: ID!): CFEvent!

    # --- Champion Forge: Teams ---
    createCFTeam(eventId: ID!, input: CreateCFTeamInput!): CFTeam!
    updateCFTeamMembers(teamId: ID!, members: [CFMemberInput!]!): CFTeam!
    deleteCFTeam(eventId: ID!, teamId: ID!): MutationResponse!
    setCFCaptain(teamId: ID!, discordId: String!): CFTeam!

    # --- Champion Forge: Tasks ---
    addCFTask(eventId: ID!, input: CFTaskInput!): CFTask!
    deleteCFTask(taskId: ID!): MutationResponse!
    setTaskProgress(eventId: ID!, teamId: ID!, taskId: ID!, value: Int!): CFTeam!
    markTaskComplete(eventId: ID!, teamId: ID!, taskId: ID!): CFTeam!
    undoTaskComplete(eventId: ID!, teamId: ID!, taskId: ID!): CFTeam!

    # --- Champion Forge: Submissions ---
    createCFSubmission(input: CFSubmissionInput!): CFSubmission!
    createCFPreScreenshot(
      eventId: ID!
      teamId: ID
      taskId: String!
      taskLabel: String
      submittedBy: String!
      submittedUsername: String
      screenshotUrl: String
      channelId: String
      messageId: String
    ): CFPreScreenshot!
    reviewCFSubmission(
      submissionId: ID!
      approved: Boolean!
      reviewerId: String!
      rewardSlot: String
      denialReason: String
    ): CFSubmission!
    changeSubmissionRewardSlot(submissionId: ID!, rewardSlot: String!): CFSubmission!
    undoSubmissionApproval(submissionId: ID!): CFSubmission!

    # --- Champion Forge: Outfitting ---
    saveOfficialLoadout(teamId: ID!, loadout: JSON!): CFTeam!
    lockCFLoadout(teamId: ID!): CFTeam!

    # --- Champion Forge: Admin shortcuts (dev / fast-forward) ---
    adminForceEventStatus(eventId: ID!, status: String!): CFEvent!
    adminLockAllLoadouts(eventId: ID!): [CFTeam!]!

    # --- Champion Forge: Battle ---
    joinBattleView(eventId: ID!): Boolean
    leaveBattleView(eventId: ID!): Boolean
    setCaptainReady(eventId: ID!, teamId: ID!): CFEvent!
    startCFBattle(eventId: ID!, team1Id: ID!, team2Id: ID!, force: Boolean): CFBattle!
    submitBattleAction(battleId: ID!, teamId: ID!, action: CFBattleAction!, itemId: ID): CFBattle!

    # Dev-only: seed all CF scenario events; adds caller to adminIds on each
    devSeedCfEvent: Boolean!
    devReseedCfEvents: Boolean!
    # Dev-only: auto-play a battle to completion (admin only)
    devAutoBattle(battleId: ID!): CFBattle!
    # Dev-only: start the next unstarted bracket match and simulate it to completion
    devSimulateNextMatch(eventId: ID!): CFBattle!
    sendBattleEmote(battleId: ID!, emote: String!): Boolean!

    # --- Group Goal Dashboard ---
    createGroupDashboard(input: CreateGroupDashboardInput!): GroupDashboard!
    updateGroupDashboard(id: ID!, input: UpdateGroupDashboardInput!): GroupDashboard!
    createGroupGoalEvent(dashboardId: ID!, input: GroupGoalEventInput!): GroupGoalEvent!
    updateGroupGoalEvent(id: ID!, input: GroupGoalEventInput!): GroupGoalEvent!
    deleteGroupGoalEvent(id: ID!): Boolean!
    deleteGroupDashboard(id: ID!): Boolean!
    confirmGroupDashboardDiscord(
      id: ID!
      guildId: String!
      channelId: String!
      roleId: String
    ): GroupDashboard!
    updateGroupDiscordNotifications(id: ID!, notifications: JSON!): GroupDashboard!
    sendTestGroupDiscordMessage(id: ID!): Boolean!
    refreshGroupGoalData(eventId: ID!): GroupGoalEvent!
    setEventWomStartBuffer(eventId: ID!, hours: Int!): GroupGoalEvent!
    addGroupDashboardAdmin(id: ID!, userId: ID!): GroupDashboard!
    removeGroupDashboardAdmin(id: ID!, userId: ID!): GroupDashboard!
    transferGroupDashboard(id: ID!, newOwnerId: ID!): GroupDashboard!
    saveGoalTemplate(id: ID!, name: String!, goals: JSON!): GroupDashboard!
    deleteGoalTemplate(id: ID!, templateName: String!): GroupDashboard!
    setLeaguesWomGroupId(id: ID!, leaguesWomGroupId: String): GroupDashboard!
    followGroupDashboard(dashboardId: ID!): Boolean!
    unfollowGroupDashboard(dashboardId: ID!): Boolean!
    muteGroupDashboard(dashboardId: ID!): Boolean!
    unmuteGroupDashboard(dashboardId: ID!): Boolean!
    markGroupNotificationsRead: Boolean!

    # --- Rainbow Bingo ---
    createRainbowEvent(input: CreateRainbowEventInput!): RainbowEvent!
    createRainbowTeam(eventId: ID!, input: CreateRainbowTeamInput!): RainbowTeam!
    updateRainbowEventStatus(eventId: ID!, status: RainbowEventStatus!): RainbowEvent!
    setRainbowEventSchedule(eventId: ID!, startDate: DateTime, endDate: DateTime): RainbowEvent!
    setRainbowEventGuildId(eventId: ID!, guildId: String!): RainbowEvent!
    setRainbowEventWomCompetitionId(eventId: ID!, womCompetitionId: String): RainbowEvent!
    createRainbowSubmission(input: CreateRainbowSubmissionInput!): RainbowSubmission!
    reviewRainbowSubmission(
      submissionId: ID!
      approved: Boolean!
      denialReason: String
    ): RainbowSubmission!
    completeRainbowTile(teamId: ID!, tileCode: String!): RainbowTeamTile!
    setRainbowTileProgress(teamId: ID!, tileCode: String!, progress: Int!): RainbowTeamTile!
    undoRainbowTileComplete(teamId: ID!, tileCode: String!): Boolean!
    addRainbowAdmin(eventId: ID!, userId: ID!): RainbowEvent!
    removeRainbowAdmin(eventId: ID!, userId: ID!): RainbowEvent!
    testRainbowChannel(teamId: ID!): Boolean!
    testRainbowNotification(teamId: ID!, type: String!): Boolean!
    deleteRainbowEvent(eventId: ID!): Boolean!
    deleteRainbowTeam(teamId: ID!): Boolean!

    # --- Spoopy Halloween ---
    createSpoopyEvent(input: CreateSpoopyEventInput!): SpoopyEvent!
    updateSpoopyEventStatus(eventId: ID!, status: SpoopyEventStatus!): SpoopyEvent!
    updateSpoopyEventBoard(
      eventId: ID!
      board: JSON
      contentById: JSON
      hauntedHouse: JSON
      startingTileIds: [String!]
    ): SpoopyEvent!
    setSpoopyEventPassword(eventId: ID!, password: String): SpoopyEvent!
    # Admin-only. Updates the event's curfew window. Either arg may be omitted;
    # only the provided one is patched. Editable at any status.
    updateSpoopyEventSchedule(
      eventId: ID!
      curfewStart: DateTime
      curfewEnd: DateTime
    ): SpoopyEvent!
    # Admin-only, SETUP-only. Total gp budget for house rewards. Each team's
    # share is snapshotted at SETUP→ACTIVE and cannot be changed after.
    setSpoopyEventPrizePool(eventId: ID!, prizePool: Int!): SpoopyEvent!
    # Admin-only. Sets/clears the WOM team competition id used for auto-fill
    # of skilling_xp / boss_kc tile progress. Editable at any status.
    setSpoopyEventWomCompetitionId(eventId: ID!, womCompetitionId: String): SpoopyEvent!
    # Admin-only. Sets how many hours to backdate the PRE anchor by when
    # summing WOM gains. Clamped non-negative server-side. Pass 12 to
    # restore the default. Takes effect on the next sync.
    setSpoopyEventWomPreAnchorBufferHours(eventId: ID!, hours: Float!): SpoopyEvent!
    # Admin-only. Kicks off a WOM sync for the event. Respects a server-side
    # cooldown to avoid rate-limit trouble with the WOM API. Returns the
    # event so the client sees the fresh lastWomSyncAt timestamp. Pass
    # force=true to bypass the per-event cooldown — reserved for site
    # admins hitting the manual button on the refs page; cron and the
    # per-PRE auto-hook leave it unset so they stay cooldown-bound.
    syncSpoopyEventWom(eventId: ID!, force: Boolean): SpoopyEvent!
    createSpoopyTeam(eventId: ID!, input: CreateSpoopyTeamInput!): SpoopyTeam!
    updateSpoopyTeamMembers(teamId: ID!, members: [String!]!): SpoopyTeam!
    # Update the team's Discord channel / role bindings after creation.
    # Either arg may be omitted; only the provided one is written.
    updateSpoopyTeamDiscord(
      teamId: ID!
      discordChannelId: String
      discordRoleId: String
    ): SpoopyTeam!
    addSpoopyAdmin(eventId: ID!, userId: ID!): SpoopyEvent!
    removeSpoopyAdmin(eventId: ID!, userId: ID!): SpoopyEvent!
    reviewSpoopySubmission(
      submissionId: ID!
      approved: Boolean!
      denialReason: String
    ): SpoopySubmission!
    setSpoopyTileProgress(teamId: ID!, tileId: String!, progress: Int!): SpoopyTeamBoardState!
    completeSpoopyTile(teamId: ID!, tileId: String!): SpoopyTeamBoardState!
    # Admin-only. Writes a custom accepted-drops list for a uniques tile that
    # has the override flag set. The 'option' arg is "a" or "b" for a house
    # option, or null for a non-house tile's single task. Pass an empty array
    # to reset the list (UI falls back to "drops pending" placeholder).
    setSpoopyTileAcceptableDrops(
      eventId: ID!
      tileId: String!
      option: String
      drops: [String!]!
    ): SpoopyEvent!
    seedSpoopyMockEvent: SpoopyEvent!
    refreshSpoopyEventFromMock(eventId: ID!): SpoopyEvent!
    # Site-admin only. Reads board.csv + content.csv from server/utils/spoopy/fixtures,
    # runs the parsers, and overwrites the event's board / content / haunted-house /
    # startingTileIds in place. Team state (unlocked tiles, gp, submissions) is
    # preserved. Filenames are optional overrides.
    importSpoopyEventFromFixtures(
      eventId: ID!
      boardFilename: String
      contentFilename: String
    ): SpoopyImportResult!
    deleteSpoopyEvent(eventId: ID!): Boolean!
    deleteSpoopyTeam(teamId: ID!): Boolean!
    createSpoopyChoice(input: CreateSpoopyChoiceInput!): SpoopyTeamBoardState!
    createSpoopySubmission(input: CreateSpoopySubmissionInput!): SpoopySubmission!
    enterSpoopyHauntedHouse(input: EnterSpoopyHauntedHouseInput!): SpoopyHauntedHouseResult!
    syncTeamWomProgress(teamId: ID!): SyncTeamWomResult!
    startTeamWomSync(teamId: ID!): StartTeamWomSyncResult!
    syncTeamWomTile(teamId: ID!, tileCode: String!): SyncTeamWomTileResult!
    finalizeTeamWomSync(teamId: ID!): FinalizeTeamWomSyncResult!
    resetTeamWomCooldown(teamId: ID!): Boolean!
    generateRainbowTeamToken(teamId: ID!): RainbowTeam!

    # --- Battleship: Event & Teams ---
    createBSEvent(input: CreateBSEventInput!): BSEvent!
    updateBSEvent(eventId: ID!, input: UpdateBSEventInput!): BSEvent!
    deleteBSEvent(eventId: ID!): MutationResponse!
    addBSTeam(eventId: ID!, input: CreateBSTeamInput!): BSTeam!
    updateBSTeamMembers(teamId: ID!, members: [String!]!): BSTeam!
    updateBSTeamDiscord(
      teamId: ID!
      discordChannelId: String
      discordRoleId: String
      womTeamName: String
    ): BSTeam!
    sendBSTestDiscordMessages(eventId: ID!): JSON!
    joinBSTeam(teamId: ID!): BSTeam!
    addBSAdmin(eventId: ID!, userId: ID!): BSEvent!
    removeBSAdmin(eventId: ID!, userId: ID!): BSEvent!
    addBSRef(eventId: ID!, userId: ID!): BSEvent!
    removeBSRef(eventId: ID!, userId: ID!): BSEvent!

    # --- Battleship: Task Pool ---
    addBSTask(eventId: ID!, input: BSTaskInput!): BSTask!
    updateBSTask(taskId: ID!, input: BSTaskInput!): BSTask!
    removeBSTask(taskId: ID!): Boolean!
    importBSDraftWorkbook(
      eventId: ID!
      contentBase64: String!
      apply: Boolean = false
    ): BSDraftWorkbookImportResult!

    # --- Battleship: Ship Templates ---
    setBSShipTemplate(
      eventId: ID!
      shipType: BSShipType!
      cellIndex: Int!
      taskId: ID!
    ): BSShipTemplate!

    # --- Battleship: Placement Phase ---
    updateBSContentSelections(eventId: ID!, contentSelections: JSON!): BSEvent!
    updateBSMultiplier(eventId: ID!, multiplier: Float!): BSEvent!
    syncBSEventWithRegistry(eventId: ID!): BSSyncResult!
    adminForceBSGameOver(eventId: ID!): BSEvent!
    startBSPlacementPhase(eventId: ID!): BSEvent!
    placeBSShip(boardId: ID!, input: BSShipPlacementInput!): BSShipPlacement!

    # Placement-phase workshop: share a layout suggestion (replaces caller's
    # previous one if any), toggle a vote, or delete a suggestion.
    shareBSPlacementSuggestion(teamId: ID!, ships: [BSShipPlacementInput!]!): BSPlacementSuggestion!
    voteBSPlacementSuggestion(suggestionId: ID!): BSPlacementSuggestion!
    deleteBSPlacementSuggestion(suggestionId: ID!): Boolean!
    joinBSView(eventId: ID!): Boolean
    leaveBSView(eventId: ID!): Boolean

    # --- Battleship: Game Phase ---
    startBSGame(eventId: ID!): BSEvent!
    triggerBSWomSync(eventId: ID!): Boolean!
    fireBS(eventId: ID!, targetTeamId: ID!, row: Int!, col: Int!, firingTeamId: ID): BSShotLog!
    completeBSTile(tileId: ID!): BSTile!
    skipBSTile(tileId: ID!): BSTile!
    addBSSkipTokens(teamId: ID!, count: Int!, reason: String): BSTeam!
    updateBSTileTask(tileId: ID!, taskId: ID!): BSTile!
    setBSTileProgress(tileId: ID!, progress: Int!): BSTile!

    # --- Battleship: Submissions ---
    createBSSubmission(input: CreateBSSubmissionInput!): BSSubmission!
    reviewBSSubmission(submissionId: ID!, approved: Boolean!, denialReason: String): BSSubmission!

    # --- Battleship: Shot proposals ---
    proposeBSShot(eventId: ID!, row: Int!, col: Int!, firingTeamId: ID): BSProposal!
    voteOnBSProposal(proposalId: ID!, approve: Boolean!): BSProposal!
    clearBSProposal(teamId: ID!): Boolean!

    # --- Battleship: Skip token proposals ---
    proposeSkipToken(tileId: ID!, firingTeamId: ID): BSSkipProposal!
    voteOnSkipProposal(proposalId: ID!, approve: Boolean!): BSSkipProposal!
    clearSkipProposal(teamId: ID!): Boolean!

    # --- A Gielinor Whodunnit ---
    createWhodunnitCampaign(agencyName: String, teammateDiscordIds: [String!]): WhodunnitCampaign!
    submitWhodunnitAnswer(
      campaignId: ID!
      nodeId: String!
      clueId: String!
      answer: String!
    ): WhodunnitClueAnswer!
    advanceWhodunnitNode(campaignId: ID!, nextNodeId: String!): WhodunnitCampaign!
    completeWhodunnitCampaign(campaignId: ID!): WhodunnitCampaign!
    useWhodunnitHint(campaignId: ID!, nodeId: String!, clueId: String!): WhodunnitNodeProgress!
    chooseWhodunnitBranch(campaignId: ID!, choiceKey: String!, path: String!): WhodunnitCampaign!
    updateWhodunnitAgencyName(campaignId: ID!, agencyName: String!): WhodunnitCampaign!
    updateWhodunnitPrimeSuspect(campaignId: ID!, suspect: String!): WhodunnitCampaign!
    # Ephemeral presence ping (heartbeat / typing / leaving). Not stored;
    # fanned out to teammates via whodunnitPresenceUpdated.
    whodunnitPresence(campaignId: ID!, clueId: String, typing: Boolean, leaving: Boolean): Boolean!
  }

  # ============================================================
  # CHAMPION FORGE: CORE TYPES
  # ============================================================

  enum CFEventStatus {
    DRAFT
    GATHERING
    OUTFITTING
    BATTLE
    COMPLETED
  }

  enum CFSubmissionStatus {
    PENDING
    APPROVED
    DENIED
  }

  enum CFBattleStatus {
    WAITING
    IN_PROGRESS
    COMPLETED
  }

  enum CFBattleAction {
    ATTACK
    DEFEND
    USE_ITEM
    SPECIAL
  }

  type CFEvent {
    eventId: ID!
    clanId: String
    eventName: String!
    status: CFEventStatus!
    gatheringStart: DateTime
    gatheringEnd: DateTime
    outfittingEnd: DateTime
    eventConfig: JSON
    bracket: JSON
    creatorId: String
    adminIds: [String!]
    admins: [User!]
    refIds: [String!]
    refs: [User!]
    seed: String
    guildId: String
    announcementsChannelId: String
    scheduledGatheringStart: DateTime
    difficulty: String
    eventPassword: String
    teams: [CFTeam!]
    submissions: [CFSubmission!]
    tasks: [CFTask!]
    battles: [CFBattle!]
    createdAt: DateTime
    updatedAt: DateTime
  }

  type CFMember {
    discordId: String!
    username: String
    rsn: String
    avatar: String
    role: String
  }

  type CFTeam {
    teamId: ID!
    eventId: ID!
    teamName: String!
    discordRoleId: String
    members: [CFMember!]
    officialLoadout: JSON
    loadoutLocked: Boolean!
    captainDiscordId: String
    completedTaskIds: [String!]
    taskProgress: JSON
    numericTaskProgress: JSON
    items: [CFItem!]
    submissions: [CFSubmission!]
  }

  type CFItem {
    itemId: ID!
    teamId: ID!
    eventId: ID!
    name: String!
    slot: String!
    rarity: String!
    itemSnapshot: JSON!
    sourceSubmissionId: String
    earnedAt: DateTime
    isEquipped: Boolean!
    isUsed: Boolean!
  }

  type CFSubmissionSummary {
    taskId: String!
    teamId: ID!
    pendingCount: Int!
    approvedCount: Int!
    deniedCount: Int!
  }

  type CFPreScreenshot {
    preScreenshotId: ID!
    eventId: ID!
    teamId: ID
    taskId: String!
    taskLabel: String
    submittedBy: String!
    submittedUsername: String
    screenshotUrl: String
    channelId: String
    messageId: String
    submittedAt: DateTime
    createdAt: DateTime
  }

  type CFSubmission {
    submissionId: ID!
    eventId: ID!
    teamId: ID!
    submittedBy: String!
    submittedUsername: String
    channelId: String
    taskId: String!
    taskLabel: String
    difficulty: String!
    role: String!
    screenshot: String
    status: CFSubmissionStatus!
    rewardSlot: String
    rewardItemId: String
    rewardItem: CFItem
    reviewedBy: String
    reviewNote: String
    reviewedAt: DateTime
    submittedAt: DateTime
    createdAt: DateTime
  }

  type CFBattle {
    battleId: ID!
    eventId: ID!
    team1Id: ID!
    team2Id: ID!
    status: CFBattleStatus!
    championSnapshots: JSON
    battleState: JSON
    rngSeed: String
    winnerId: String
    startedAt: DateTime
    endedAt: DateTime
    battleLog: [CFBattleEvent!]
    serverNow: DateTime
  }

  type CFBattleEvent {
    eventLogId: ID!
    battleId: ID!
    turnNumber: Int!
    actorTeamId: String
    action: String!
    rollInputs: JSON
    damageDealt: Int
    isCrit: Boolean
    itemUsedId: String
    effectApplied: String
    hpAfter: JSON
    narrative: String
    createdAt: DateTime
  }

  type CFTask {
    taskId: ID!
    eventId: ID!
    label: String!
    description: String
    difficulty: String!
    role: String!
    isActive: Boolean!
    acceptableItems: [String!]
    quantity: Int
  }

  type CFSubmitResult {
    success: Boolean!
    message: String!
    item: CFItem
  }

  type BattleEmote {
    battleId: ID!
    emote: String!
  }

  type CFBattleUpdate {
    battleId: ID!
    battle: CFBattle!
    latestEvent: CFBattleEvent
  }

  # ============================================================
  # CHAMPION FORGE: INPUTS
  # ============================================================

  input UpdateCFEventSettingsInput {
    guildId: String
    announcementsChannelId: String
    scheduledGatheringStart: DateTime
  }

  input CreateCFEventInput {
    eventName: String!
    clanId: String
    gatheringHours: Int
    outfittingHours: Int
    turnTimerSeconds: Int
    maxConsumableSlots: Int
    flexRolesAllowed: Boolean
    difficulty: String
    bracketType: String
    teams: [CreateCFTeamInput!]
  }

  input CreateCFTeamInput {
    teamName: String!
    discordRoleId: String
    members: [CFMemberInput!]
  }

  input CFMemberInput {
    discordId: String!
    username: String
    avatar: String
    role: String
  }

  input CFTaskInput {
    label: String!
    description: String
    difficulty: String!
    role: String!
    quantity: Int
  }

  input CFSubmissionInput {
    eventId: ID!
    teamId: ID!
    submittedBy: String!
    submittedUsername: String
    channelId: String
    taskId: String!
    difficulty: String!
    role: String!
    screenshot: String
  }

  # ============================================================
  # GROUP GOAL DASHBOARD
  # ============================================================

  type GroupDashboard {
    id: ID!
    slug: String!
    groupName: String!
    womGroupId: String!
    leaguesWomGroupId: String
    creatorId: ID!
    adminIds: [ID!]!
    theme: JSON
    discordConfig: JSON
    goalTemplates: JSON
    events: [GroupGoalEvent!]!
    creator: User
    admins: [User!]
    isFollowing: Boolean
  }

  type GroupAssociation {
    dashboardId: ID!
    dashboardName: String!
    dashboardSlug: String!
    role: String!
    isMuted: Boolean!
  }

  type GroupActivityItem {
    id: ID!
    type: String!
    dashboardId: ID!
    dashboardSlug: String!
    dashboardName: String!
    eventId: ID
    eventName: String
    metadata: JSON
    readAt: DateTime
    createdAt: DateTime!
  }

  type GroupGoalEvent {
    id: ID!
    dashboardId: ID!
    eventName: String!
    description: String
    startDate: DateTime!
    endDate: DateTime!
    goals: [JSON!]!
    cachedData: JSON
    lastSyncedAt: DateTime
    isVisible: Boolean!
    notificationsSent: JSON
    womStartBufferHours: Int!
  }

  type GroupGoalProgress {
    goalId: ID!
    metric: String!
    displayName: String!
    current: Float!
    target: Float!
    percent: Float!
    topContributors: [GroupGoalContributor!]!
  }

  type GroupGoalContributor {
    rsn: String!
    value: Float!
    percent: Float!
    role: String
    completed: Boolean
  }

  type WOMCompetition {
    id: ID!
    title: String!
    metric: String!
    type: String!
    status: String!
    startsAt: DateTime!
    endsAt: DateTime!
    participantCount: Int!
    groupId: ID
    isLeagues: Boolean
  }

  input CreateGroupDashboardInput {
    groupName: String!
    womGroupId: String!
    slug: String
    theme: JSON
  }

  input UpdateGroupDashboardInput {
    groupName: String
    theme: JSON
    discordConfig: JSON
  }

  input GroupGoalEventInput {
    eventName: String!
    description: String
    startDate: DateTime!
    endDate: DateTime!
    goals: [JSON!]!
  }

  # ============================================================
  # BATTLESHIP
  # ============================================================

  enum BSEventStatus {
    DRAFT
    PLACEMENT
    ACTIVE
    COMPLETED
    ARCHIVED
  }

  enum BSShipType {
    CARRIER
    BATTLESHIP
    CRUISER
    SUBMARINE
    DESTROYER
  }

  enum BSShipOrientation {
    HORIZONTAL
    VERTICAL
  }

  enum BSShotResult {
    HIT
    MISS
  }

  type BSEvent {
    eventId: ID!
    eventName: String!
    status: BSEventStatus!
    placementPhaseHours: Int!
    cooldownMinutes: Int!
    initialSkipTokens: Int!
    voteThreshold: Int
    metricMultiplier: Float!
    placementStartsAt: DateTime
    placementEndsAt: DateTime
    scheduledPlacementStart: DateTime
    creatorId: String
    adminIds: [String!]!
    admins: [User!]!
    refIds: [String!]!
    refs: [User!]!
    guildId: String
    announcementsChannelId: String
    eventPassword: String
    womCompetitionId: String
    womShotAnchorBufferHours: Float!
    contentSelections: JSON
    winnerId: ID
    completedAt: DateTime
    endedByAdmin: Boolean
    teams: [BSTeam!]!
    tasks: [BSTask!]!
    shipTemplates: [BSShipTemplate!]!
    templateBoard: BSBoard
  }

  type BSGameOver {
    eventId: ID!
    winnerId: ID!
    losingTeamId: ID!
    completedAt: DateTime!
  }

  type BSTeam {
    teamId: ID!
    eventId: ID!
    teamName: String!
    color: String
    members: [String!]!
    skipTokens: Int!
    lastShotAt: DateTime
    discordChannelId: String
    discordRoleId: String
    womTeamName: String
    board: BSBoard
  }

  type BSTask {
    taskId: ID!
    eventId: ID!
    label: String!
    bossOrSkill: String
    metricType: String
    metricTarget: Int
    metricUnit: String
    metricLabel: String
    validDrops: [String!]!
    womMetric: String
    description: String
    isActive: Boolean!
  }

  type BSDraftWorkbookFile {
    filename: String!
    contentBase64: String!
  }

  type BSDraftWorkbookImportResult {
    applied: Boolean!
    oceanTileCount: Int!
    shipTileCount: Int!
    errors: [String!]!
  }

  type BSSyncResult {
    tasksAdded: Int!
    shipTemplatesAdded: Int!
    addedContentIds: [String!]!
  }

  type BSShipTemplate {
    templateId: ID!
    eventId: ID!
    shipType: BSShipType!
    cellIndex: Int!
    taskId: String
    task: BSTask
  }

  type BSBoard {
    boardId: ID!
    eventId: ID!
    teamId: ID
    isPlacementLocked: Boolean!
    shipPlacements: [BSShipPlacement!]!
    tiles: [BSTile!]!
  }

  # Ref-console shape: per firing team, the tile they currently need to
  # complete (most recent unresolved shot on any opposing board), or null if
  # they have no active shot in flight.
  type BSRefActiveShot {
    team: BSTeam!
    activeTile: BSTile
  }

  type BSShipPlacement {
    placementId: ID!
    boardId: ID!
    shipType: BSShipType!
    orientation: BSShipOrientation!
    startRow: Int!
    startCol: Int!
    updatedAt: String
  }

  type BSTile {
    tileId: ID!
    boardId: ID!
    row: Int
    col: Int
    shipType: BSShipType
    cellIndex: Int
    taskId: String
    task: BSTask
    isShot: Boolean!
    taskCompleted: Boolean!
    skipped: Boolean!
    progress: Int!
    metricBaseline: Int
    shotAt: DateTime
    taskCompletedAt: DateTime
  }

  type BSShotLog {
    shotId: ID!
    eventId: ID!
    firingTeamId: ID!
    targetBoardId: ID!
    tileId: ID!
    row: Int!
    col: Int!
    result: BSShotResult!
    taskId: String
    shotAt: DateTime!
  }

  enum BSProposalLogKind {
    SHOT
    SKIP
  }
  enum BSProposalLogStatus {
    APPROVED
    REJECTED
    EXPIRED
    CLEARED
  }

  type BSProposalLogEntry {
    logId: ID!
    eventId: ID!
    kind: BSProposalLogKind!
    firingTeamId: ID!
    targetTeamId: ID
    sourceProposalId: ID!
    row: Int
    col: Int
    tileId: ID
    tileLabel: String
    proposedBy: String!
    approvals: [String!]!
    rejections: [String!]!
    threshold: Int!
    finalStatus: BSProposalLogStatus!
    proposedAt: DateTime!
    resolvedAt: DateTime!
  }

  enum BSProposalStatus {
    PENDING
    APPROVED
    REJECTED
    CLEARED
  }
  enum BSSubmissionStatus {
    PENDING
    APPROVED
    DENIED
  }

  type BSProposal {
    proposalId: ID
    eventId: ID
    firingTeamId: ID!
    targetTeamId: ID
    row: Int
    col: Int
    proposedBy: String
    approvals: [String!]!
    rejections: [String!]!
    status: BSProposalStatus!
    threshold: Int
    proposedAt: DateTime
    expiresAt: DateTime
  }

  type BSSkipProposal {
    proposalId: ID
    eventId: ID
    teamId: ID!
    tileId: ID
    tileLabel: String
    proposedBy: String
    approvals: [String!]!
    rejections: [String!]!
    status: BSProposalStatus!
    threshold: Int
    proposedAt: DateTime
    expiresAt: DateTime
  }

  type BSSubmission {
    submissionId: ID!
    id: ID!
    eventId: ID!
    tileId: ID!
    boardId: ID!
    teamId: ID!
    tileLabel: String
    discordUserId: String
    discordUsername: String
    screenshotUrl: String
    channelId: String
    discordMessageId: String
    status: BSSubmissionStatus!
    submissionType: BSSubmissionType!
    reviewedBy: String
    reviewedAt: DateTime
    denialReason: String
    submittedAt: DateTime
    submittedBy: String
    screenshot: String
    reviewNote: String
    tile: BSTile
    team: BSTeam
  }

  enum BSSubmissionType {
    PRESCREENSHOT
    SUBMISSION
  }

  input CreateBSSubmissionInput {
    tileId: ID!
    discordUserId: String
    discordUsername: String
    screenshotUrl: String
    channelId: String
    discordMessageId: String
    submissionType: BSSubmissionType
  }

  input CreateBSEventInput {
    eventName: String!
    placementPhaseHours: Int
    cooldownMinutes: Int
    initialSkipTokens: Int
    metricMultiplier: Float
    adminIds: [String!]
    refIds: [String!]
    guildId: String
    eventPassword: String
    contentSelections: JSON
  }

  input UpdateBSEventInput {
    eventName: String
    placementPhaseHours: Int
    cooldownMinutes: Int
    voteThreshold: Int
    guildId: String
    announcementsChannelId: String
    womCompetitionId: String
    womShotAnchorBufferHours: Float
    scheduledPlacementStart: DateTime
  }

  input CreateBSTeamInput {
    teamName: String!
    color: String
    members: [String!]
    discordChannelId: String
    discordRoleId: String
  }

  input BSTaskInput {
    label: String!
    bossOrSkill: String
    metricType: String
    metricTarget: Int
    metricUnit: String
    metricLabel: String
    validDrops: [String!]
    womMetric: String
    description: String
  }

  input BSShipPlacementInput {
    shipType: BSShipType!
    orientation: BSShipOrientation!
    startRow: Int!
    startCol: Int!
  }

  # Placement-phase suggestions — team members workshop layouts privately,
  # then share a suggestion the team votes on. The highest-voted suggestion
  # becomes the team's final placement when the phase ends.
  type BSPlacementSuggestion {
    suggestionId: ID!
    eventId: ID!
    teamId: ID!
    proposerDiscordId: String!
    proposerUsername: String
    ships: [BSPlacementSuggestionShip!]!
    votes: [String!]!
    voteCount: Int!
    createdAt: DateTime
  }

  type BSPlacementSuggestionShip {
    shipType: BSShipType!
    orientation: BSShipOrientation!
    startRow: Int!
    startCol: Int!
  }

  # ============================================================
  # A GIELINOR WHODUNNIT
  # ============================================================

  type WhodunnitCampaign {
    id: ID!
    campaignId: ID!
    agencyName: String!
    status: String!
    currentNodeId: String!
    choiceAPath: String
    choiceBPath: String
    primeSuspect: String
    createdBy: User
    members: [WhodunnitTeamMember!]!
    nodeProgress: [WhodunnitNodeProgress!]!
    answers: [WhodunnitClueAnswer!]!
    suspectHistory: [WhodunnitSuspectHistory!]!
    createdAt: DateTime
    updatedAt: DateTime
    completedAt: DateTime
    totalDurationSeconds: Int
  }

  type WhodunnitTeamMember {
    id: ID!
    memberId: ID!
    campaignId: ID!
    userId: ID!
    isCreator: Boolean!
    joinedAt: DateTime
    user: User
    # Site admins only (null for everyone else). Whether this member's linked
    # Discord account is in the given guild, checked via the bot. null also
    # means "can't tell" (no Discord linked, bot not in guild, API error).
    inGuild(guildId: String!): Boolean
  }

  type WhodunnitNodeProgress {
    id: ID!
    progressId: ID!
    campaignId: ID!
    nodeId: String!
    startedAt: DateTime!
    endedAt: DateTime
    hintUsedClueIds: [String!]!
    revealedHints: [WhodunnitRevealedHint!]!
    durationSeconds: Int
  }

  type WhodunnitRevealedHint {
    clueId: String!
    hint: String!
  }

  type WhodunnitClueAnswer {
    id: ID!
    answerId: ID!
    campaignId: ID!
    nodeId: String!
    clueId: String!
    answer: String!
    correct: Boolean!
    submittedAt: DateTime
    submittedBy: User
  }

  # Sanitized story tree served to the client. Every clue's answer,
  # accept, and hint fields are stripped server-side — the raw JSON
  # never touches the browser.
  type WhodunnitStory {
    id: String!
    title: String!
    subtitle: String
    startNodeId: String!
    # Node map is served as JSON so we don't have to duplicate the entire
    # story schema in GraphQL. Consumers should treat this as read-only.
    nodes: JSON!
  }

  # One presence ping from a teammate. Clients keep their own short-lived
  # view of who's here / typing; the server holds no presence state.
  type WhodunnitPresence {
    campaignId: ID!
    userId: ID!
    clueId: String
    typing: Boolean!
    leaving: Boolean!
  }

  type WhodunnitSuspectHistory {
    id: ID!
    entryId: ID!
    campaignId: ID!
    suspect: String!
    updatedAt: DateTime
    updatedBy: User
  }

  # ============================================================
  # SUBSCRIPTIONS
  # ============================================================

  type Subscription {
    submissionAdded(eventId: ID!): GRSubmission!
    submissionReviewed(eventId: ID!): GRSubmission!
    nodeCompleted(eventId: ID!): NodeCompletionPayload!
    grActivity(eventId: ID!): GRActivity
    teamUpdated(eventId: ID!): GRTeam!
    nodeProgressUpdated(eventId: ID!): NodeProgressUpdate

    # --- Blind Draft Room ---
    draftRoomUpdated(roomId: ID!): DraftRoomUpdate!

    # --- Champion Forge ---
    cfBattleUpdated(battleId: ID!): CFBattleUpdate!
    battleEmoteReceived(battleId: ID!): BattleEmote!
    cfSubmissionAdded(eventId: ID!): CFSubmission!
    cfSubmissionReviewed(eventId: ID!): CFSubmission!
    cfPreScreenshotAdded(eventId: ID!): CFPreScreenshot!
    cfEventUpdated(eventId: ID!): CFEvent!
    battleViewersUpdated(eventId: ID!): Int!

    # --- Rainbow Bingo ---
    rainbowSubmissionAdded(eventId: ID!): RainbowSubmission!
    rainbowSubmissionReviewed(eventId: ID!): RainbowSubmission!
    rainbowTeamBoardUpdated(teamId: ID!): [RainbowTeamTile!]!
    rainbowEventBoardUpdated(eventId: ID!): ID!
    rainbowSyncStatusChanged: Boolean!

    # --- Spoopy Halloween ---
    spoopySubmissionAdded(eventId: ID!): SpoopySubmission!
    spoopySubmissionReviewed(eventId: ID!): SpoopySubmission!
    spoopyTeamBoardUpdated(teamId: ID!): SpoopyTeamBoardState!
    # Public live feeds expose only the fields required by spectator clients.
    spoopySpectatorBoardUpdated(teamId: ID!): SpoopySpectatorBoardState!
    spoopySpectatorEventUpdated(eventId: ID!): SpoopySpectatorEventUpdate!
    # Fires when team roster, admins, or team lifecycle changes on an event
    # so admin dashboards re-render without a page refresh.
    spoopyEventUpdated(eventId: ID!): SpoopyEvent!

    # --- Battleship ---
    bsBoardUpdated(eventId: ID!): BSBoard!
    bsShotFired(eventId: ID!): BSShotLog!
    bsTileUpdated(boardId: ID!): BSTile!
    bsViewersUpdated(eventId: ID!): Int!
    bsSubmissionAdded(eventId: ID!): BSSubmission!
    bsSubmissionReviewed(eventId: ID!): BSSubmission!
    bsProposalUpdated(teamId: ID!): BSProposal!
    bsSkipProposalUpdated(teamId: ID!): BSSkipProposal!
    bsPlacementSuggestionsUpdated(teamId: ID!): [BSPlacementSuggestion!]!
    bsGameOver(eventId: ID!): BSGameOver!

    # --- A Gielinor Whodunnit ---
    whodunnitCampaignUpdated(campaignId: ID!): WhodunnitCampaign!
    whodunnitPresenceUpdated(campaignId: ID!): WhodunnitPresence!
  }
`;

module.exports = typeDefs;
