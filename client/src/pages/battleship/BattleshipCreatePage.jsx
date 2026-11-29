import React, { useState } from 'react';
import { Link as RouterLink, Navigate, useNavigate } from 'react-router-dom';
import { useMutation } from '@apollo/client';
import {
  Box,
  VStack,
  HStack,
  Text,
  Button,
  Input,
  NumberInput,
  NumberInputField,
  NumberInputStepper,
  NumberIncrementStepper,
  NumberDecrementStepper,
  FormControl,
  FormLabel,
  FormErrorMessage,
} from '@chakra-ui/react';
import { ArrowBackIcon } from '@chakra-ui/icons';
import { CREATE_BS_EVENT } from '../../graphql/bsOperations';
import { useToastContext } from '../../providers/ToastProvider';
import usePageTitle from '../../hooks/usePageTitle';
import { useAuth } from '../../providers/AuthProvider';
import { isBattleshipEnabled } from '../../config/featureFlags';
import BSDiscordSetupModal from '../../molecules/battleship/BSDiscordSetupModal';
import BSContentSelectionModal from '../../organisms/battleship/BSContentSelectionModal';
import { BS_NAVY_THEME } from '../../utils/battleship/bsTheme';

const {
  background: NAVY,
  surface: CARD,
  border: BORDER,
  accent: CYAN,
  grid: GRID,
  mutedText: DIM,
  text: TEXT,
} = BS_NAVY_THEME;

// ── Styled label ──────────────────────────────────────────────────────────

function FieldLabel({ children, htmlFor }) {
  return (
    <FormLabel
      htmlFor={htmlFor}
      fontFamily="mono"
      fontSize="10px"
      fontWeight="bold"
      color={DIM}
      letterSpacing="widest"
      textTransform="uppercase"
      mb={1}
    >
      {children}
    </FormLabel>
  );
}

// ── Main Export ───────────────────────────────────────────────────────────

export default function BattleshipCreatePage() {
  usePageTitle('New Campaign / Battleship');

  const navigate = useNavigate();
  const { showToast } = useToastContext();

  const [eventName, setEventName] = useState('');
  const [eventPassword, setEventPassword] = useState('');
  const [placementPhaseHours, setPlacementPhaseHours] = useState(24);
  const [cooldownMinutes, setCooldownMinutes] = useState(10);
  const [initialSkipTokens, setInitialSkipTokens] = useState(2);
  const [metricMultiplier, setMetricMultiplier] = useState(1.0);
  const [nameError, setNameError] = useState('');
  const [createdEventId, setCreatedEventId] = useState(null);
  const [contentSelections, setContentSelections] = useState(null);
  const [contentModalOpen, setContentModalOpen] = useState(false);

  const [createBSEvent, { loading }] = useMutation(CREATE_BS_EVENT, {
    onCompleted: (data) => {
      const newEventId = data?.createBSEvent?.eventId;
      showToast('Campaign created. Set up Discord to continue.', 'success');
      setCreatedEventId(newEventId);
    },
    onError: (err) => {
      showToast(err.message ?? 'Failed to create campaign.', 'error');
    },
  });

  const { user } = useAuth();

  if (!isBattleshipEnabled(user)) return <Navigate to="/" replace />;

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = eventName.trim();
    if (!trimmed) {
      setNameError('Campaign name is required.');
      return;
    }
    setNameError('');
    createBSEvent({
      variables: {
        input: {
          eventName: trimmed,
          placementPhaseHours: Number(placementPhaseHours),
          cooldownMinutes: Number(cooldownMinutes),
          initialSkipTokens: Number(initialSkipTokens),
          eventPassword: eventPassword.trim() || null,
          metricMultiplier,
          contentSelections: contentSelections ?? null,
        },
      },
    });
  };

  return (
    <Box flex="1" minH="100vh" bg={NAVY}>
      {/* Top bar */}
      <Box bg={CARD} borderBottom="1px solid" borderColor={BORDER} px={[4, 6, 8]} py={3}>
        <HStack spacing={3} align="center" maxW="1200px" mx="auto">
          <RouterLink to="/battleship">
            <Button
              size="xs"
              variant="ghost"
              color={DIM}
              leftIcon={<ArrowBackIcon />}
              fontFamily="mono"
              fontSize="xs"
              _hover={{ color: TEXT, bg: 'transparent' }}
            >
              Campaigns
            </Button>
          </RouterLink>
          <Box w="1px" h="16px" bg={BORDER} />
          <Text fontFamily="mono" fontSize="sm" fontWeight="bold" color={TEXT} letterSpacing="wide">
            New Campaign
          </Text>
        </HStack>
      </Box>

      {/* Form card */}
      <Box maxW="520px" mx="auto" px={[4, 6]} py={[10, 14]}>
        <VStack align="stretch" spacing={8}>
          {/* Page heading */}
          <VStack align="flex-start" spacing={2}>
            <Text
              fontFamily="mono"
              fontSize={['xl', '2xl']}
              fontWeight="bold"
              color={TEXT}
              letterSpacing="widest"
              textTransform="uppercase"
            >
              Launch Campaign
            </Text>
            <HStack spacing={2}>
              <Box w="24px" h="1px" bg={GRID} />
              <Box w="8px" h="1px" bg={BORDER} />
            </HStack>
            <Text fontFamily="mono" fontSize="xs" color={DIM} letterSpacing="wide">
              Configure event parameters before launch.
            </Text>
          </VStack>

          {/* Form */}
          <Box
            as="form"
            onSubmit={handleSubmit}
            bg={CARD}
            border="1px solid"
            borderColor={BORDER}
            borderRadius="md"
            p={[5, 6]}
          >
            <VStack align="stretch" spacing={5}>
              {/* Event name */}
              <FormControl isInvalid={!!nameError} isRequired>
                <FieldLabel htmlFor="eventName">Campaign Name</FieldLabel>
                <Input
                  id="eventName"
                  value={eventName}
                  onChange={(e) => {
                    setEventName(e.target.value);
                    if (nameError) setNameError('');
                  }}
                  placeholder="i.e. Operation Lemon Juice"
                  bg={NAVY}
                  border="1px solid"
                  borderColor={BORDER}
                  color={TEXT}
                  fontFamily="mono"
                  fontSize="sm"
                  _placeholder={{ color: '#475569' }}
                  _focus={{ borderColor: GRID, boxShadow: 'none' }}
                  _hover={{ borderColor: '#2d5f9a' }}
                />
                <FormErrorMessage fontFamily="mono" fontSize="xs">
                  {nameError}
                </FormErrorMessage>
              </FormControl>

              {/* Event password (optional) */}
              <FormControl>
                <FieldLabel htmlFor="eventPassword">Event Password (optional)</FieldLabel>
                <Input
                  id="eventPassword"
                  value={eventPassword}
                  onChange={(e) => setEventPassword(e.target.value)}
                  placeholder="i.e. lemonissocool"
                  bg={NAVY}
                  border="1px solid"
                  borderColor={BORDER}
                  color={TEXT}
                  fontFamily="mono"
                  fontSize="sm"
                  _placeholder={{ color: '#475569' }}
                  _focus={{ borderColor: GRID, boxShadow: 'none' }}
                  _hover={{ borderColor: '#2d5f9a' }}
                />
                <Text fontFamily="mono" fontSize="10px" color="#475569" mt={1} letterSpacing="wide">
                  Shown to participants on the event page. Used for screenshot verification when
                  placed on an overlay RuneLite plugin or in chat box.
                </Text>
              </FormControl>

              {/* Placement phase hours */}
              <FormControl>
                <FieldLabel htmlFor="placementPhaseHours">Placement Phase (hours)</FieldLabel>
                <NumberInput
                  id="placementPhaseHours"
                  value={placementPhaseHours}
                  onChange={(val) => setPlacementPhaseHours(val)}
                  min={1}
                  max={168}
                  clampValueOnBlur
                >
                  <NumberInputField
                    bg={NAVY}
                    border="1px solid"
                    borderColor={BORDER}
                    color={TEXT}
                    fontFamily="mono"
                    fontSize="sm"
                    _focus={{ borderColor: GRID, boxShadow: 'none' }}
                    _hover={{ borderColor: '#2d5f9a' }}
                  />
                  <NumberInputStepper borderColor={BORDER}>
                    <NumberIncrementStepper
                      borderColor={BORDER}
                      color={DIM}
                      _hover={{ bg: CARD }}
                    />
                    <NumberDecrementStepper
                      borderColor={BORDER}
                      color={DIM}
                      _hover={{ bg: CARD }}
                    />
                  </NumberInputStepper>
                </NumberInput>
                <Text fontFamily="mono" fontSize="10px" color="#475569" mt={1} letterSpacing="wide">
                  Min 1 / Max 168 (one week)
                </Text>
              </FormControl>

              {/* Cooldown minutes */}
              <FormControl>
                <FieldLabel htmlFor="cooldownMinutes">Shot Cooldown (minutes)</FieldLabel>
                <NumberInput
                  id="cooldownMinutes"
                  value={cooldownMinutes}
                  onChange={(val) => setCooldownMinutes(val)}
                  min={1}
                  max={60}
                  clampValueOnBlur
                >
                  <NumberInputField
                    bg={NAVY}
                    border="1px solid"
                    borderColor={BORDER}
                    color={TEXT}
                    fontFamily="mono"
                    fontSize="sm"
                    _focus={{ borderColor: GRID, boxShadow: 'none' }}
                    _hover={{ borderColor: '#2d5f9a' }}
                  />
                  <NumberInputStepper borderColor={BORDER}>
                    <NumberIncrementStepper
                      borderColor={BORDER}
                      color={DIM}
                      _hover={{ bg: CARD }}
                    />
                    <NumberDecrementStepper
                      borderColor={BORDER}
                      color={DIM}
                      _hover={{ bg: CARD }}
                    />
                  </NumberInputStepper>
                </NumberInput>
                <Text fontFamily="mono" fontSize="10px" color="#475569" mt={1} letterSpacing="wide">
                  Min 1 / Max 60
                </Text>
              </FormControl>

              {/* Skip tokens */}
              <FormControl>
                <FieldLabel htmlFor="initialSkipTokens">Skip Tokens per Team</FieldLabel>
                <NumberInput
                  id="initialSkipTokens"
                  value={initialSkipTokens}
                  onChange={(val) => setInitialSkipTokens(val)}
                  min={0}
                  max={10}
                  clampValueOnBlur
                >
                  <NumberInputField
                    bg={NAVY}
                    border="1px solid"
                    borderColor={BORDER}
                    color={TEXT}
                    fontFamily="mono"
                    fontSize="sm"
                    _focus={{ borderColor: GRID, boxShadow: 'none' }}
                    _hover={{ borderColor: '#2d5f9a' }}
                  />
                  <NumberInputStepper borderColor={BORDER}>
                    <NumberIncrementStepper
                      borderColor={BORDER}
                      color={DIM}
                      _hover={{ bg: CARD }}
                    />
                    <NumberDecrementStepper
                      borderColor={BORDER}
                      color={DIM}
                      _hover={{ bg: CARD }}
                    />
                  </NumberInputStepper>
                </NumberInput>
                <Text fontFamily="mono" fontSize="10px" color="#475569" mt={1} letterSpacing="wide">
                  Each team starts with this many skip tokens. Default is 2.
                </Text>
              </FormControl>

              {/* Task difficulty / event length */}
              <FormControl>
                <FieldLabel>Task Difficulty / Event Length</FieldLabel>
                {[
                  { value: 0.5, label: '0.5×', hint: '~1 week' },
                  { value: 0.75, label: '0.75×', hint: '~10 days' },
                  { value: 1.0, label: '1×', hint: '~2 weeks' },
                  { value: 1.25, label: '1.25×', hint: '~3 weeks' },
                ].map(({ value, label, hint }) => {
                  const active = metricMultiplier === value;
                  return (
                    <Button
                      key={value}
                      onClick={() => setMetricMultiplier(value)}
                      size="sm"
                      mr={2}
                      mb={2}
                      fontFamily="mono"
                      fontSize="xs"
                      fontWeight="bold"
                      letterSpacing="wide"
                      bg={active ? GRID : NAVY}
                      color={active ? NAVY : DIM}
                      border="1px solid"
                      borderColor={active ? GRID : BORDER}
                      _hover={{ borderColor: GRID, color: active ? NAVY : TEXT }}
                    >
                      {label}{' '}
                      <Box as="span" fontWeight="normal" ml={1} opacity={0.75}>
                        {hint}
                      </Box>
                    </Button>
                  );
                })}
                <Text fontFamily="mono" fontSize="10px" color="#475569" mt={1} letterSpacing="wide">
                  Scales all initially generated tasks' KC and XP goal amounts up or down. Affects
                  estimated event duration. Tasks can be edited in the next screen. This is
                  estimated for two teams of 10-12 of average playing time averaging to 10 hours per
                  person, so your mileage may vary.
                </Text>
              </FormControl>

              {/* Content selection */}
              <Box>
                <Button
                  w="full"
                  onClick={() => setContentModalOpen(true)}
                  bg={NAVY}
                  border="1px solid"
                  borderColor={contentSelections ? GRID : BORDER}
                  color={contentSelections ? GRID : '#64748b'}
                  fontFamily="mono"
                  fontSize="xs"
                  fontWeight="bold"
                  letterSpacing="wide"
                  _hover={{ borderColor: GRID, color: GRID }}
                >
                  {contentSelections
                    ? '✓ Content customized'
                    : 'Customize Ocean Content (optional)'}
                </Button>
                <Text fontFamily="mono" fontSize="10px" color="#475569" mt={1} letterSpacing="wide">
                  Choose which bosses, skills, and activities appear on ocean tiles. Defaults to all
                  content.
                </Text>
              </Box>

              {/* Submit */}
              <Box pt={2}>
                <Button
                  type="submit"
                  isLoading={loading}
                  loadingText="Launching..."
                  colorScheme="cyan"
                  w="full"
                  fontFamily="mono"
                  fontSize="xs"
                  fontWeight="bold"
                  letterSpacing="widest"
                  textTransform="uppercase"
                  bg={GRID}
                  color={NAVY}
                  _hover={{ bg: CYAN }}
                  _active={{ bg: '#0284c7' }}
                >
                  Launch Campaign
                </Button>
              </Box>
            </VStack>
          </Box>
        </VStack>
      </Box>

      {createdEventId && (
        <BSDiscordSetupModal
          isOpen
          eventId={createdEventId}
          onConfirmed={() => navigate(`/battleship/${createdEventId}`)}
          onClose={() => navigate(`/battleship/${createdEventId}`)}
        />
      )}

      <BSContentSelectionModal
        isOpen={contentModalOpen}
        onClose={() => setContentModalOpen(false)}
        currentSelections={contentSelections}
        onSave={(sel) => {
          setContentSelections(sel);
          setContentModalOpen(false);
        }}
      />
    </Box>
  );
}
