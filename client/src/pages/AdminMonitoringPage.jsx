import React, { useMemo, useState } from 'react';
import {
  Box,
  Button,
  ButtonGroup,
  Collapse,
  Flex,
  Heading,
  HStack,
  Input,
  Select,
  SimpleGrid,
  Spinner,
  Tab,
  Table,
  TabList,
  TabPanel,
  TabPanels,
  Tabs,
  Tbody,
  Td,
  Text,
  Th,
  Thead,
  Tr,
  VStack,
} from '@chakra-ui/react';
import { useMutation, useQuery } from '@apollo/client';
import { formatDistanceToNow, format } from 'date-fns';
import {
  Area,
  Line,
  LineChart,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import Chip from '../atoms/Chip';
import HubButton from '../atoms/HubButton';
import usePageTitle from '../hooks/usePageTitle';
import { useToastContext } from '../providers/ToastProvider';
import {
  DELETE_MONITOR_ISSUE,
  GET_MONITOR_ISSUES,
  GET_MONITOR_OVERVIEW,
  GET_MONITOR_SUPPORT_FUNNEL,
  GET_MONITOR_KOFI_TIPS,
  SET_KOFI_TIP_HIDDEN,
  ADD_MANUAL_TIP,
  DELETE_MANUAL_TIP,
  RESOLVE_MONITOR_ISSUE,
} from '../graphql/monitoringOperations';

// ── Chart tokens ─────────────────────────────────────────────────────────
// Dark-surface categorical palette, validated (lightness, chroma, CVD,
// normal-vision, 3:1 contrast) against the card surface below. Slots are
// assigned in this fixed order and never cycled.
const SURFACE = '#1A202C'; // chakra gray.800
const GRID = 'rgba(255,255,255,0.08)';
const AXIS_TEXT = '#A0AEC0'; // gray.400
const TEXT = '#EDF2F7'; // gray.100
const SERIES = ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef'];

const CONTENT_SERIES = [
  { key: 'boards', label: 'Bingo boards' },
  { key: 'grEvents', label: 'Gielinor Rush' },
  { key: 'cfEvents', label: 'Champion Forge' },
  { key: 'bsEvents', label: 'Battleship' },
  { key: 'draftRooms', label: 'Draft rooms' },
  { key: 'groupDashboards', label: 'Group dashboards' },
  { key: 'whodunnitCases', label: 'Whodunnit cases' },
].map((s, i) => ({ ...s, color: SERIES[i] }));

const ISSUE_SERIES = [
  { key: 'serverErrors', label: 'Server errors' },
  { key: 'clientErrors', label: 'Browser errors' },
  { key: 'slowRequests', label: 'Slow requests' },
].map((s, i) => ({ ...s, color: SERIES[i] }));

const SOURCE_LABEL = { server: 'Server', client: 'Browser', slow: 'Slow' };
const SOURCE_COLOR = { server: SERIES[0], client: SERIES[1], slow: SERIES[2] };

const RANGES = [7, 30, 90];

const shortDay = (day) => format(new Date(`${day}T00:00:00Z`), 'MMM d');
const fmt = (n) => (n ?? 0).toLocaleString();

// ── Building blocks ──────────────────────────────────────────────────────

const Card = ({ children, ...rest }) => (
  <Box
    bg={SURFACE}
    border="1px solid"
    borderColor="whiteAlpha.100"
    borderRadius="12px"
    p={[4, 5]}
    {...rest}
  >
    {children}
  </Box>
);

const StatTile = ({ label, value, hint }) => (
  <Card py={4}>
    <Text fontSize="xs" color="gray.400" textTransform="uppercase" letterSpacing="0.06em">
      {label}
    </Text>
    <Text fontSize="2xl" fontWeight="bold" color={TEXT} mt={1} lineHeight="1.2">
      {fmt(value)}
    </Text>
    {hint && (
      <Text fontSize="xs" color="gray.500" mt={1}>
        {hint}
      </Text>
    )}
  </Card>
);

const ChartTooltip = ({ active, payload, label, series }) => {
  if (!active || !payload?.length) return null;
  const byKey = new Map(payload.map((p) => [p.dataKey, p.value]));
  const rows = series.filter((s) => byKey.has(s.key));
  const total = rows.reduce((sum, s) => sum + (byKey.get(s.key) || 0), 0);
  return (
    <Box
      bg="gray.900"
      border="1px solid"
      borderColor="whiteAlpha.200"
      borderRadius="8px"
      px={3}
      py={2}
      fontSize="xs"
      color={TEXT}
      boxShadow="lg"
      minW="150px"
    >
      <Text fontWeight="semibold" mb={1}>
        {shortDay(label)}
      </Text>
      {rows.map((s) => (
        <Flex key={s.key} justify="space-between" gap={4}>
          <HStack spacing={2}>
            <Box w="8px" h="8px" borderRadius="2px" bg={s.color} />
            <Text>{s.label}</Text>
          </HStack>
          <Text fontWeight="semibold">{fmt(byKey.get(s.key))}</Text>
        </Flex>
      ))}
      {rows.length > 1 && (
        <Flex justify="space-between" mt={1} pt={1} borderTop="1px solid" borderColor="whiteAlpha.200">
          <Text color="gray.400">Total</Text>
          <Text fontWeight="semibold">{fmt(total)}</Text>
        </Flex>
      )}
    </Box>
  );
};

const LegendRow = ({ series }) => (
  <Flex wrap="wrap" gap={3} justify="center" mt={2}>
    {series.map((s) => (
      <HStack key={s.key} spacing={1.5}>
        <Box w="10px" h="10px" borderRadius="3px" bg={s.color} />
        <Text fontSize="xs" color="gray.300">
          {s.label}
        </Text>
      </HStack>
    ))}
  </Flex>
);

// Every chart can flip to a plain table, so the numbers are never color-only.
const DataTable = ({ data, series }) => (
  <Box maxH="260px" overflowY="auto">
    <Table size="sm" variant="unstyled">
      <Thead position="sticky" top={0} bg={SURFACE}>
        <Tr>
          <Th color="gray.400" px={2}>
            Day
          </Th>
          {series.map((s) => (
            <Th key={s.key} color="gray.400" px={2} isNumeric>
              {s.label}
            </Th>
          ))}
        </Tr>
      </Thead>
      <Tbody>
        {[...data].reverse().map((row) => (
          <Tr key={row.day} _hover={{ bg: 'whiteAlpha.50' }}>
            <Td px={2} color="gray.300">
              {shortDay(row.day)}
            </Td>
            {series.map((s) => (
              <Td key={s.key} px={2} isNumeric color={TEXT}>
                {fmt(row[s.key])}
              </Td>
            ))}
          </Tr>
        ))}
      </Tbody>
    </Table>
  </Box>
);

const ChartCard = ({ title, subtitle, data, series, children }) => {
  const [showTable, setShowTable] = useState(false);
  return (
    <Card>
      <Flex justify="space-between" align="start" mb={3} gap={2}>
        <Box>
          <Text fontWeight="semibold" color={TEXT}>
            {title}
          </Text>
          {subtitle && (
            <Text fontSize="xs" color="gray.500">
              {subtitle}
            </Text>
          )}
        </Box>
        <Button
          size="xs"
          variant="ghost"
          colorScheme="purple"
          onClick={() => setShowTable((v) => !v)}
          flexShrink={0}
        >
          {showTable ? 'Chart' : 'Table'}
        </Button>
      </Flex>
      {showTable ? <DataTable data={data} series={series} /> : children}
    </Card>
  );
};

const axisProps = {
  tick: { fill: AXIS_TEXT, fontSize: 11 },
  tickLine: false,
  axisLine: false,
};

const TrendChart = ({ data, series }) => {
  const s = series[0];
  const gradId = `grad-${s.key}`;
  return (
    <Box h="200px">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 4, right: 4, left: -16, bottom: 0 }}>
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={s.color} stopOpacity={0.28} />
              <stop offset="100%" stopColor={s.color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey="day" tickFormatter={shortDay} minTickGap={24} {...axisProps} />
          <YAxis allowDecimals={false} width={44} {...axisProps} />
          <Tooltip
            content={<ChartTooltip series={series} />}
            cursor={{ stroke: 'rgba(255,255,255,0.25)', strokeWidth: 1 }}
          />
          <Area
            type="monotone"
            dataKey={s.key}
            stroke={s.color}
            strokeWidth={2}
            fill={`url(#${gradId})`}
            activeDot={{ r: 4, stroke: SURFACE, strokeWidth: 2 }}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </Box>
  );
};

const StackedBars = ({ data, series }) => (
  <>
    <Box h="240px">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 4, right: 4, left: -16, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey="day" tickFormatter={shortDay} minTickGap={24} {...axisProps} />
          <YAxis allowDecimals={false} width={44} {...axisProps} />
          <Tooltip content={<ChartTooltip series={series} />} cursor={{ fill: 'rgba(255,255,255,0.05)' }} />
          {series.map((s, i) => (
            <Bar
              key={s.key}
              dataKey={s.key}
              stackId="a"
              fill={s.color}
              // 2px surface gap between stacked segments; only the top gets
              // rounded ends.
              stroke={SURFACE}
              strokeWidth={1}
              radius={i === series.length - 1 ? [4, 4, 0, 0] : 0}
              maxBarSize={28}
              isAnimationActive={false}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </Box>
    <LegendRow series={series} />
  </>
);

// Tiny 14-day bar sparkline for an issue row.
const Sparkline = ({ values, color }) => {
  const max = Math.max(1, ...values);
  return (
    <HStack spacing="2px" align="end" h="22px" aria-label={`Last 14 days: ${values.join(', ')}`}>
      {values.map((v, i) => (
        <Box
          key={i}
          w="4px"
          h={`${Math.max(v ? 3 : 1, (v / max) * 22)}px`}
          bg={v ? color : 'whiteAlpha.200'}
          borderRadius="1px"
        />
      ))}
    </HStack>
  );
};

// ── Overview tab ─────────────────────────────────────────────────────────

const Overview = ({ days }) => {
  const { data, loading, error } = useQuery(GET_MONITOR_OVERVIEW, {
    variables: { days },
    fetchPolicy: 'cache-and-network',
  });

  if (loading && !data) {
    return (
      <Flex justify="center" py={16}>
        <Spinner color="purple.300" />
      </Flex>
    );
  }
  if (error) return <Text color="red.300">Couldn't load monitoring data: {error.message}</Text>;

  const { totals, days: series } = data.monitorOverview;
  const sum = (key) => series.reduce((acc, d) => acc + (d[key] || 0), 0);

  return (
    <VStack align="stretch" spacing={4}>
      <SimpleGrid columns={[2, 3, 6]} spacing={3}>
        <StatTile label="Total users" value={totals.totalUsers} hint={`+${fmt(sum('signups'))} in ${days}d`} />
        <StatTile label="Active today" value={totals.activeToday} />
        <StatTile label="Active 7d" value={totals.active7d} />
        <StatTile label="Active 30d" value={totals.active30d} />
        <StatTile label="Visits today" value={totals.visitsToday} hint={`${fmt(sum('visits'))} in ${days}d`} />
        <StatTile label="Open issues" value={totals.openIssues} />
      </SimpleGrid>

      <SimpleGrid columns={[1, 1, 3]} spacing={4}>
        {[
          { key: 'activeUsers', label: 'Active users', subtitle: 'Logged-in users who made a request' },
          { key: 'visits', label: 'Visits', subtitle: 'Page loads (logged in or not)' },
          { key: 'signups', label: 'Signups', subtitle: 'New accounts' },
        ].map((s) => {
          const one = [{ key: s.key, label: s.label, color: SERIES[0] }];
          return (
            <ChartCard key={s.key} title={s.label} subtitle={s.subtitle} data={series} series={one}>
              <TrendChart data={series} series={one} />
            </ChartCard>
          );
        })}
      </SimpleGrid>

      <SimpleGrid columns={[1, 1, 2]} spacing={4}>
        <ChartCard
          title="Content created"
          subtitle="New boards and events per day"
          data={series}
          series={CONTENT_SERIES}
        >
          <StackedBars data={series} series={CONTENT_SERIES} />
        </ChartCard>
        <ChartCard
          title="Issues"
          subtitle="Error and slow-request occurrences per day"
          data={series}
          series={ISSUE_SERIES}
        >
          <StackedBars data={series} series={ISSUE_SERIES} />
        </ChartCard>
      </SimpleGrid>

      <Text fontSize="xs" color="gray.500">
        Days are UTC. Active users and visits started being tracked on Dec 15, 2026, so earlier days
        read zero. Refreshes every minute at most.
      </Text>
    </VStack>
  );
};

// ── Support tab ──────────────────────────────────────────────────────────

const PLACEMENT_LABEL = {
  'banner-support': 'Support banner (top of site)',
  'banner-pride': 'Pride Month banner',
  'nav-menu': 'Nav menu',
  footer: 'Footer',
  about: 'About page',
  profile: 'Profile page',
  'battleship-gameover': 'Battleship game over',
  'group-dashboard': 'Group dashboard',
  'gr-event-summary': 'GR event summary (inline)',
  'team-balancer': 'Team Balancer results',
  'draft-complete': 'Draft room finished',
  'whodunnit-complete': 'Whodunnit finished',
  direct: 'Direct / unknown',
};
const METHOD_LABEL = { kofi: 'Ko-fi', cashapp: 'Cash App', trevor: 'Trevor Project' };

const FUNNEL_SERIES = [
  { key: 'views', label: 'Support page views' },
  { key: 'payClicks', label: 'Pay link clicks' },
].map((s, i) => ({ ...s, color: SERIES[i] }));

const pct = (n, d) => (d > 0 ? `${((n / d) * 100).toFixed(n / d < 0.1 ? 1 : 0)}%` : '—');

const FunnelStep = ({ label, value, of, color }) => {
  const width = of > 0 ? Math.max(2, (value / of) * 100) : 0;
  return (
    <Box>
      <Flex justify="space-between" fontSize="sm" mb={1}>
        <Text color="gray.300">{label}</Text>
        <Text color={TEXT} fontWeight="semibold">
          {fmt(value)}{' '}
          <Text as="span" color="gray.500" fontWeight="normal">
            {pct(value, of)}
          </Text>
        </Text>
      </Flex>
      <Box h="10px" bg="whiteAlpha.100" borderRadius="4px" overflow="hidden">
        <Box h="100%" w={`${width}%`} bg={color} borderRadius="4px" />
      </Box>
    </Box>
  );
};

const MultiLineChart = ({ data, series }) => (
  <>
    <Box h="220px">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 4, right: 4, left: -16, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey="day" tickFormatter={shortDay} minTickGap={24} {...axisProps} />
          <YAxis allowDecimals={false} width={44} {...axisProps} />
          <Tooltip
            content={<ChartTooltip series={series} />}
            cursor={{ stroke: 'rgba(255,255,255,0.25)', strokeWidth: 1 }}
          />
          {series.map((s) => (
            <Line
              key={s.key}
              type="monotone"
              dataKey={s.key}
              stroke={s.color}
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4, stroke: SURFACE, strokeWidth: 2 }}
              isAnimationActive={false}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </Box>
    <LegendRow series={series} />
  </>
);

// Every Ko-fi payment the webhook received, with a hide toggle for the public
// recent-tips strip (banner + /support). Anonymous tips never show publicly.
const todayStr = () => new Date().toISOString().slice(0, 10);
const EMPTY_TIP = { amount: '', currency: 'USD', date: '', publicName: '', channel: 'kofi' };
const CHANNEL_LABEL = { kofi: 'Ko-fi', cashapp: 'Cash App' };

const fieldProps = {
  size: 'sm',
  bg: 'gray.900',
  borderColor: 'whiteAlpha.300',
  color: TEXT,
  _hover: { borderColor: 'whiteAlpha.400' },
  _focus: { borderColor: 'purple.400', boxShadow: '0 0 0 1px #9F7AEA' },
};

// Hand-entered tips: ones from before the webhook went live, and Cash App
// (which has no webhook). Count toward the meter like webhook tips.
const AddTipForm = ({ onAdded }) => {
  const { showToast } = useToastContext();
  const [form, setForm] = useState({ ...EMPTY_TIP, date: todayStr() });
  const [addTip, { loading }] = useMutation(ADD_MANUAL_TIP);
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const amount = Number.parseFloat(form.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      showToast('Enter an amount above 0', 'error');
      return;
    }
    try {
      await addTip({
        variables: {
          input: {
            amount,
            currency: form.currency || 'USD',
            date: form.date || null,
            publicName: form.publicName || null,
            channel: form.channel,
          },
        },
      });
      showToast('Tip added', 'success', 2500);
      setForm({ ...EMPTY_TIP, date: todayStr() });
      onAdded();
    } catch (err) {
      showToast(`Couldn't add tip: ${err.message}`, 'error');
    }
  };

  return (
    <Box as="form" onSubmit={submit} mb={4} p={3} borderRadius="8px" bg="whiteAlpha.50">
      <Text fontSize="xs" color="gray.400" mb={2}>
        Add a tip by hand (ones from before the webhook went live, or Cash App)
      </Text>
      <Flex gap={2} wrap="wrap" align="center">
        <Input {...fieldProps} type="number" step="0.01" min="0" placeholder="Amount" w="100px" value={form.amount} onChange={set('amount')} />
        <Input {...fieldProps} placeholder="USD" w="70px" maxLength={3} value={form.currency} onChange={set('currency')} />
        <Input {...fieldProps} type="date" w="150px" max={todayStr()} value={form.date} onChange={set('date')} />
        <Select {...fieldProps} w="120px" value={form.channel} onChange={set('channel')}>
          <option value="kofi">Ko-fi</option>
          <option value="cashapp">Cash App</option>
        </Select>
        <Input
          {...fieldProps}
          placeholder="Public name (blank = anonymous)"
          flex="1"
          minW="180px"
          maxLength={40}
          value={form.publicName}
          onChange={set('publicName')}
        />
        <Button type="submit" size="sm" colorScheme="purple" isLoading={loading}>
          Add tip
        </Button>
      </Flex>
    </Box>
  );
};

const KofiTipsCard = () => {
  const { showToast } = useToastContext();
  const { data, loading, refetch } = useQuery(GET_MONITOR_KOFI_TIPS, {
    variables: { limit: 50 },
    fetchPolicy: 'cache-and-network',
  });
  const [setHidden] = useMutation(SET_KOFI_TIP_HIDDEN);
  const [deleteTip] = useMutation(DELETE_MANUAL_TIP);
  const tips = data?.monitorKofiTips || [];

  const remove = async (tip) => {
    try {
      await deleteTip({ variables: { id: tip.id } });
      showToast('Tip deleted', 'success', 2500);
      refetch();
    } catch (e) {
      showToast(`Couldn't delete tip: ${e.message}`, 'error');
    }
  };

  const toggle = async (tip) => {
    try {
      await setHidden({ variables: { id: tip.id, hidden: !tip.hidden } });
      showToast(tip.hidden ? 'Tip shown again' : 'Tip hidden from the site', 'success', 2500);
    } catch (e) {
      showToast(`Couldn't update tip: ${e.message}`, 'error');
    }
  };

  return (
    <Card>
      <Text fontWeight="semibold" color={TEXT}>
        Tips
      </Text>
      <Text fontSize="xs" color="gray.500" mb={3}>
        Ko-fi tips arrive via webhook; add older ones and Cash App by hand. All count toward the
        monthly meter. Tips with a public name rotate in the nav banner and list on /support (name +
        amount only, last 60 days). Hide anything you don&apos;t want shown.
      </Text>
      <AddTipForm onAdded={refetch} />
      {loading && !data ? (
        <Flex justify="center" py={6}>
          <Spinner color="purple.300" size="sm" />
        </Flex>
      ) : tips.length === 0 ? (
        <Text color="gray.400" fontSize="sm" py={6} textAlign="center">
          No tips yet. If Ko-fi tips should have arrived, check the webhook URL and
          KOFI_VERIFICATION_TOKEN.
        </Text>
      ) : (
        <Box overflowX="auto">
          <Table size="sm" variant="unstyled">
            <Thead>
              <Tr>
                <Th color="gray.400" px={2}>
                  Supporter
                </Th>
                <Th color="gray.400" px={2} isNumeric>
                  Amount
                </Th>
                <Th color="gray.400" px={2}>
                  Via
                </Th>
                <Th color="gray.400" px={2}>
                  When
                </Th>
                <Th color="gray.400" px={2} />
              </Tr>
            </Thead>
            <Tbody>
              {tips.map((t) => (
                <Tr key={t.id} _hover={{ bg: 'whiteAlpha.50' }} opacity={t.hidden ? 0.5 : 1}>
                  <Td px={2} color="gray.200">
                    {t.publicName || (
                      <Text as="span" color="gray.500" fontStyle="italic">
                        Anonymous (not shown)
                      </Text>
                    )}
                  </Td>
                  <Td px={2} isNumeric color={TEXT}>
                    {t.amount.toFixed(2)} {t.currency}
                  </Td>
                  <Td px={2} color="gray.300">
                    {CHANNEL_LABEL[t.channel] || t.channel}
                    {t.isSubscription ? ' (monthly)' : ''}
                    {t.manual && (
                      <Text as="span" color="gray.500">
                        {' '}
                        · added by hand
                      </Text>
                    )}
                  </Td>
                  <Td px={2} color="gray.400">
                    {formatDistanceToNow(new Date(t.receivedAt), { addSuffix: true })}
                  </Td>
                  <Td px={2} textAlign="right" whiteSpace="nowrap">
                    {t.publicName && (
                      <Button size="xs" variant="ghost" colorScheme="purple" onClick={() => toggle(t)}>
                        {t.hidden ? 'Show' : 'Hide'}
                      </Button>
                    )}
                    {t.manual && (
                      <Button size="xs" variant="ghost" colorScheme="purple" onClick={() => remove(t)}>
                        Delete
                      </Button>
                    )}
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </Box>
      )}
    </Card>
  );
};

const Support = ({ days }) => {
  const { data, loading, error } = useQuery(GET_MONITOR_SUPPORT_FUNNEL, {
    variables: { days },
    fetchPolicy: 'cache-and-network',
  });

  if (loading && !data) {
    return (
      <Flex justify="center" py={16}>
        <Spinner color="purple.300" />
      </Flex>
    );
  }
  if (error) return <Text color="red.300">Couldn't load support data: {error.message}</Text>;

  const { totals, days: series, placements, payMethods } = data.monitorSupportFunnel;
  const maxMethod = Math.max(1, ...payMethods.map((m) => m.clicks));

  return (
    <VStack align="stretch" spacing={4}>
      <SimpleGrid columns={[2, 2, 4]} spacing={3}>
        <StatTile label="Visits" value={totals.visits} hint={`last ${days}d`} />
        <StatTile label="Support link clicks" value={totals.linkClicks} />
        <StatTile
          label="Support page views"
          value={totals.views}
          hint={`${pct(totals.views, totals.visits)} of visits`}
        />
        <StatTile
          label="Pay link clicks"
          value={totals.payClicks}
          hint={`${pct(totals.payClicks, totals.views)} of page views`}
        />
      </SimpleGrid>

      <SimpleGrid columns={[1, 1, 2]} spacing={4}>
        <Card>
          <Text fontWeight="semibold" color={TEXT}>
            Funnel
          </Text>
          <Text fontSize="xs" color="gray.500" mb={4}>
            Share of all visits that reach each step
          </Text>
          <VStack align="stretch" spacing={4}>
            <FunnelStep label="Visits" value={totals.visits} of={totals.visits} color={SERIES[0]} />
            <FunnelStep label="Support page views" value={totals.views} of={totals.visits} color={SERIES[0]} />
            <FunnelStep label="Pay link clicks" value={totals.payClicks} of={totals.visits} color={SERIES[0]} />
          </VStack>
        </Card>
        <ChartCard title="Over time" subtitle="Per day" data={series} series={FUNNEL_SERIES}>
          <MultiLineChart data={series} series={FUNNEL_SERIES} />
        </ChartCard>
      </SimpleGrid>

      <SimpleGrid columns={[1, 1, 3]} spacing={4}>
        <Card gridColumn={['auto', 'auto', 'span 2']}>
          <Text fontWeight="semibold" color={TEXT}>
            By placement
          </Text>
          <Text fontSize="xs" color="gray.500" mb={3}>
            Which links bring people to the support page, and which of them lead to a pay click
          </Text>
          {placements.length === 0 ? (
            <Text color="gray.400" fontSize="sm" py={6} textAlign="center">
              No support clicks yet in this range.
            </Text>
          ) : (
            <Box overflowX="auto">
              <Table size="sm" variant="unstyled">
                <Thead>
                  <Tr>
                    <Th color="gray.400" px={2}>
                      Placement
                    </Th>
                    <Th color="gray.400" px={2} isNumeric>
                      Link clicks
                    </Th>
                    <Th color="gray.400" px={2} isNumeric>
                      Page views
                    </Th>
                    <Th color="gray.400" px={2} isNumeric>
                      Pay clicks
                    </Th>
                    <Th color="gray.400" px={2} isNumeric>
                      Pay rate
                    </Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {placements.map((p) => (
                    <Tr key={p.placement} _hover={{ bg: 'whiteAlpha.50' }}>
                      <Td px={2} color="gray.200">
                        {PLACEMENT_LABEL[p.placement] || p.placement}
                      </Td>
                      <Td px={2} isNumeric color={TEXT}>
                        {fmt(p.linkClicks)}
                      </Td>
                      <Td px={2} isNumeric color={TEXT}>
                        {fmt(p.views)}
                      </Td>
                      <Td px={2} isNumeric color={TEXT}>
                        {fmt(p.payClicks)}
                      </Td>
                      <Td px={2} isNumeric color="gray.300">
                        {pct(p.payClicks, p.views)}
                      </Td>
                    </Tr>
                  ))}
                </Tbody>
              </Table>
            </Box>
          )}
        </Card>
        <Card>
          <Text fontWeight="semibold" color={TEXT}>
            Pay links
          </Text>
          <Text fontSize="xs" color="gray.500" mb={4}>
            Clicks by destination
          </Text>
          {payMethods.length === 0 ? (
            <Text color="gray.400" fontSize="sm" py={6} textAlign="center">
              No pay clicks yet.
            </Text>
          ) : (
            <VStack align="stretch" spacing={3}>
              {payMethods.map((m) => (
                <Box key={m.method}>
                  <Flex justify="space-between" fontSize="sm" mb={1}>
                    <Text color="gray.300">{METHOD_LABEL[m.method] || m.method}</Text>
                    <Text color={TEXT} fontWeight="semibold">
                      {fmt(m.clicks)}
                    </Text>
                  </Flex>
                  <Box h="8px" bg="whiteAlpha.100" borderRadius="4px" overflow="hidden">
                    <Box h="100%" w={`${(m.clicks / maxMethod) * 100}%`} bg={SERIES[0]} borderRadius="4px" />
                  </Box>
                </Box>
              ))}
            </VStack>
          )}
        </Card>
      </SimpleGrid>

      <KofiTipsCard />

      <Text fontSize="xs" color="gray.500">
        Anonymous daily counts; your own clicks (site admins) aren't counted. Pay rate = pay clicks ÷
        page views for that placement. Views and pay clicks on the support page are credited to the
        last support link clicked in the past 30 minutes, otherwise "Direct / unknown". Inline pay
        buttons (About page, GR event summary) count as pay clicks for their own placement. Clicks
        aren't donations: Ko-fi has the real numbers. Tracking started Dec 15, 2026.
      </Text>
    </VStack>
  );
};

// ── Issues tab ───────────────────────────────────────────────────────────

const Detail = ({ label, children }) =>
  children ? (
    <Flex gap={3} fontSize="xs">
      <Text color="gray.500" minW="90px">
        {label}
      </Text>
      <Text color="gray.300" wordBreak="break-word">
        {children}
      </Text>
    </Flex>
  ) : null;

const IssueRow = ({ issue, onResolve, onDelete }) => {
  const [open, setOpen] = useState(false);
  const title =
    issue.source === 'slow'
      ? issue.operation || 'anonymous'
      : `${issue.name ? `${issue.name}: ` : ''}${issue.message || '(no message)'}`;
  const where =
    issue.source === 'slow'
      ? `max ${fmt(issue.maxDurationMs)}ms · last ${fmt(issue.lastDurationMs)}ms`
      : issue.operation || issue.lastUrl;

  return (
    <Box borderBottom="1px solid" borderColor="whiteAlpha.100" _last={{ borderBottom: 'none' }}>
      <Flex
        as="button"
        type="button"
        w="100%"
        textAlign="left"
        align="center"
        gap={3}
        py={3}
        px={2}
        onClick={() => setOpen((v) => !v)}
        _hover={{ bg: 'whiteAlpha.50' }}
        borderRadius="6px"
      >
        <Chip size="sm" accentColor={SOURCE_COLOR[issue.source]} flexShrink={0}>
          {SOURCE_LABEL[issue.source] || issue.source}
        </Chip>
        <Box flex={1} minW={0}>
          <Text fontSize="sm" color={issue.resolvedAt ? 'gray.500' : TEXT} noOfLines={1}>
            {title}
          </Text>
          <Text fontSize="xs" color="gray.500" noOfLines={1}>
            {where ? `${where} · ` : ''}last seen{' '}
            {formatDistanceToNow(new Date(issue.lastSeenAt), { addSuffix: true })}
          </Text>
        </Box>
        <Box display={['none', 'block']} flexShrink={0}>
          <Sparkline values={issue.trend} color={SOURCE_COLOR[issue.source]} />
        </Box>
        <Text fontSize="sm" fontWeight="semibold" color={TEXT} minW="48px" textAlign="right" flexShrink={0}>
          {fmt(issue.count)}×
        </Text>
      </Flex>
      <Collapse in={open} animateOpacity>
        <VStack align="stretch" spacing={2} px={2} pb={4}>
          <Detail label="First seen">{format(new Date(issue.firstSeenAt), 'MMM d, yyyy h:mm a')}</Detail>
          <Detail label="Last seen">{format(new Date(issue.lastSeenAt), 'MMM d, yyyy h:mm a')}</Detail>
          <Detail label="Operation">{issue.operation}</Detail>
          <Detail label="Last URL">{issue.lastUrl}</Detail>
          <Detail label="Last user">
            {issue.lastUserId ? `${issue.lastUserName || 'Unknown'} (#${issue.lastUserId})` : null}
          </Detail>
          <Detail label="User agent">{issue.lastUserAgent}</Detail>
          {issue.source !== 'slow' && issue.message && <Detail label="Message">{issue.message}</Detail>}
          {issue.stack && (
            <Box
              as="pre"
              fontSize="11px"
              color="gray.300"
              bg="blackAlpha.400"
              borderRadius="6px"
              p={3}
              maxH="260px"
              overflow="auto"
              whiteSpace="pre-wrap"
              wordBreak="break-word"
            >
              {issue.stack}
            </Box>
          )}
          <HStack spacing={2} pt={1}>
            <HubButton size="sm" variant="secondary" onClick={() => onResolve(issue, !issue.resolvedAt)}>
              {issue.resolvedAt ? 'Reopen' : 'Resolve'}
            </HubButton>
            <HubButton size="sm" variant="ghost" onClick={() => onDelete(issue)}>
              Delete
            </HubButton>
          </HStack>
        </VStack>
      </Collapse>
    </Box>
  );
};

const FilterGroup = ({ value, options, onChange }) => (
  <ButtonGroup size="xs" isAttached variant="outline" colorScheme="purple">
    {options.map((o) => (
      <Button key={o.value ?? 'all'} onClick={() => onChange(o.value)} variant={value === o.value ? 'solid' : 'outline'}>
        {o.label}
      </Button>
    ))}
  </ButtonGroup>
);

const Issues = () => {
  const [source, setSource] = useState(null);
  const [status, setStatus] = useState('open');
  const { showToast } = useToastContext();
  const variables = useMemo(() => ({ source, status, limit: 100 }), [source, status]);
  const { data, loading, error, refetch } = useQuery(GET_MONITOR_ISSUES, {
    variables,
    fetchPolicy: 'cache-and-network',
  });
  const [resolveIssue] = useMutation(RESOLVE_MONITOR_ISSUE);
  const [deleteIssue] = useMutation(DELETE_MONITOR_ISSUE);

  const onResolve = async (issue, resolved) => {
    try {
      await resolveIssue({ variables: { id: issue.id, resolved } });
      showToast(resolved ? 'Issue resolved' : 'Issue reopened', 'success', 2500);
      refetch();
    } catch (e) {
      showToast(`Couldn't update issue: ${e.message}`, 'error');
    }
  };

  const onDelete = async (issue) => {
    try {
      await deleteIssue({ variables: { id: issue.id } });
      showToast('Issue deleted', 'success', 2500);
      refetch();
    } catch (e) {
      showToast(`Couldn't delete issue: ${e.message}`, 'error');
    }
  };

  const issues = data?.monitorIssues || [];

  return (
    <VStack align="stretch" spacing={4}>
      <Flex gap={3} wrap="wrap" align="center">
        <FilterGroup
          value={source}
          onChange={setSource}
          options={[
            { value: null, label: 'All' },
            { value: 'server', label: 'Server' },
            { value: 'client', label: 'Browser' },
            { value: 'slow', label: 'Slow' },
          ]}
        />
        <FilterGroup
          value={status}
          onChange={setStatus}
          options={[
            { value: 'open', label: 'Open' },
            { value: 'resolved', label: 'Resolved' },
            { value: 'all', label: 'All' },
          ]}
        />
      </Flex>
      <Card p={[2, 3]}>
        {loading && !data ? (
          <Flex justify="center" py={10}>
            <Spinner color="purple.300" />
          </Flex>
        ) : error ? (
          <Text color="red.300" p={3}>
            Couldn't load issues: {error.message}
          </Text>
        ) : issues.length === 0 ? (
          <Text color="gray.400" p={6} textAlign="center">
            Nothing here. Either the site is behaving or it's very good at hiding it.
          </Text>
        ) : (
          issues.map((issue) => (
            <IssueRow key={issue.id} issue={issue} onResolve={onResolve} onDelete={onDelete} />
          ))
        )}
      </Card>
      <Text fontSize="xs" color="gray.500">
        Issues are grouped by error type and message. A resolved issue reopens if it happens again.
        Slow requests are GraphQL operations over 2 seconds. Kept for 90 days after last seen.
      </Text>
    </VStack>
  );
};

// ── Page ─────────────────────────────────────────────────────────────────

const AdminMonitoringPage = () => {
  usePageTitle('Monitoring');
  const [days, setDays] = useState(30);
  const [tab, setTab] = useState(0);

  return (
    <Flex flex="1" direction="column" align="center" px={[4, 6, 10]} py={[8, 12]}>
      <VStack align="stretch" spacing={6} maxW="1200px" w="100%">
        <Flex justify="space-between" align={{ base: 'stretch', md: 'end' }} direction={{ base: 'column', md: 'row' }} gap={4}>
          <Box>
            <Heading size="lg">Monitoring</Heading>
            <Text color="gray.400" mt={2}>
              Site usage and problems at a glance. Site admins only.
            </Text>
          </Box>
          {tab !== 2 && (
            <ButtonGroup size="sm" isAttached variant="outline" colorScheme="purple" alignSelf={{ base: 'flex-start', md: 'auto' }}>
              {RANGES.map((r) => (
                <Button key={r} onClick={() => setDays(r)} variant={days === r ? 'solid' : 'outline'}>
                  {r}d
                </Button>
              ))}
            </ButtonGroup>
          )}
        </Flex>

        <Tabs colorScheme="purple" index={tab} onChange={setTab} isLazy>
          <TabList borderColor="whiteAlpha.200">
            <Tab>Overview</Tab>
            <Tab>Support</Tab>
            <Tab>Issues</Tab>
          </TabList>
          <TabPanels>
            <TabPanel px={0}>
              <Overview days={days} />
            </TabPanel>
            <TabPanel px={0}>
              <Support days={days} />
            </TabPanel>
            <TabPanel px={0}>
              <Issues />
            </TabPanel>
          </TabPanels>
        </Tabs>
      </VStack>
    </Flex>
  );
};

export default AdminMonitoringPage;
