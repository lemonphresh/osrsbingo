import React, { useState } from 'react';
import { useNavigate, Navigate, Link as RouterLink } from 'react-router-dom';
import { useLoginUrl } from '../../utils/loginRedirect';
import { useMutation } from '@apollo/client';
import {
  Box,
  VStack,
  HStack,
  Text,
  Button,
  Alert,
  AlertIcon,
  Avatar,
  Icon,
} from '@chakra-ui/react';
import { AddIcon } from '@chakra-ui/icons';
import { FaDiscord } from 'react-icons/fa';
import { CREATE_WHODUNNIT_CAMPAIGN } from '../../graphql/whodunnitOperations';
import DiscordMemberInput from '../../molecules/DiscordMemberInput';
import { useAuth } from '../../providers/AuthProvider';
import { isWhodunnitEnabled } from '../../config/featureFlags';
import usePageTitle from '../../hooks/usePageTitle';
import WhodunnitDesk from '../../organisms/whodunnit/WhodunnitDesk';
import WaxSeal from '../../organisms/whodunnit/WaxSeal';
import {
  WD_COLORS,
  WD_FONTS,
  PAPER_CARD_SX,
  MANILA_FOLDER_SX,
} from '../../organisms/whodunnit/whodunnitTheme';

const MAX_TEAMMATES = 3;

// Renders when the current user has no Discord linked. Watson expects you
// to be reachable via Discord (matches battleship / champion forge policy).
function DiscordLinkGate({ user }) {
  return (
    <Box maxW="620px" mx="auto" px={5} py={12}>
      <Box sx={PAPER_CARD_SX} p={8}>
        <VStack align="stretch" spacing={5}>
          <HStack spacing={3}>
            <Icon as={FaDiscord} boxSize={7} color="#5865F2" />
            <Text
              fontFamily={WD_FONTS.typewriter}
              fontSize="lg"
              color={WD_COLORS.ink}
              fontWeight="bold"
            >
              LINK DISCORD FIRST
            </Text>
          </HStack>
          <Text fontFamily={WD_FONTS.typewriter} color={WD_COLORS.inkFaded} fontSize="sm" lineHeight="1.7">
            Watson requires all investigators to be reachable via Discord. It is not, strictly
            speaking, negotiable. Head to your profile, link your Discord account, then come back
            and open the case file.
          </Text>
          <HStack justify="flex-end" pt={2}>
            <RouterLink to="/whodunnit">
              <Button variant="ghost" color={WD_COLORS.inkFaded} fontFamily={WD_FONTS.typewriter}>
                Back
              </Button>
            </RouterLink>
            <RouterLink to={`/user/${user.id}`}>
              <Button
                bg="#5865F2"
                color="white"
                _hover={{ bg: '#4752c4' }}
                fontFamily={WD_FONTS.typewriter}
                leftIcon={<Icon as={FaDiscord} />}
              >
                Link Discord in profile
              </Button>
            </RouterLink>
          </HStack>
        </VStack>
      </Box>
    </Box>
  );
}

const WhodunnitCreatePage = () => {
  usePageTitle('New case • A Gielinor Whodunnit');
  const { user } = useAuth();
  const navigate = useNavigate();
  const loginUrl = useLoginUrl();

  // Starts empty: every teammate row is a vacant "Add an investigator" line
  // until clicked, which opens a search box in that row.
  const [teammateSlots, setTeammateSlots] = useState([]);
  const [error, setError] = useState('');

  const [createCampaign, { loading: creating }] = useMutation(CREATE_WHODUNNIT_CAMPAIGN, {
    onCompleted: (data) => {
      const id = data.createWhodunnitCampaign.campaignId;
      navigate(`/whodunnit/campaign/${id}`);
    },
    onError: (err) => setError(err.message),
    refetchQueries: ['MyWhodunnitCampaigns'],
  });

  if (!user) return <Navigate to={loginUrl} />;
  if (!isWhodunnitEnabled(user)) return <Navigate to="/" />;

  const hasDiscordLinked = Boolean(user.discordUserId);

  const addSlot = () => {
    if (teammateSlots.length >= MAX_TEAMMATES) return;
    setTeammateSlots([...teammateSlots, '']);
  };

  const setSlot = (idx, discordId) => {
    setTeammateSlots(teammateSlots.map((v, i) => (i === idx ? discordId : v)));
  };

  // Removing a row sends it back to vacant.
  const clearSlot = (idx) => {
    setTeammateSlots(teammateSlots.filter((_, i) => i !== idx));
  };

  const teammateDiscordIds = teammateSlots.map((v) => v.trim()).filter(Boolean);
  const hasDuplicates = new Set(teammateDiscordIds).size !== teammateDiscordIds.length;
  const includesSelf = user.discordUserId
    ? teammateDiscordIds.includes(String(user.discordUserId))
    : false;

  const onSubmit = () => {
    setError('');
    if (hasDuplicates) {
      setError('Duplicate teammate.');
      return;
    }
    if (includesSelf) {
      setError("You're already on the team, no need to add yourself.");
      return;
    }
    // Agency name is collected inside the story at Node 1 — server defaults
    // to "Untitled Case" until then.
    createCampaign({ variables: { teammateDiscordIds } });
  };

  const leadName = user.rsn || user.displayName || user.username;
  const leadAvatarUrl =
    user.discordAvatar && user.discordUserId
      ? `https://cdn.discordapp.com/avatars/${user.discordUserId}/${user.discordAvatar}.png`
      : undefined;
  const vacantCount = MAX_TEAMMATES - teammateSlots.length;
  const teamSize = 1 + teammateDiscordIds.length;

  return (
    <WhodunnitDesk>
      {!hasDiscordLinked ? (
        <DiscordLinkGate user={user} />
      ) : (
        <Box maxW="860px" mx="auto" px={{ base: 4, md: 5 }} py={{ base: 8, md: 12 }}>
          <VStack spacing={8} align="stretch">
            <Box>
              <Text
                fontFamily={WD_FONTS.typewriter}
                fontSize="10px"
                letterSpacing="0.4em"
                color={WD_COLORS.brassLight}
                textTransform="uppercase"
                mb={1}
              >
                New Case File
              </Text>
              <Text
                as="h1"
                fontFamily={WD_FONTS.heading}
                fontSize={{ base: '3xl', md: '4xl' }}
                fontStyle="italic"
                color={WD_COLORS.paper}
                lineHeight="1.1"
              >
                Open a new investigation
              </Text>
              <Text
                fontFamily={WD_FONTS.typewriter}
                color={WD_COLORS.brass}
                mt={3}
                fontSize="sm"
                lineHeight="1.7"
                maxW="600px"
              >
                Sign up to three teammates onto the case, or work it alone. Watson will ask for
                your agency name once the file is open.
              </Text>
            </Box>

            {/* Manila folder with a tab, holding a sheet of case-file paper */}
            <Box position="relative" pt="30px">
              <Box
                position="absolute"
                top={0}
                left={{ base: '16px', md: '28px' }}
                h="34px"
                px={5}
                bg={WD_COLORS.manila}
                border="1px solid"
                borderColor={WD_COLORS.manilaEdge}
                borderBottom="none"
                borderTopRadius="6px"
                display="flex"
                alignItems="center"
              >
                <Text
                  fontFamily={WD_FONTS.typewriter}
                  fontSize="xs"
                  letterSpacing="0.2em"
                  color={WD_COLORS.ink}
                  textTransform="uppercase"
                >
                  Case No. pending
                </Text>
              </Box>

              <Box sx={MANILA_FOLDER_SX} p={{ base: 3, md: 4 }}>
                <Box sx={PAPER_CARD_SX} p={{ base: 5, md: 8 }} transform="rotate(-0.4deg)">
                  <Box
                    position="absolute"
                    top={{ base: '-18px', md: '-22px' }}
                    right={{ base: '12px', md: '28px' }}
                    zIndex={1}
                    display={{ base: 'none', sm: 'block' }}
                  >
                    <WaxSeal label="New" size={68} rotate={10} />
                  </Box>

                  <Text
                    fontFamily={WD_FONTS.typewriter}
                    fontSize="xs"
                    letterSpacing="0.25em"
                    textTransform="uppercase"
                    color={WD_COLORS.wax}
                    mb={1}
                  >
                    Investigators on file
                  </Text>
                  <HStack justify="space-between" align="baseline" mb={5} pr={{ sm: '70px' }}>
                    <Text
                      fontFamily={WD_FONTS.heading}
                      fontStyle="italic"
                      fontSize={{ base: 'xl', md: '2xl' }}
                      color={WD_COLORS.ink}
                    >
                      The Agency Roster
                    </Text>
                    <Text fontFamily={WD_FONTS.typewriter} fontSize="xs" color={WD_COLORS.inkPencil}>
                      {teamSize} of {MAX_TEAMMATES + 1}
                    </Text>
                  </HStack>

                  <VStack align="stretch" spacing={0}>
                    {/* No. 1: you, always */}
                    <RosterRow number={1} label="Lead investigator">
                      <HStack spacing={3} minH="40px">
                        <Avatar
                          size="sm"
                          src={leadAvatarUrl}
                          name={user.discordUsername || leadName}
                          bg={leadAvatarUrl ? 'transparent' : '#5865F2'}
                          color="white"
                          border="2px solid"
                          borderColor={WD_COLORS.paperShadow}
                        />
                        <Box>
                          <HStack spacing={2} align="baseline">
                            <Text fontFamily={WD_FONTS.hand} fontSize="2xl" color={WD_COLORS.ink} lineHeight="1">
                              {leadName}
                            </Text>
                            <Text fontFamily={WD_FONTS.typewriter} fontSize="xs" color={WD_COLORS.inkPencil}>
                              (you)
                            </Text>
                          </HStack>
                          {user.discordUsername && (
                            <Text fontFamily={WD_FONTS.typewriter} fontSize="xs" color={WD_COLORS.inkPencil} mt={0.5}>
                              @{user.discordUsername}
                            </Text>
                          )}
                        </Box>
                      </HStack>
                    </RosterRow>

                    {teammateSlots.map((discordId, idx) => (
                      <RosterRow key={idx} number={idx + 2} label="Investigator">
                        <DiscordMemberInput
                          value={discordId}
                          onChange={(id) => setSlot(idx, id || '')}
                          onRemove={() => clearSlot(idx)}
                          showRemove
                          colorMode="wd"
                          tip={null}
                          autoFocus={idx === teammateSlots.length - 1}
                          isDuplicateInForm={
                            discordId
                              ? teammateDiscordIds.filter((d) => d === discordId).length > 1
                              : false
                          }
                        />
                      </RosterRow>
                    ))}

                    {Array.from({ length: vacantCount }).map((_, i) => {
                      const number = teammateSlots.length + 2 + i;
                      return (
                        <RosterRow key={`vacant-${number}`} number={number} label="Vacant" faded={i > 0}>
                          {i === 0 ? (
                            <Button
                              leftIcon={<AddIcon boxSize={2.5} />}
                              size="sm"
                              variant="ghost"
                              onClick={addSlot}
                              color={WD_COLORS.inkFaded}
                              fontFamily={WD_FONTS.typewriter}
                              px={2}
                              _hover={{ bg: 'rgba(0,0,0,0.05)', color: WD_COLORS.ink }}
                            >
                              Add an investigator
                            </Button>
                          ) : (
                            <Box minH="32px" />
                          )}
                        </RosterRow>
                      );
                    })}
                  </VStack>

                  <HStack spacing={2} mt={4} color={WD_COLORS.inkPencil}>
                    <Icon as={FaDiscord} boxSize={3.5} />
                    <Text fontFamily={WD_FONTS.typewriter} fontSize="xs" lineHeight="1.6">
                      Search by RSN, Discord name, or Discord ID. Teammates need a site account with
                      Discord linked.
                    </Text>
                  </HStack>

                  <Text
                    fontFamily={WD_FONTS.hand}
                    fontSize="xl"
                    color={WD_COLORS.inkPencil}
                    mt={5}
                    transform="rotate(-1.5deg)"
                  >
                    Solo is perfectly acceptable. I work alone. Mostly. ~W
                  </Text>

                  {error && (
                    <Alert
                      status="error"
                      mt={5}
                      borderRadius="2px"
                      bg="rgba(158, 42, 46, 0.12)"
                      color={WD_COLORS.ink}
                      borderLeft="3px solid"
                      borderLeftColor={WD_COLORS.wax}
                      fontFamily={WD_FONTS.typewriter}
                      fontSize="sm"
                    >
                      <AlertIcon color={WD_COLORS.wax} />
                      {error}
                    </Alert>
                  )}

                  <Box borderTop="1px dashed" borderColor={WD_COLORS.paperShadow} mt={6} pt={5}>
                    <HStack justify="flex-end" spacing={3}>
                      <Button
                        variant="ghost"
                        onClick={() => navigate('/whodunnit')}
                        color={WD_COLORS.inkFaded}
                        fontFamily={WD_FONTS.typewriter}
                        _hover={{ bg: 'rgba(0,0,0,0.05)', color: WD_COLORS.ink }}
                      >
                        Cancel
                      </Button>
                      <Button
                        onClick={onSubmit}
                        isLoading={creating}
                        size="lg"
                        bg={WD_COLORS.wax}
                        color={WD_COLORS.paper}
                        _hover={{ bg: WD_COLORS.waxHighlight }}
                        _active={{ bg: WD_COLORS.waxDeep }}
                        fontFamily={WD_FONTS.typewriter}
                        letterSpacing="0.05em"
                        boxShadow="0 2px 0 rgba(0,0,0,0.25)"
                      >
                        {teamSize === 1 ? 'Begin the investigation, alone' : 'Begin the investigation'}
                      </Button>
                    </HStack>
                  </Box>
                </Box>
              </Box>
            </Box>
          </VStack>
        </Box>
      )}
    </WhodunnitDesk>
  );
};

// One numbered line on the roster sheet. Number + small caps label on the
// left, content on the right, ruled line underneath like a printed form.
function RosterRow({ number, label, faded = false, children }) {
  return (
    <HStack
      align={{ base: 'stretch', md: 'center' }}
      flexDirection={{ base: 'column', md: 'row' }}
      spacing={{ base: 1, md: 4 }}
      py={3}
      borderBottom="1px solid"
      borderColor="rgba(120, 98, 74, 0.35)"
      opacity={faded ? 0.45 : 1}
    >
      <HStack spacing={2} minW={{ md: '170px' }} flexShrink={0}>
        <Text fontFamily={WD_FONTS.typewriter} fontSize="sm" color={WD_COLORS.wax}>
          No. {number}
        </Text>
        <Text
          fontFamily={WD_FONTS.typewriter}
          fontSize="10px"
          letterSpacing="0.15em"
          textTransform="uppercase"
          color={WD_COLORS.inkPencil}
        >
          {label}
        </Text>
      </HStack>
      <Box flex={1} minW={0}>
        {children}
      </Box>
    </HStack>
  );
}

export default WhodunnitCreatePage;
