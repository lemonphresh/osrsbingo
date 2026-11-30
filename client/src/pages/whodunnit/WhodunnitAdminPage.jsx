import React, { useMemo, useState } from 'react';
import { Navigate, Link as RouterLink } from 'react-router-dom';
import { useQuery } from '@apollo/client';
import {
  Box,
  VStack,
  HStack,
  Text,
  Spinner,
  Center,
  SimpleGrid,
  Input,
  InputGroup,
  InputLeftElement,
  Avatar,
  Tooltip,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
} from '@chakra-ui/react';
import { SearchIcon } from '@chakra-ui/icons';
import {
  GET_ALL_WHODUNNIT_CAMPAIGNS,
  GET_WHODUNNIT_STORY,
  ETERNAL_GEMS_GUILD_ID,
} from '../../graphql/whodunnitOperations';
import { getNode } from '../../utils/whodunnit/storyEngine';
import { discordAvatarUrl, memberName } from '../../utils/whodunnit/discordAvatar';
import WhodunnitDesk from '../../organisms/whodunnit/WhodunnitDesk';
import { WD_COLORS, WD_FONTS, PAPER_CARD_SX } from '../../organisms/whodunnit/whodunnitTheme';
import { useAuth } from '../../providers/AuthProvider';
import { useLoginUrl } from '../../utils/loginRedirect';
import usePageTitle from '../../hooks/usePageTitle';

// Site-admin ledger of every Whodunnit case: summary stats, filter/search,
// and one row per case with team, progress, timing, and hints.

const KICKER_SX = {
  fontFamily: WD_FONTS.typewriter,
  fontSize: '10px',
  letterSpacing: '0.3em',
  textTransform: 'uppercase',
};

function formatDuration(seconds) {
  if (seconds == null || Number.isNaN(seconds)) return '-';
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

function timeAgo(iso) {
  if (!iso) return '-';
  const s = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

function caseStats(c, story, totalChapters) {
  const node = getNode(story, c.currentNodeId);
  const completedChapters = new Set(
    (c.nodeProgress || [])
      .filter((p) => p.endedAt && getNode(story, p.nodeId)?.index)
      .map((p) => p.nodeId),
  ).size;
  const hints = (c.nodeProgress || []).reduce((sum, p) => sum + (p.hintUsedClueIds?.length || 0), 0);
  const isComplete = c.status === 'COMPLETE';
  const durationSeconds = isComplete
    ? c.totalDurationSeconds
    : Math.floor((Date.now() - new Date(c.createdAt).getTime()) / 1000);
  const pct = isComplete ? 100 : totalChapters ? Math.round((completedChapters / totalChapters) * 100) : 0;
  return { node, completedChapters, hints, isComplete, durationSeconds, pct };
}

function StatCard({ label, value, sub }) {
  return (
    <Box sx={PAPER_CARD_SX} px={5} py={4}>
      <Text sx={KICKER_SX} color={WD_COLORS.inkPencil} mb={1}>
        {label}
      </Text>
      <Text fontFamily={WD_FONTS.heading} fontStyle="italic" fontSize="3xl" color={WD_COLORS.ink} lineHeight="1">
        {value}
      </Text>
      {sub && (
        <Text fontFamily={WD_FONTS.typewriter} fontSize="xs" color={WD_COLORS.inkFaded} mt={1.5}>
          {sub}
        </Text>
      )}
    </Box>
  );
}

// EG members get a teal ring and a small gem marker. inEternalGems is
// true / false / null (null = couldn't check, e.g. no Discord linked).
const EG_TEAL = '#2bb3a3';

function egLabel(m) {
  if (m.inEternalGems === true) return 'in Eternal Gems';
  if (m.inEternalGems === false) return 'not in Eternal Gems';
  return "Eternal Gems membership unknown";
}

function TeamStack({ members }) {
  const list = members || [];
  const egCount = list.filter((m) => m.inEternalGems === true).length;
  return (
    <VStack align="flex-start" spacing={1}>
      <HStack spacing={0}>
        {list.map((m, i) => {
          const name = memberName(m);
          const src = discordAvatarUrl(m.user, 32);
          const eg = m.inEternalGems === true;
          return (
            <Tooltip
              key={m.id || m.userId}
              label={`${name}${m.isCreator ? ' (opened the case)' : ''} · ${egLabel(m)}`}
              hasArrow
            >
              <Box position="relative" ml={i === 0 ? 0 : '-8px'} zIndex={10 - i}>
                <Avatar
                  src={src}
                  name={name}
                  boxSize="26px"
                  fontSize="9px"
                  bg={src ? WD_COLORS.desk : '#5865F2'}
                  color="white"
                  border="2px solid"
                  borderColor={eg ? EG_TEAL : WD_COLORS.paper}
                />
                {eg && (
                  <Box
                    position="absolute"
                    right="-3px"
                    bottom="-3px"
                    w="11px"
                    h="11px"
                    bg={EG_TEAL}
                    border="2px solid"
                    borderColor={WD_COLORS.paper}
                    transform="rotate(45deg)"
                    borderRadius="2px"
                  />
                )}
              </Box>
            </Tooltip>
          );
        })}
      </HStack>
      <Text fontFamily={WD_FONTS.typewriter} fontSize="2xs" color={egCount ? '#1d7d72' : WD_COLORS.inkPencil}>
        {egCount} of {list.length} in EG
      </Text>
    </VStack>
  );
}

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'ACTIVE', label: 'Active' },
  { key: 'COMPLETE', label: 'Solved' },
];

// Presentational ledger, exported separately from the data-fetching page.
export function AdminLedger({ campaigns, story }) {
  const [filter, setFilter] = useState('all');
  const [egOnly, setEgOnly] = useState(false);
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();

  const totalChapters = useMemo(
    () => Math.max(0, ...Object.values(story?.nodes || {}).map((n) => n.index || 0)),
    [story],
  );

  // "EG only": cases with at least one detective confirmed in Eternal Gems.
  // Stats, tab counts, and the table all follow this toggle.
  const scopedCampaigns = useMemo(
    () =>
      egOnly
        ? campaigns.filter((c) => (c.members || []).some((m) => m.inEternalGems === true))
        : campaigns,
    [campaigns, egOnly],
  );
  const egCaseCount = useMemo(
    () => campaigns.filter((c) => (c.members || []).some((m) => m.inEternalGems === true)).length,
    [campaigns],
  );

  const rows = useMemo(
    () => scopedCampaigns.map((c) => ({ c, s: caseStats(c, story, totalChapters) })),
    [scopedCampaigns, story, totalChapters],
  );

  const active = rows.filter(({ c }) => c.status === 'ACTIVE');
  const solved = rows.filter(({ c }) => c.status === 'COMPLETE');
  const players = new Set(scopedCampaigns.flatMap((c) => (c.members || []).map((m) => String(m.userId)))).size;
  const solvedDurations = solved.map(({ s }) => s.durationSeconds).filter((x) => x != null);
  const avgSolve = solvedDurations.length
    ? solvedDurations.reduce((a, b) => a + b, 0) / solvedDurations.length
    : null;
  const totalHints = rows.reduce((sum, { s }) => sum + s.hints, 0);
  // Unique detectives, and how many of them are confirmed in Eternal Gems.
  const egByUser = new Map();
  for (const c of scopedCampaigns) {
    for (const mem of c.members || []) {
      const prev = egByUser.get(String(mem.userId));
      if (prev !== true) egByUser.set(String(mem.userId), mem.inEternalGems);
    }
  }
  const egPlayers = [...egByUser.values()].filter((v) => v === true).length;
  const egUnknown = [...egByUser.values()].filter((v) => v == null).length;

  const visible = rows.filter(({ c }) => {
    if (filter !== 'all' && c.status !== filter) return false;
    if (!q) return true;
    const bag = [
      c.agencyName,
      c.campaignId,
      c.primeSuspect,
      ...(c.members || []).map((m) => memberName(m)),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return bag.includes(q);
  });

  return (
    <Box maxW="1300px" mx="auto" px={{ base: 4, md: 5 }} py={{ base: 8, md: 10 }}>
      <VStack align="stretch" spacing={6}>
        {/* Title row */}
        <HStack justify="space-between" align="flex-end" flexWrap="wrap" gap={4}>
          <Box>
            <Text sx={KICKER_SX} color={WD_COLORS.waxHighlight} mb={2}>
              Administrator&apos;s ledger
            </Text>
            <Text
              as="h1"
              fontFamily={WD_FONTS.heading}
              fontStyle="italic"
              fontSize={{ base: '3xl', md: '5xl' }}
              color={WD_COLORS.paper}
              lineHeight="1"
            >
              All Case Files
            </Text>
          </Box>
          <RouterLink to="/whodunnit/answer-key">
            <Box
              as="span"
              display="inline-flex"
              alignItems="center"
              gap={2}
              px={4}
              py={2}
              bg={WD_COLORS.wax}
              color={WD_COLORS.paper}
              borderRadius="4px"
              fontFamily={WD_FONTS.typewriter}
              fontSize="sm"
              letterSpacing="0.05em"
              boxShadow="0 2px 0 rgba(0,0,0,0.35)"
              _hover={{ bg: WD_COLORS.waxHighlight }}
            >
              Open the answer key →
            </Box>
          </RouterLink>
        </HStack>

        {/* Summary */}
        <SimpleGrid columns={{ base: 2, md: 6 }} spacing={4}>
          <StatCard label={egOnly ? 'EG cases' : 'Cases'} value={rows.length} sub={`${players} detectives`} />
          <StatCard label="Active" value={active.length} />
          <StatCard label="Solved" value={solved.length} />
          <StatCard label="Avg solve time" value={formatDuration(avgSolve)} sub={solved.length ? `across ${solved.length} solved` : 'none solved yet'} />
          <StatCard label="Hints used" value={totalHints} sub={rows.length ? `${(totalHints / rows.length).toFixed(1)} per case` : null} />
          <StatCard
            label="In Eternal Gems"
            value={egPlayers}
            sub={`of ${players} detectives${egUnknown ? ` · ${egUnknown} unknown` : ''}`}
          />
        </SimpleGrid>

        {/* Filters */}
        <HStack spacing={4} flexWrap="wrap">
          <HStack spacing={1} bg="rgba(0,0,0,0.3)" p={1} borderRadius="4px" border="1px solid" borderColor="rgba(201, 160, 76, 0.25)">
            {FILTERS.map((f) => {
              const count = f.key === 'all' ? rows.length : f.key === 'ACTIVE' ? active.length : solved.length;
              const on = filter === f.key;
              return (
                <Box
                  key={f.key}
                  as="button"
                  type="button"
                  onClick={() => setFilter(f.key)}
                  px={3}
                  py={1.5}
                  borderRadius="3px"
                  bg={on ? WD_COLORS.paper : 'transparent'}
                  color={on ? WD_COLORS.ink : WD_COLORS.brassLight}
                  fontFamily={WD_FONTS.typewriter}
                  fontSize="sm"
                  _hover={on ? undefined : { bg: 'rgba(201, 160, 76, 0.12)' }}
                >
                  {f.label} ({count})
                </Box>
              );
            })}
          </HStack>
          <Tooltip label="Cases with at least one detective in Eternal Gems" hasArrow openDelay={200}>
            <Box
              as="button"
              type="button"
              onClick={() => setEgOnly((v) => !v)}
              aria-pressed={egOnly}
              display="inline-flex"
              alignItems="center"
              gap={2}
              px={3}
              py={1.5}
              borderRadius="4px"
              border="1px solid"
              borderColor={egOnly ? EG_TEAL : 'rgba(201, 160, 76, 0.35)'}
              bg={egOnly ? 'rgba(43, 179, 163, 0.18)' : 'rgba(0,0,0,0.3)'}
              color={egOnly ? '#8fe3d8' : WD_COLORS.brassLight}
              fontFamily={WD_FONTS.typewriter}
              fontSize="sm"
              _hover={{ borderColor: EG_TEAL }}
            >
              <Box w="9px" h="9px" bg={egOnly ? EG_TEAL : 'transparent'} border="1.5px solid" borderColor={EG_TEAL} transform="rotate(45deg)" borderRadius="1px" />
              EG only ({egCaseCount})
            </Box>
          </Tooltip>
          <InputGroup maxW={{ base: '100%', md: '340px' }} size="sm">
            <InputLeftElement pointerEvents="none">
              <SearchIcon color={WD_COLORS.inkPencil} />
            </InputLeftElement>
            <Input
              placeholder="Search agency, detective, suspect..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              bg={WD_COLORS.paper}
              color={WD_COLORS.ink}
              borderColor={WD_COLORS.paperShadow}
              borderRadius="4px"
              fontFamily={WD_FONTS.typewriter}
              _placeholder={{ color: WD_COLORS.inkPencil, fontStyle: 'italic' }}
              _focus={{ borderColor: WD_COLORS.wax, boxShadow: `0 0 0 1px ${WD_COLORS.wax}` }}
            />
          </InputGroup>
        </HStack>

        {/* Ledger */}
        <Box sx={PAPER_CARD_SX} overflowX="auto" p={0}>
          {visible.length === 0 ? (
            <Text fontFamily={WD_FONTS.hand} fontSize="2xl" color={WD_COLORS.inkFaded} textAlign="center" py={12}>
              {campaigns.length === 0
                ? 'No cases opened yet.'
                : egOnly && egCaseCount === 0
                  ? 'No cases with Eternal Gems detectives yet.'
                  : 'No cases match.'}
            </Text>
          ) : (
            <Table size="sm" variant="unstyled" minW="980px">
              <Thead>
                <Tr borderBottom="2px solid" borderColor={WD_COLORS.paperShadow}>
                  {['Agency', 'Team', 'Status', 'Progress', 'Route', 'Time', 'Hints', 'Prime suspect', 'Last activity'].map(
                    (h) => (
                      <Th
                        key={h}
                        sx={KICKER_SX}
                        fontWeight="normal"
                        color={WD_COLORS.inkPencil}
                        py={3}
                        px={4}
                        whiteSpace="nowrap"
                      >
                        {h}
                      </Th>
                    ),
                  )}
                </Tr>
              </Thead>
              <Tbody>
                {visible.map(({ c, s }) => (
                  <Tr
                    key={c.id}
                    borderBottom="1px dashed"
                    borderColor={WD_COLORS.paperShadow}
                    _last={{ borderBottom: 'none' }}
                    _hover={{ bg: 'rgba(0,0,0,0.03)' }}
                  >
                    <Td px={4} py={3} minW="180px" maxW="240px">
                      <RouterLink
                        to={
                          s.isComplete
                            ? `/whodunnit/campaign/${c.campaignId}/complete`
                            : `/whodunnit/campaign/${c.campaignId}`
                        }
                      >
                        <Text
                          fontFamily={WD_FONTS.heading}
                          fontStyle="italic"
                          fontSize="md"
                          color={WD_COLORS.ink}
                          noOfLines={1}
                          _hover={{ color: WD_COLORS.wax, textDecoration: 'underline' }}
                        >
                          {c.agencyName && c.agencyName !== 'Untitled Case' ? c.agencyName : 'Unnamed agency'}
                        </Text>
                      </RouterLink>
                      <Text fontFamily={WD_FONTS.typewriter} fontSize="2xs" color={WD_COLORS.inkPencil}>
                        opened {new Date(c.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                      </Text>
                    </Td>
                    <Td px={4} py={3}>
                      <TeamStack members={c.members} />
                    </Td>
                    <Td px={4} py={3}>
                      <Box
                        display="inline-block"
                        px={2}
                        py={0.5}
                        border="2px solid"
                        borderColor={s.isComplete ? WD_COLORS.fountain : WD_COLORS.wax}
                        color={s.isComplete ? WD_COLORS.fountain : WD_COLORS.wax}
                        borderRadius="2px"
                        fontFamily={WD_FONTS.typewriter}
                        fontSize="2xs"
                        letterSpacing="0.15em"
                        transform="rotate(-3deg)"
                      >
                        {s.isComplete ? 'SOLVED' : 'ACTIVE'}
                      </Box>
                    </Td>
                    <Td px={4} py={3} minW="170px">
                      <Text fontFamily={WD_FONTS.typewriter} fontSize="xs" color={WD_COLORS.ink} noOfLines={1}>
                        {s.isComplete
                          ? 'Case closed'
                          : s.node?.index != null
                            ? `Ch. ${s.node.index} · ${s.node.title}`
                            : s.node?.title || c.currentNodeId}
                      </Text>
                      <Box h="4px" bg="rgba(0,0,0,0.1)" borderRadius="full" mt={1.5} overflow="hidden">
                        <Box
                          h="100%"
                          w={`${s.pct}%`}
                          bg={s.isComplete ? WD_COLORS.fountain : WD_COLORS.brass}
                          borderRadius="full"
                        />
                      </Box>
                    </Td>
                    <Td px={4} py={3} fontFamily={WD_FONTS.typewriter} fontSize="xs" color={WD_COLORS.inkFaded} whiteSpace="nowrap">
                      {c.choiceAPath || c.choiceBPath
                        ? [c.choiceAPath, c.choiceBPath].filter(Boolean).join(' · ')
                        : '-'}
                    </Td>
                    <Td px={4} py={3} fontFamily={WD_FONTS.typewriter} fontSize="sm" color={WD_COLORS.ink} whiteSpace="nowrap">
                      {formatDuration(s.durationSeconds)}
                    </Td>
                    <Td px={4} py={3} fontFamily={WD_FONTS.typewriter} fontSize="sm" color={s.hints ? WD_COLORS.brassDeep : WD_COLORS.inkPencil}>
                      {s.hints}
                    </Td>
                    <Td px={4} py={3} maxW="180px">
                      <Text fontFamily={WD_FONTS.hand} fontSize="lg" color={WD_COLORS.wax} lineHeight="1.1" noOfLines={1} title={c.primeSuspect || ''}>
                        {c.primeSuspect || <Text as="span" color={WD_COLORS.inkPencil}>-</Text>}
                      </Text>
                    </Td>
                    <Td px={4} py={3} fontFamily={WD_FONTS.typewriter} fontSize="xs" color={WD_COLORS.inkFaded} whiteSpace="nowrap">
                      {timeAgo(c.updatedAt || c.createdAt)}
                    </Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
          )}
        </Box>
      </VStack>
    </Box>
  );
}

const WhodunnitAdminPage = () => {
  const { user } = useAuth();
  const loginUrl = useLoginUrl();
  usePageTitle('Whodunnit Admin');
  const { data, loading } = useQuery(GET_ALL_WHODUNNIT_CAMPAIGNS, {
    variables: { egGuildId: ETERNAL_GEMS_GUILD_ID },
    skip: !user?.admin,
    fetchPolicy: 'cache-and-network',
  });
  const { data: storyData } = useQuery(GET_WHODUNNIT_STORY, { skip: !user?.admin });

  if (!user) return <Navigate to={loginUrl} />;
  if (!user.admin) return <Navigate to="/" />;

  const campaigns = data?.allWhodunnitCampaigns || [];
  const story = storyData?.whodunnitStory;

  return (
    <WhodunnitDesk>
      {loading && !data ? (
        <Center py={20}>
          <Spinner color={WD_COLORS.brassLight} />
        </Center>
      ) : (
        <AdminLedger campaigns={campaigns} story={story} />
      )}
    </WhodunnitDesk>
  );
};

export default WhodunnitAdminPage;
