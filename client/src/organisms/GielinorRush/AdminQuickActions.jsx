import React, { useState, useMemo } from 'react';
import { triggerEventCompletionCelebration } from '../../utils/celebrationEffect';
import { useLazyQuery, useMutation } from '@apollo/client';
import { CHECK_DISCORD_CHANNELS, GET_GR_ACTIVITIES } from '../../graphql/queries';
import {
  ADMIN_UNCOMPLETE_NODE,
  ADMIN_SILENT_RE_COMPLETE_NODE,
  ADMIN_REFUND_INN_PURCHASE,
} from '../../graphql/mutations';
import {
  Box,
  VStack,
  HStack,
  Text,
  Icon,
  IconButton,
  Button,
  Badge,
  Collapse,
  Tooltip,
  Divider,
  SimpleGrid,
  Menu,
  MenuButton,
  MenuList,
  MenuItem,
  MenuDivider,
  MenuGroup,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalCloseButton,
  useDisclosure,
} from '@chakra-ui/react';
import {
  ChevronUpIcon,
  ChevronDownIcon,
  SettingsIcon,
  ViewIcon,
} from '@chakra-ui/icons';
import {
  FaCog,
  FaClipboardList,
  FaUsers,
  FaTrophy,
  FaExclamationTriangle,
  FaChartLine,
  FaDiscord,
  FaEyeSlash,
  FaQuestionCircle,
  FaUserCheck,
  FaUserTimes,
  FaHistory,
  FaUnlock,
  FaBook,
  FaKey,
  FaGift,
} from 'react-icons/fa';
import GPSplitCalculatorModal from './GPSplitCalculatorModal';
import UnverifiedMembersModal from './UnverifiedMembersModal';
import { getUnverifiedMemberGroups } from './unverifiedMembers';
import DiscordChannelCheckModal from './DiscordChannelCheckModal';
import InnRefundModal from './InnRefundModal';
import FullHistoryModal from './FullHistoryModal';
import UnlockHistoryModal from './UnlockHistoryModal';
import GrantTeamBuffModal from './GrantTeamBuffModal';
import RewriteHistoryModal from './RewriteHistoryModal';

const AdminQuickActionsPanel = ({
  event,
  teams = [],
  submissions = [],
  onNavigateToSubmissions,
  onNavigateToTeams,
  onOpenSettings,
  onOpenDiscordSetup,
  onOpenLaunchFAQ,
  isEventAdmin = false,
  onRefreshEvent,
}) => {
  const [isMinimized, setIsMinimized] = useState(false);
  const [isExpanded, setIsExpanded] = useState(true);
  const [grantBuffTeamId, setGrantBuffTeamId] = useState('');
  const {
    isOpen: isUnverifiedOpen,
    onOpen: onUnverifiedOpen,
    onClose: onUnverifiedClose,
  } = useDisclosure();
  const {
    isOpen: isChannelCheckOpen,
    onOpen: onChannelCheckOpen,
    onClose: onChannelCheckClose,
  } = useDisclosure();
  const {
    isOpen: isMoveHistoryOpen,
    onOpen: onMoveHistoryOpen,
    onClose: onMoveHistoryClose,
  } = useDisclosure();
  const {
    isOpen: isFullHistoryOpen,
    onOpen: onFullHistoryOpen,
    onClose: onFullHistoryClose,
  } = useDisclosure();
  const {
    isOpen: isUnlockHistoryOpen,
    onOpen: onUnlockHistoryOpen,
    onClose: onUnlockHistoryClose,
  } = useDisclosure();
  const {
    isOpen: isInnRefundOpen,
    onOpen: onInnRefundOpen,
    onClose: onInnRefundClose,
  } = useDisclosure();
  const {
    isOpen: isGpSplitOpen,
    onOpen: onGpSplitOpen,
    onClose: onGpSplitClose,
  } = useDisclosure();
  const {
    isOpen: isGrantBuffOpen,
    onOpen: onGrantBuffOpen,
    onClose: onGrantBuffClose,
  } = useDisclosure();
  const [checkChannels, { data: channelCheckData, loading: channelCheckLoading }] = useLazyQuery(
    CHECK_DISCORD_CHANNELS,
    { fetchPolicy: 'network-only' }
  );
  const [fetchActivities, { loading: activitiesLoading }] = useLazyQuery(GET_GR_ACTIVITIES, {
    fetchPolicy: 'network-only',
  });
  const [adminUncompleteNode] = useMutation(ADMIN_UNCOMPLETE_NODE);
  const [adminSilentReComplete] = useMutation(ADMIN_SILENT_RE_COMPLETE_NODE);
  const [adminRefundInnPurchase] = useMutation(ADMIN_REFUND_INN_PURCHASE);
  const [refundingInn, setRefundingInn] = useState(null); // `${teamId}:${nodeId}`
  const [locallyRefunded, setLocallyRefunded] = useState(new Set());
  const [uncomletingId, setUncompletingId] = useState(null);
  const [reCompletingId, setReCompletingId] = useState(null);
  const [allActivities, setAllActivities] = useState([]);
  const [activitiesOffset, setActivitiesOffset] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [unlockTimeUtc, setUnlockTimeUtc] = useState(false);
  const [fullHistoryUtc, setFullHistoryUtc] = useState(false);
  const [rewriteHistoryUtc, setRewriteHistoryUtc] = useState(false);
  const [fullHistoryTeamFilter, setFullHistoryTeamFilter] = useState(null); // null = all teams
  // Local override: track nodes uncompleted this session so the UI updates instantly
  // even if the parent's Apollo cache hasn't re-rendered yet
  const [locallyUncompleted, setLocallyUncompleted] = useState(new Set());
  const [locallyReCompleted, setLocallyReCompleted] = useState(new Set());
  const [awardRemainder, setAwardRemainder] = useState(false);
  const [splitTopTwo, setSplitTopTwo] = useState(false);
  const PAGE_SIZE = 50;

  const handleOpenFullHistory = () => {
    setAllActivities([]);
    setActivitiesOffset(0);
    setHasMore(true);
    setFullHistoryTeamFilter(null);
    fetchActivities({ variables: { eventId: event.eventId, limit: PAGE_SIZE, offset: 0 } }).then(
      ({ data }) => {
        const results = data?.getGRActivities ?? [];
        setAllActivities(results);
        setHasMore(results.length === PAGE_SIZE);
      }
    );
    onFullHistoryOpen();
  };

  const handleOpenMoveHistory = () => {
    setAllActivities([]);
    setActivitiesOffset(0);
    setHasMore(true);
    setLocallyUncompleted(new Set());
    fetchActivities({ variables: { eventId: event.eventId, limit: PAGE_SIZE, offset: 0 } }).then(
      ({ data }) => {
        const results = data?.getGRActivities ?? [];
        setAllActivities(results);
        setHasMore(results.length === PAGE_SIZE);
      }
    );
    onMoveHistoryOpen();
  };

  const handleLoadMore = () => {
    const nextOffset = activitiesOffset + PAGE_SIZE;
    fetchActivities({
      variables: { eventId: event.eventId, limit: PAGE_SIZE, offset: nextOffset },
    }).then(({ data }) => {
      const results = data?.getGRActivities ?? [];
      setAllActivities((prev) => [...prev, ...results]);
      setActivitiesOffset(nextOffset);
      setHasMore(results.length === PAGE_SIZE);
    });
  };

  const handleUncomplete = async (teamId, nodeId) => {
    const key = `${teamId}:${nodeId}`;
    setUncompletingId(key);
    try {
      await adminUncompleteNode({ variables: { eventId: event.eventId, teamId, nodeId } });
      // Immediately mark as uncompleted locally so the UI updates before Apollo cache refreshes
      setLocallyUncompleted((prev) => new Set([...prev, key]));
      // Refresh event (teams data) and activity list in parallel
      await Promise.all([
        onRefreshEvent?.(),
        fetchActivities({
          variables: { eventId: event.eventId, limit: activitiesOffset + PAGE_SIZE, offset: 0 },
        }).then(({ data }) => {
          setAllActivities(data?.getGRActivities ?? []);
          setLocallyUncompleted(new Set());
        }),
      ]);
    } finally {
      setUncompletingId(null);
    }
  };

  const handleSilentReComplete = async (teamId, nodeId) => {
    const key = `${teamId}:${nodeId}`;
    setReCompletingId(key);
    try {
      await adminSilentReComplete({ variables: { eventId: event.eventId, teamId, nodeId } });
      // Optimistically hide from Uncomplete History before data refreshes (prevents scroll jump)
      setLocallyReCompleted((prev) => new Set([...prev, key]));
      await Promise.all([
        onRefreshEvent?.(),
        fetchActivities({
          variables: { eventId: event.eventId, limit: activitiesOffset + PAGE_SIZE, offset: 0 },
        }).then(({ data }) => {
          setAllActivities(data?.getGRActivities ?? []);
          setLocallyReCompleted(new Set());
        }),
      ]);
    } finally {
      setReCompletingId(null);
    }
  };

  const handleRefundInn = async (teamId, nodeId) => {
    const key = `${teamId}:${nodeId}`;
    setRefundingInn(key);
    try {
      await adminRefundInnPurchase({ variables: { eventId: event.eventId, teamId, nodeId } });
      setLocallyRefunded((prev) => new Set([...prev, key]));
      await onRefreshEvent?.();
    } finally {
      setRefundingInn(null);
    }
  };

  const handleOpenChannelCheck = () => {
    const guildId = event?.discordConfig?.guildId;
    if (guildId) {
      checkChannels({ variables: { guildId, eventId: event.eventId } });
    }
    onChannelCheckOpen();
  };

  const stats = useMemo(() => {
    if (!isEventAdmin || !event || event.status === 'DRAFT') {
      return {};
    }

    const pendingSubmissions = submissions.filter((s) => {
      if (s.status !== 'PENDING_REVIEW') return false;
      const team = teams.find((t) => t.teamId === s.teamId);
      if (team?.completedNodes?.includes(s.nodeId)) {
        return false;
      }
      return true;
    });

    const activeTeams = teams.filter((t) => t.completedNodes?.length > 0);
    const inactiveTeams = teams.filter((t) => !t.completedNodes || t.completedNodes.length === 0);
    const leadingTeam = [...teams].sort((a, b) => (b.currentPot || 0) - (a.currentPot || 0))[0];
    const teamsWithoutMembers = teams.filter((t) => !t.members || t.members.length === 0);

    const allMembers = teams.flatMap((t) => t.members || []);
    const verifiedMembers = allMembers.filter((m) => m.username);
    const unverifiedMembers = allMembers.filter((m) => !m.username);

    const unverifiedByTeam = getUnverifiedMemberGroups(teams);

    return {
      pending: pendingSubmissions.length,
      activeTeams: activeTeams.length,
      inactiveTeams: inactiveTeams.length,
      totalTeams: teams.length,
      leadingTeam,
      teamsWithoutMembers: teamsWithoutMembers.length,
      verified: verifiedMembers.length,
      unverified: unverifiedMembers.length,
      totalMembers: allMembers.length,
      unverifiedByTeam,
    };
  }, [event, isEventAdmin, submissions, teams]);

  if (!isEventAdmin || !event || event.status === 'DRAFT') {
    return null;
  }

  const isPostEvent = event.status === 'COMPLETED' || event.status === 'ARCHIVED';

  const gpSplitModal = (
    <GPSplitCalculatorModal
      event={event}
      teams={teams}
      isOpen={isGpSplitOpen}
      onClose={onGpSplitClose}
      awardRemainder={awardRemainder}
      setAwardRemainder={setAwardRemainder}
      splitTopTwo={splitTopTwo}
      setSplitTopTwo={setSplitTopTwo}
    />
  );

  if (isPostEvent) {
    return (
      <>
        <Box
          position="fixed"
          bottom={4}
          left={4}
          zIndex={1500}
          width={isMinimized ? 'auto' : '260px'}
          maxW="calc(100vw - 32px)"
          bg="gray.800"
          borderRadius="lg"
          boxShadow="2xl"
          border="2px solid"
          borderColor="teal.600"
          overflow="hidden"
          transition="all 0.3s ease"
        >
          <HStack
            p={3}
            bg="teal.700"
            justify="space-between"
            cursor="pointer"
            onClick={() => setIsMinimized(!isMinimized)}
            _hover={{ opacity: 0.9 }}
          >
            <HStack spacing={2}>
              <Icon as={FaCog} color="white" />
              <Text fontWeight="semibold" color="white" fontSize="sm">
                Post-Event Tools
              </Text>
            </HStack>
            <IconButton
              icon={isMinimized ? <ChevronUpIcon /> : <ChevronDownIcon />}
              size="xs"
              variant="ghost"
              color="white"
              _hover={{ bg: 'whiteAlpha.200' }}
              aria-label={isMinimized ? 'Expand' : 'Minimize'}
              onClick={(e) => { e.stopPropagation(); setIsMinimized(!isMinimized); }}
            />
          </HStack>
          <Collapse in={!isMinimized} animateOpacity>
            <VStack p={3} spacing={2} align="stretch">
              <Button
                size="sm"
                leftIcon={<Icon as={FaTrophy} />}
                colorScheme="yellow"
                variant="outline"
                onClick={onGpSplitOpen}
              >
                GP Split Calculator
              </Button>
              <Button
                size="sm"
                leftIcon={<Icon as={FaBook} />}
                colorScheme="teal"
                variant="outline"
                onClick={handleOpenFullHistory}
              >
                Comprehensive History
              </Button>
              {process.env.NODE_ENV === 'development' && (
                <Button
                  size="sm"
                  colorScheme="pink"
                  variant="outline"
                  onClick={triggerEventCompletionCelebration}
                >
                  🎉 Test Celebration
                </Button>
              )}
            </VStack>
          </Collapse>
        </Box>
        {gpSplitModal}
        <FullHistoryModal
          isOpen={isFullHistoryOpen}
          onClose={onFullHistoryClose}
          teams={teams}
          activities={allActivities}
          loading={activitiesLoading}
          hasMore={hasMore}
          onLoadMore={handleLoadMore}
          useUtc={fullHistoryUtc}
          onUseUtcChange={setFullHistoryUtc}
          teamFilter={fullHistoryTeamFilter}
          onTeamFilterChange={setFullHistoryTeamFilter}
        />
      </>
    );
  }

  const hasUrgentItems = stats.pending > 0 || stats.teamsWithoutMembers > 0;

  const QuickStat = ({ label, value, icon, color, onClick, tooltip }) => (
    <Tooltip label={tooltip} hasArrow isDisabled={!tooltip}>
      <Box
        p={3}
        bg="gray.700"
        borderRadius="md"
        cursor={onClick ? 'pointer' : 'default'}
        onClick={onClick}
        transition="all 0.2s"
        _hover={onClick ? { transform: 'translateY(-2px)', shadow: 'md' } : {}}
        borderLeft="3px solid"
        borderLeftColor={color}
      >
        <HStack justify="space-between">
          <VStack align="start" spacing={0}>
            <Text fontSize="2xl" fontWeight="semibold" color="white">
              {value}
            </Text>
            <Text fontSize="xs" color="gray.300">
              {label}
            </Text>
          </VStack>
          <Icon as={icon} boxSize={5} color={color} />
        </HStack>
      </Box>
    </Tooltip>
  );

  return (
    <>
      <Box
        position="fixed"
        bottom={4}
        left={4}
        zIndex={1500}
        width={isMinimized ? 'auto' : isExpanded ? '350px' : '280px'}
        maxW="calc(100vw - 32px)"
        bg="gray.800"
        borderRadius="lg"
        boxShadow="2xl"
        border="2px solid"
        borderColor={hasUrgentItems ? 'orange.400' : 'orange.500'}
        transition="all 0.3s ease"
      >
        {/* Header */}
        <HStack
          p={3}
          bg={hasUrgentItems ? 'orange.500' : 'orange.600'}
          justify="space-between"
          cursor="pointer"
          onClick={() => setIsMinimized(!isMinimized)}
          _hover={{ opacity: 0.9 }}
        >
          <HStack spacing={2}>
            <Icon as={FaCog} color="white" />
            <Text fontWeight="semibold" color="white" fontSize="sm">
              Admin Panel
            </Text>
            {hasUrgentItems && !isMinimized && (
              <Badge colorScheme="red" fontSize="xs" variant="solid">
                {stats.pending > 0 ? `${stats.pending} pending` : 'Action needed'}
              </Badge>
            )}
          </HStack>

          <HStack spacing={1}>
            {!isMinimized && (
              <Tooltip
                label={isExpanded ? 'Show less details' : 'Show more details'}
                hasArrow
                placement="top"
              >
                <IconButton
                  icon={isExpanded ? <FaEyeSlash /> : <ViewIcon />}
                  size="xs"
                  variant="ghost"
                  color="white"
                  _hover={{ bg: 'whiteAlpha.200' }}
                  aria-label={isExpanded ? 'Collapse' : 'Expand'}
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsExpanded(!isExpanded);
                  }}
                />
              </Tooltip>
            )}
            <Tooltip
              label={isMinimized ? 'Expand panel' : 'Minimize panel'}
              hasArrow
              placement="top"
            >
              <IconButton
                icon={isMinimized ? <ChevronUpIcon /> : <ChevronDownIcon />}
                size="xs"
                variant="ghost"
                color="white"
                _hover={{ bg: 'whiteAlpha.200' }}
                aria-label={isMinimized ? 'Expand' : 'Minimize'}
                onClick={(e) => {
                  e.stopPropagation();
                  setIsMinimized(!isMinimized);
                }}
              />
            </Tooltip>
          </HStack>
        </HStack>

        {/* Content */}
        <Collapse in={!isMinimized} animateOpacity>
          <VStack p={3} spacing={3} align="stretch">
            {/* Quick Stats Grid */}
            <SimpleGrid columns={2} spacing={2}>
              <QuickStat
                label="Pending"
                value={stats.pending}
                icon={FaClipboardList}
                color={stats.pending > 0 ? 'orange.400' : 'green.400'}
                onClick={onNavigateToSubmissions}
                tooltip="Click to review submissions"
              />
              <QuickStat
                label="Active Teams"
                value={`${stats.activeTeams}/${stats.totalTeams}`}
                icon={FaUsers}
                color="blue.400"
                onClick={onNavigateToTeams}
                tooltip="Teams that have started playing"
              />
            </SimpleGrid>

            {/* Expanded Stats */}
            <Collapse in={isExpanded} animateOpacity>
              <VStack spacing={2} align="stretch">
                <Divider borderColor="gray.600" />

                {/* Member verification */}
                {stats.totalMembers > 0 && (
                  <Box p={2} bg="gray.700" borderRadius="md">
                    <Text fontSize="xs" fontWeight="semibold" color="gray.300" mb={2}>
                      MEMBER VERIFICATION
                    </Text>
                    <HStack justify="space-between" fontSize="xs">
                      <HStack>
                        <Icon as={FaUserCheck} color="green.400" boxSize={3} />
                        <Text color="white">Verified (site account)</Text>
                      </HStack>
                      <Text color="green.400" fontWeight="semibold">
                        {stats.verified}
                      </Text>
                    </HStack>
                    <HStack justify="space-between" fontSize="xs" mt={1}>
                      <HStack>
                        <Icon as={FaUserTimes} color="yellow.400" boxSize={3} />
                        <Text color="white">Unverified (Discord only)</Text>
                      </HStack>
                      <Text color="yellow.400" fontWeight="semibold">
                        {stats.unverified}
                      </Text>
                    </HStack>
                  </Box>
                )}

                {/* Leading team */}
                {stats.leadingTeam && (
                  <Box p={2} bg="gray.700" borderRadius="md">
                    <Text fontSize="xs" fontWeight="semibold" color="gray.300" mb={1}>
                      LEADING TEAM
                    </Text>
                    <HStack justify="space-between">
                      <HStack>
                        <Icon as={FaTrophy} color="yellow.400" boxSize={4} />
                        <Text fontSize="sm" fontWeight="semibold" color="white">
                          {stats.leadingTeam.teamName}
                        </Text>
                      </HStack>
                      <Badge colorScheme="green">
                        {((stats.leadingTeam.currentPot || 0) / 1000000).toFixed(1)}M GP
                      </Badge>
                    </HStack>
                  </Box>
                )}

                {/* Warnings */}
                {stats.teamsWithoutMembers > 0 && (
                  <Box
                    p={2}
                    bg="orange.900"
                    borderRadius="md"
                    borderLeft="3px solid"
                    borderLeftColor="orange.400"
                  >
                    <HStack>
                      <Icon as={FaExclamationTriangle} color="orange.400" boxSize={4} />
                      <VStack align="start" spacing={0}>
                        <Text fontSize="xs" fontWeight="semibold" color="white">
                          {stats.teamsWithoutMembers} team
                          {stats.teamsWithoutMembers !== 1 ? 's' : ''} without members
                        </Text>
                        <Text fontSize="xs" color="gray.300">
                          Players can't join these teams
                        </Text>
                      </VStack>
                    </HStack>
                  </Box>
                )}

                {stats.inactiveTeams > 0 && stats.inactiveTeams < stats.totalTeams && (
                  <Box
                    p={2}
                    bg="blue.900"
                    borderRadius="md"
                    borderLeft="3px solid"
                    borderLeftColor="blue.400"
                  >
                    <HStack>
                      <Icon as={FaChartLine} color="blue.400" boxSize={4} />
                      <VStack align="start" spacing={0}>
                        <Text fontSize="xs" fontWeight="semibold" color="white">
                          {stats.inactiveTeams} team{stats.inactiveTeams !== 1 ? 's' : ''} haven't
                          started
                        </Text>
                        <Text fontSize="xs" color="gray.300">
                          No completions yet
                        </Text>
                      </VStack>
                    </HStack>
                  </Box>
                )}
              </VStack>
            </Collapse>

            <Divider borderColor="gray.600" />

            {/* Quick Actions */}
            <HStack spacing={2} justify="center">
              <Menu placement="top-start">
                <MenuButton
                  size="sm"
                  variant="outline"
                  alignItems="center"
                  justifyContent="center"
                  display="flex"
                  color="gray.300"
                  borderColor="gray.500"
                  px={2}
                  py={1}
                  borderRadius="8px"
                  _hover={{ bg: 'gray.600' }}
                  aria-label="More actions"
                >
                  <SettingsIcon mr={2} />
                  Ref Tools
                </MenuButton>
                <MenuList bg="gray.700" borderColor="gray.600">
                  <MenuItem
                    as="a"
                    href="/gielinor-rush/guide"
                    target="_blank"
                    icon={<FaBook />}
                    color="white"
                    bg="gray.700"
                    _hover={{ bg: 'gray.600' }}
                  >
                    Event Guide
                  </MenuItem>
                  {onOpenLaunchFAQ && (
                    <MenuItem
                      icon={<FaQuestionCircle />}
                      color="white"
                      bg="gray.700"
                      onClick={onOpenLaunchFAQ}
                      _hover={{ bg: 'gray.600' }}
                    >
                      Participant FAQ
                    </MenuItem>
                  )}
                  <MenuItem
                    icon={<FaDiscord />}
                    color="white"
                    bg="gray.700"
                    onClick={onOpenDiscordSetup}
                    _hover={{ bg: 'gray.600' }}
                  >
                    Discord Setup
                  </MenuItem>
                  {event?.discordConfig?.guildId && (
                    <MenuItem
                      icon={<FaDiscord />}
                      color="white"
                      bg="gray.700"
                      onClick={handleOpenChannelCheck}
                      _hover={{ bg: 'gray.600' }}
                    >
                      Check Discord Channels
                    </MenuItem>
                  )}

                  {stats.unverified > 0 && (
                    <MenuItem
                      icon={<FaUserTimes />}
                      color="yellow.300"
                      bg="gray.700"
                      onClick={onUnverifiedOpen}
                      _hover={{ bg: 'gray.600' }}
                    >
                      Unverified Members ({stats.unverified})
                    </MenuItem>
                  )}

                  <MenuItem
                    icon={<FaBook />}
                    color="white"
                    bg="gray.700"
                    onClick={handleOpenFullHistory}
                    _hover={{ bg: 'gray.600' }}
                  >
                    Comprehensive Move History
                  </MenuItem>
                  <MenuItem
                    icon={<FaTrophy />}
                    color="white"
                    bg="gray.700"
                    onClick={onGpSplitOpen}
                    _hover={{ bg: 'gray.600' }}
                  >
                    GP Split Calculator
                  </MenuItem>
                  {isEventAdmin && (
                    <>
                      <MenuDivider borderColor="gray.600" />
                      <MenuGroup
                        title="Admin Only"
                        color="red.400"
                        fontSize="xs"
                        fontWeight="semibold"
                        textTransform="uppercase"
                        letterSpacing="wide"
                        mx={3}
                        mt={1}
                        mb={0}
                      />
                      <MenuItem
                        icon={<SettingsIcon />}
                        color="white"
                        bg="gray.700"
                        onClick={onOpenSettings}
                        _hover={{ bg: 'gray.600' }}
                      >
                        Event Settings
                      </MenuItem>
                      <MenuItem
                        icon={<FaUnlock />}
                        color="white"
                        bg="gray.700"
                        onClick={onUnlockHistoryOpen}
                        _hover={{ bg: 'gray.600' }}
                      >
                        Node Unlock History
                      </MenuItem>
                      <MenuItem
                        icon={<FaHistory />}
                        color="white"
                        bg="gray.700"
                        onClick={handleOpenMoveHistory}
                        _hover={{ bg: 'gray.600' }}
                      >
                        Rewrite History Tool
                      </MenuItem>
                      <MenuItem
                        icon={<FaKey />}
                        color="white"
                        bg="gray.700"
                        onClick={() => {
                          setLocallyRefunded(new Set());
                          onInnRefundOpen();
                        }}
                        _hover={{ bg: 'gray.600' }}
                      >
                        Refund Inn Purchase
                      </MenuItem>
                      <MenuItem
                        icon={<FaGift />}
                        color="white"
                        bg="gray.700"
                        onClick={() => {
                          setGrantBuffTeamId(teams[0]?.teamId ?? '');
                          onGrantBuffOpen();
                        }}
                        _hover={{ bg: 'gray.600' }}
                      >
                        Grant Team Buff
                      </MenuItem>
                    </>
                  )}
                </MenuList>
              </Menu>
            </HStack>
          </VStack>
        </Collapse>

        {/* Minimized state - show urgent indicator */}
        {isMinimized && hasUrgentItems && (
          <HStack p={2} justify="center" spacing={2}>
            {stats.pending > 0 && (
              <Tooltip label={`${stats.pending} pending submissions`} hasArrow>
                <Badge colorScheme="orange" variant="solid">
                  {stats.pending}
                </Badge>
              </Tooltip>
            )}
            {stats.teamsWithoutMembers > 0 && (
              <Tooltip label={`${stats.teamsWithoutMembers} teams without members`} hasArrow>
                <Icon as={FaExclamationTriangle} color="orange.400" boxSize={4} />
              </Tooltip>
            )}
          </HStack>
        )}
      </Box>

      <UnverifiedMembersModal
        isOpen={isUnverifiedOpen}
        onClose={onUnverifiedClose}
        groups={stats.unverifiedByTeam || []}
        count={stats.unverified}
      />

      <DiscordChannelCheckModal
        isOpen={isChannelCheckOpen}
        onClose={onChannelCheckClose}
        loading={channelCheckLoading}
        data={channelCheckData}
      />
      {/* Move History Modal */}
      <Modal
        isOpen={isMoveHistoryOpen}
        onClose={onMoveHistoryClose}
        scrollBehavior="inside"
        size="lg"
      >
        <ModalOverlay />
        <ModalContent bg="gray.800" color="white">
          <ModalHeader pb={2}>
            <HStack justify="space-between" align="center" mr={8}>
              <HStack spacing={2}>
                <Icon as={FaHistory} color="orange.400" />
                <Text>Rewrite History Tool</Text>
              </HStack>
              <HStack spacing={1}>
                <Button
                  size="xs"
                  variant={!rewriteHistoryUtc ? 'solid' : 'outline'}
                  colorScheme={!rewriteHistoryUtc ? 'orange' : 'gray'}
                  color={!rewriteHistoryUtc ? 'white' : 'gray.300'}
                  onClick={() => setRewriteHistoryUtc(false)}
                >
                  Local
                </Button>
                <Button
                  size="xs"
                  variant={rewriteHistoryUtc ? 'solid' : 'outline'}
                  colorScheme={rewriteHistoryUtc ? 'orange' : 'gray'}
                  color={rewriteHistoryUtc ? 'white' : 'gray.300'}
                  onClick={() => setRewriteHistoryUtc(true)}
                >
                  UTC
                </Button>
              </HStack>
            </HStack>
            <Text fontSize="xs" fontWeight="normal" color="gray.400" mt={1}>
              Completions grouped by team — most recent first, safe to Undo top-down. Click the
              "load more" button at the bottom to also see the "recomplete" section, which shows
              recently uncompleted nodes that can be quickly re-completed if undone by mistake.{' '}
              <strong>TREAD LIGHTLY</strong>.
            </Text>
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody pb={6}>
            {activitiesLoading && allActivities.length === 0 ? (
              <VStack py={6}>
                <Text color="gray.400" fontSize="sm">
                  Loading…
                </Text>
              </VStack>
            ) : (
              (() => {
                const completions = allActivities.filter((a) => a.type === 'node_completed');

                // Most recent CURRENTLY-COMPLETED activity per team — only that node is safe to undo
                // Excludes already-undone nodes so undoing one immediately promotes the next
                const mostRecentIdByTeam = {};
                completions
                  .filter((a) => {
                    const localKey = `${a.teamId}:${a.data?.nodeId}`;
                    if (locallyUncompleted.has(localKey)) return false;
                    const team = teams.find((t) => t.teamId === a.teamId);
                    return team?.completedNodes?.includes(a.data?.nodeId);
                  })
                  .forEach((a) => {
                    if (
                      !mostRecentIdByTeam[a.teamId] ||
                      new Date(a.timestamp) >
                        new Date(
                          completions.find((c) => c.id === mostRecentIdByTeam[a.teamId])
                            ?.timestamp ?? 0
                        )
                    ) {
                      mostRecentIdByTeam[a.teamId] = a.id;
                    }
                  });

                const ActivityRow = ({ a, showTeam = true }) => {
                  const team = teams.find((t) => t.teamId === a.teamId);
                  const ts = new Date(a.timestamp);
                  const timeStr = rewriteHistoryUtc
                    ? ts.toISOString().slice(0, 16).replace('T', ' ') + ' UTC'
                    : ts.toLocaleString(undefined, {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      });
                  const key = `${a.teamId}:${a.data?.nodeId}`;
                  const isSafeToUndo = mostRecentIdByTeam[a.teamId] === a.id;
                  const localKey = `${a.teamId}:${a.data?.nodeId}`;
                  const isCurrentlyCompleted =
                    !locallyUncompleted.has(localKey) &&
                    teams
                      .find((t) => t.teamId === a.teamId)
                      ?.completedNodes?.includes(a.data?.nodeId);
                  return (
                    <Box
                      key={a.id}
                      p={2}
                      bg="gray.700"
                      borderRadius="md"
                      borderLeft="3px solid"
                      borderLeftColor={
                        !isCurrentlyCompleted
                          ? 'gray.600'
                          : isSafeToUndo
                          ? 'green.500'
                          : 'orange.400'
                      }
                      opacity={!isCurrentlyCompleted ? 0.5 : 1}
                    >
                      <HStack justify="space-between" spacing={2}>
                        <VStack align="start" spacing={0} flex={1} minW={0}>
                          <Text fontSize="sm" fontWeight="medium" noOfLines={1}>
                            {a.data?.nodeTitle ?? a.data?.nodeId}
                          </Text>
                          {showTeam && (
                            <HStack spacing={1}>
                              <Icon as={FaUsers} boxSize={3} color="gray.400" />
                              <Text fontSize="xs" color="gray.400">
                                {team?.teamName ?? a.teamId}
                              </Text>
                            </HStack>
                          )}
                        </VStack>
                        <HStack spacing={2} flexShrink={0}>
                          <Text fontSize="xs" color="gray.500">
                            {timeStr}
                          </Text>

                          <Tooltip
                            label={
                              !isCurrentlyCompleted
                                ? 'Already uncompleted'
                                : isSafeToUndo
                                ? 'Safe — most recent completion for this team'
                                : 'Caution: later completions exist for this team'
                            }
                            hasArrow
                            placement="top"
                          >
                            <Button
                              size="xs"
                              colorScheme={
                                !isCurrentlyCompleted ? 'gray' : isSafeToUndo ? 'green' : 'orange'
                              }
                              variant={isSafeToUndo ? 'solid' : 'outline'}
                              isLoading={uncomletingId === key}
                              isDisabled={!!uncomletingId || !isCurrentlyCompleted}
                              onClick={() => handleUncomplete(a.teamId, a.data?.nodeId)}
                            >
                              Undo
                            </Button>
                          </Tooltip>
                        </HStack>
                      </HStack>
                    </Box>
                  );
                };

                const byTeam = {};
                completions.forEach((a) => {
                  if (!byTeam[a.teamId]) byTeam[a.teamId] = [];
                  byTeam[a.teamId].push(a);
                });
                // Sort each team's completions newest→oldest so Undo from top is safe (undo leaf nodes first)
                Object.values(byTeam).forEach((arr) =>
                  arr.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
                );
                // Sort teams by their most recent completion (most active first)
                const sortedTeamIds = Object.keys(byTeam).sort(
                  (a, b) => new Date(byTeam[b][0].timestamp) - new Date(byTeam[a][0].timestamp)
                );

                return (
                  <VStack align="stretch" spacing={4}>
                    {sortedTeamIds.map((teamId) => {
                      const team = teams.find((t) => t.teamId === teamId);
                      return (
                        <Box key={teamId}>
                          <HStack mb={2} spacing={2}>
                            <Icon as={FaUsers} color="orange.400" boxSize={3} />
                            <Text
                              fontSize="xs"
                              fontWeight="semibold"
                              color="orange.300"
                              textTransform="uppercase"
                              letterSpacing="wide"
                            >
                              {team?.teamName ?? teamId}
                            </Text>
                            <Badge colorScheme="orange" fontSize="xs" variant="subtle">
                              {byTeam[teamId].length} nodes
                            </Badge>
                          </HStack>
                          <VStack align="stretch" spacing={1}>
                            {byTeam[teamId].map((a) => (
                              <ActivityRow key={a.id} a={a} showTeam={false} />
                            ))}
                          </VStack>
                        </Box>
                      );
                    })}
                    {completions.length === 0 && (
                      <Text color="gray.500" fontSize="sm" textAlign="center" py={4}>
                        No completions yet
                      </Text>
                    )}
                    {hasMore && (
                      <Button
                        size="sm"
                        variant="outline"
                        colorScheme="gray"
                        color="grey.300"
                        isLoading={activitiesLoading}
                        onClick={handleLoadMore}
                        mt={2}
                      >
                        Load older entries
                      </Button>
                    )}
                  </VStack>
                );
              })()
            )}

            {/* ── Uncomplete History ── */}
            {(() => {
              // Find node_completed activities whose nodeId is no longer in the team's completedNodes
              const seen = new Set();
              const uncompleted = allActivities
                .filter((a) => a.type === 'node_completed')
                .filter((a) => {
                  const key = `${a.teamId}:${a.data?.nodeId}`;
                  if (seen.has(key)) return false;
                  seen.add(key);
                  if (locallyReCompleted.has(key)) return false;
                  const team = teams.find((t) => t.teamId === a.teamId);
                  return !team?.completedNodes?.includes(a.data?.nodeId);
                });

              if (uncompleted.length === 0) return null;

              return (
                <>
                  <Divider borderColor="gray.600" mt={4} mb={3} />
                  <Text
                    fontSize="xs"
                    fontWeight="semibold"
                    color="yellow.300"
                    textTransform="uppercase"
                    letterSpacing="wide"
                    mb={2}
                  >
                    Uncomplete History — nodes that were completed then undone
                  </Text>
                  <Text fontSize="xs" color="gray.500" mb={3}>
                    Re-complete silently: fixes game state only — no rewards granted, no
                    notifications sent.
                  </Text>
                  <VStack align="stretch" spacing={1}>
                    {uncompleted.map((a) => {
                      const team = teams.find((t) => t.teamId === a.teamId);
                      const ts = new Date(a.timestamp);
                      const timeStr = ts.toLocaleString(undefined, {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      });
                      const key = `${a.teamId}:${a.data?.nodeId}`;
                      return (
                        <Box
                          key={key}
                          p={2}
                          bg="gray.700"
                          borderRadius="md"
                          borderLeft="3px solid"
                          borderLeftColor="yellow.500"
                        >
                          <HStack justify="space-between" spacing={2}>
                            <VStack align="start" spacing={0} flex={1} minW={0}>
                              <Text fontSize="sm" fontWeight="medium" noOfLines={1}>
                                {a.data?.nodeTitle ?? a.data?.nodeId}
                              </Text>
                              <HStack spacing={1}>
                                <Icon as={FaUsers} boxSize={3} color="gray.400" />
                                <Text fontSize="xs" color="gray.400">
                                  {team?.teamName ?? a.teamId}
                                </Text>
                                <Text fontSize="xs" color="gray.600">
                                  ·
                                </Text>
                                <Text fontSize="xs" color="gray.500">
                                  originally {timeStr}
                                </Text>
                              </HStack>
                            </VStack>
                            <Button
                              size="xs"
                              colorScheme="yellow"
                              variant="solid"
                              isLoading={reCompletingId === key}
                              isDisabled={!!reCompletingId || !!uncomletingId}
                              onClick={() => handleSilentReComplete(a.teamId, a.data?.nodeId)}
                            >
                              Re-complete
                            </Button>
                          </HStack>
                        </Box>
                      );
                    })}
                  </VStack>
                </>
              );
            })()}
          </ModalBody>
        </ModalContent>
      </Modal>

      <FullHistoryModal
        isOpen={isFullHistoryOpen}
        onClose={onFullHistoryClose}
        teams={teams}
        activities={allActivities}
        loading={activitiesLoading}
        hasMore={hasMore}
        onLoadMore={handleLoadMore}
        useUtc={fullHistoryUtc}
        onUseUtcChange={setFullHistoryUtc}
        teamFilter={fullHistoryTeamFilter}
        onTeamFilterChange={setFullHistoryTeamFilter}
      />

      <UnlockHistoryModal
        isOpen={isUnlockHistoryOpen}
        onClose={onUnlockHistoryClose}
        event={event}
        teams={teams}
        useUtc={unlockTimeUtc}
        onUseUtcChange={setUnlockTimeUtc}
      />

      {gpSplitModal}

      <InnRefundModal
        isOpen={isInnRefundOpen}
        onClose={onInnRefundClose}
        event={event}
        teams={teams}
        locallyRefunded={locallyRefunded}
        refundingInn={refundingInn}
        onRefund={handleRefundInn}
      />

      <GrantTeamBuffModal
        isOpen={isGrantBuffOpen}
        onClose={onGrantBuffClose}
        eventId={event.eventId}
        teams={teams}
        onUpdate={onRefreshEvent}
        selectedTeamId={grantBuffTeamId}
        onSelectedTeamChange={setGrantBuffTeamId}
      />

    </>
  );
};

export default AdminQuickActionsPanel;
