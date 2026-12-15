import {
  Flex,
  Icon,
  Image,
  Text,
  Box,
  IconButton,
  Collapse,
  VStack,
  HStack,
  Badge,
  Switch,
} from '@chakra-ui/react';
import HubButton from '../atoms/HubButton';
import Chip from '../atoms/Chip';
import React, { useState, useEffect } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useLoginUrl } from '../utils/loginRedirect';
import { useQuery } from '@apollo/client';
import theme from '../theme';
import GemLogo from '../assets/gemlogo-small.png';
import GnomeChild from '../assets/gnomechild-small.webp';
import Lemon from '../assets/selfie.webp';
import { useAuth } from '../providers/AuthProvider';
import { css } from '@emotion/react';
import { MdContactSupport, MdClose, MdDoorBack } from 'react-icons/md';
import { GET_PENDING_INVITATIONS } from '../graphql/queries';
import { GET_UNREAD_GROUP_NOTIFICATION_COUNT } from '../graphql/groupDashboardOperations';
import { FaHeart } from 'react-icons/fa';
import {
  isBattleshipEnabled,
  isBlindDraftEnabled,
  isChampionForgeEnabled,
  isGielinorRushEnabled,
  isGroupDashboardEnabled,
  isWhodunnitEnabled,
  isWhodunnitSeason,
  useFeatureFlagRevision,
} from '../config/featureFlags';
import PleaseEffect from '../atoms/PleaseEffect';
import HolidayEmojiFall, {
  HOLIDAY_PREF_KEY,
  HOLIDAY_PREF_EVENT,
  isHolidayActive,
} from '../atoms/HolidayEmojiFall';
import { trackSupportLink } from '../utils/supportTracking';
import SupportMeter from './SupportMeter';
import RecentTipsTicker from './RecentTipsTicker';

const BANNER_STORAGE_KEY = 'navbarBannerDismissed';
const JUNE_BANNER_KEY = 'navbarJuneBannerDismissed';
const DECEMBER_BANNER_KEY = 'navbarDecemberBannerDismissed';
const BANNER_DURATION_MS = 24 * 60 * 60 * 1000;

const NavBar = () => {
  const { user, logout } = useAuth();
  const loginUrl = useLoginUrl();
  useFeatureFlagRevision();
  const [isBannerOpen, setIsBannerOpen] = useState(false);
  const [isJuneBannerOpen, setIsJuneBannerOpen] = useState(false);
  const [isDecemberBannerOpen, setIsDecemberBannerOpen] = useState(false);
  const [isNavMenuOpen, setIsNavMenuOpen] = useState(false);
  const [holidayEmojisOn, setHolidayEmojisOn] = useState(
    () => !localStorage.getItem(HOLIDAY_PREF_KEY)
  );

  const { data: invitationsData } = useQuery(GET_PENDING_INVITATIONS, {
    skip: !user,
  });

  const { data: unreadData } = useQuery(GET_UNREAD_GROUP_NOTIFICATION_COUNT, {
    skip: !user || !isGroupDashboardEnabled(user),
    pollInterval: 10 * 60 * 1000, // 10 min
  });

  const pendingInviteCount = invitationsData?.getPendingInvitations?.length || 0;
  const unreadGroupCount = unreadData?.getUnreadGroupNotificationCount || 0;
  const totalBadgeCount = pendingInviteCount + unreadGroupCount;

  useEffect(() => {
    const initBanner = (key, setter) => {
      const ts = localStorage.getItem(key);
      if (ts) {
        if (Date.now() - parseInt(ts, 10) >= BANNER_DURATION_MS) {
          localStorage.removeItem(key);
          setter(true);
        }
      } else {
        setter(true);
      }
    };
    initBanner(BANNER_STORAGE_KEY, setIsBannerOpen);
    initBanner(JUNE_BANNER_KEY, setIsJuneBannerOpen);
    initBanner(DECEMBER_BANNER_KEY, setIsDecemberBannerOpen);
  }, []);

  const handleCloseBanner = () => {
    setIsBannerOpen(false);
    localStorage.setItem(BANNER_STORAGE_KEY, Date.now().toString());
  };

  const handleCloseJuneBanner = () => {
    setIsJuneBannerOpen(false);
    localStorage.setItem(JUNE_BANNER_KEY, Date.now().toString());
  };

  const handleCloseDecemberBanner = () => {
    setIsDecemberBannerOpen(false);
    localStorage.setItem(DECEMBER_BANNER_KEY, Date.now().toString());
  };

  const isJune = new Date().getMonth() === 5;
  const canSeeSeasonal = isWhodunnitEnabled(user) && isWhodunnitSeason();
  const showDecemberBanner = canSeeSeasonal && isDecemberBannerOpen;
  const showJuneBanner = !showDecemberBanner && isJune && isJuneBannerOpen;
  const showDefaultBanner = !showDecemberBanner && !showJuneBanner && isBannerOpen;

  return (
    // data-site-header lets full-screen overlays (i.e. the whodunnit
    // envelope) start below the banners + nav instead of covering them.
    <Box data-site-header>
      {/* December / A Gielinor Whodunnit banner */}
      <Collapse in={showDecemberBanner} animateOpacity>
        <Box
          background="linear-gradient(135deg, #1a0a08 0%, #2e1a0d 45%, #0d1f14 100%)"
          borderBottom="3px solid"
          borderColor="#c9a04c"
          color="white"
          paddingX={['14px', '32px']}
          paddingY="14px"
          // Extra right padding on mobile so the close X doesn't sit over
          // the title text.
          paddingRight={['40px', '32px']}
          position="relative"
        >
          <IconButton
            aria-label="Close banner"
            position="absolute"
            right={2}
            top={2}
            icon={<MdClose />}
            size="sm"
            variant="ghost"
            color="white"
            opacity={0.5}
            onClick={handleCloseDecemberBanner}
            _hover={{ opacity: 1, backgroundColor: 'rgba(255, 255, 255, 0.1)' }}
          />
          <Flex
            direction={['column', 'row']}
            alignItems={['stretch', 'center']}
            gap={[3, 5]}
            maxW="950px"
            margin="0 auto"
          >
            <VStack align="start" spacing={1} flex={1} minW={0}>
              <Text fontSize={['sm', 'md']} fontWeight="bold">
                <Text as="span" color="#e6c976">
                  ☃️ A Gielinor Whodunnit ☃️
                </Text>{' '}
                is live!
              </Text>
              <Text fontSize={['xs', 'sm']} opacity={0.85}>
                Watson has a case: Snowflake's holiday gift for My Arm has gone missing. Grab up to
                3 friends and investigate. Solve clue-like puzzles all over Gielinor, playable at
                your own pace through the holidays. Stay safe!
              </Text>
            </VStack>
            <Box flexShrink={0} w={['100%', 'auto']}>
              <Link to="/whodunnit" style={{ display: 'block', width: '100%' }}>
                <Flex
                  as="span"
                  align="center"
                  justify="center"
                  gap={2}
                  backgroundColor="#9e2a2e"
                  border="1px solid #c44046"
                  color="#f4ead0"
                  paddingX={5}
                  paddingY={2}
                  borderRadius="md"
                  fontWeight="semibold"
                  fontSize="sm"
                  _hover={{ backgroundColor: '#c44046' }}
                  whiteSpace="nowrap"
                  w="100%"
                >
                  Open the case file →
                </Flex>
              </Link>
            </Box>
          </Flex>
        </Box>
      </Collapse>

      {/* June / Pride Month banner */}
      <Collapse in={showJuneBanner} animateOpacity>
        <Box
          background="linear-gradient(135deg, #1a0a2e 0%, #0d1a2e 50%, #0a1a0d 100%)"
          borderBottom="3px solid"
          borderColor="transparent"
          borderImage="linear-gradient(to right, #e74c3c, #e67e22, #f1c40f, #2ecc71, #3498db, #6c5ce7, #d63af9) 1"
          color="white"
          paddingX={['16px', '32px']}
          paddingY="14px"
          position="relative"
        >
          <IconButton
            aria-label="Close banner"
            position="absolute"
            right={3}
            top={3}
            icon={<MdClose />}
            size="sm"
            variant="ghost"
            color="white"
            opacity={0.5}
            onClick={handleCloseJuneBanner}
            _hover={{ opacity: 1, backgroundColor: 'rgba(255, 255, 255, 0.1)' }}
          />
          <Flex
            direction={['column', 'row']}
            alignItems={['flex-start', 'center']}
            gap={[3, 5]}
            maxW="950px"
            margin="0 auto"
          >
            <HStack spacing={4} alignItems="center" flex={1}>
              <Box
                borderRadius="50%"
                overflow="hidden"
                flexShrink={0}
                width={['52px', '60px']}
                height={['52px', '60px']}
                border="2px solid rgba(255,255,255,0.25)"
              >
                <Image alt="Lemon" src={Lemon} width="100%" height="100%" objectFit="cover" />
              </Box>
              <VStack align="start" spacing={1} flex={1}>
                <Text fontSize={['sm', 'md']} fontWeight="bold">
                  🏳️‍🌈{' '}
                  <Text as="span" color="pink.300">
                    Happy Pride Month, 'Scapers!
                  </Text>{' '}
                  <Text>
                    Any support this month goes to{' '}
                    <Text
                      as="a"
                      href="https://www.thetrevorproject.org/"
                      target="_blank"
                      rel="noopener noreferrer"
                      color="teal.300"
                      fontWeight="semibold"
                      textDecoration="underline"
                    >
                      The Trevor Project
                    </Text>
                    , the world's largest suicide prevention organization for LGBTQIA+ youth.
                  </Text>
                </Text>
              </VStack>
            </HStack>
            <Flex gap={3} flexShrink={0} align="center" w={['100%', 'auto']}>
              <PleaseEffect>
                <Link to="/support" onClick={() => trackSupportLink('banner-pride')}>
                  <Flex
                    as="span"
                    align="center"
                    gap={2}
                    backgroundColor="rgba(244, 211, 94, 0.15)"
                    border="1px solid rgba(244, 211, 94, 0.35)"
                    color={theme.colors.yellow[300]}
                    paddingX={4}
                    paddingY={2}
                    borderRadius="md"
                    fontWeight="semibold"
                    fontSize="sm"
                    _hover={{ backgroundColor: 'rgba(244, 211, 94, 0.25)' }}
                    whiteSpace="nowrap"
                  >
                    <FaHeart color={theme.colors.red[400]} /> Support
                  </Flex>
                </Link>
              </PleaseEffect>
            </Flex>
          </Flex>
        </Box>
      </Collapse>

      {/* Regular support banner */}
      <Collapse in={showDefaultBanner} animateOpacity>
        <Box
          background="linear-gradient(120deg, #1b1533 0%, #2a1a4a 40%, #1f2a4c 75%, #0f2a3a 100%)"
          borderBottom="3px solid transparent"
          borderImage="linear-gradient(to right, #f4d35e 0%, #f6a45c 40%, #e07a5f 70%, #f4d35e 100%) 1"
          color="white"
          paddingX={['16px', '32px']}
          paddingY="16px"
          position="relative"
          overflow="hidden"
          boxShadow="0 4px 24px rgba(224, 122, 95, 0.15), inset 0 1px 0 rgba(255,255,255,0.06)"
          _before={{
            content: '""',
            position: 'absolute',
            inset: 0,
            background:
              'radial-gradient(circle at 20% 30%, rgba(244, 211, 94, 0.08) 0%, transparent 55%), radial-gradient(circle at 85% 70%, rgba(224, 122, 95, 0.10) 0%, transparent 55%)',
            pointerEvents: 'none',
          }}
        >
          {/* Twinkles / floating bokeh — pure decorative, no interaction. */}
          <Box
            aria-hidden
            position="absolute"
            inset={0}
            pointerEvents="none"
            zIndex={1}
            css={css`
              /* Two overlapping layers of soft glowing "bokeh" spots that drift
                 slowly and pulse in brightness. Larger, softer, higher-contrast
                 than typical pixel-dot twinkles so they're actually noticeable
                 on top of a busy gradient. */
              &::before,
              &::after {
                content: '';
                position: absolute;
                inset: 0;
                background-repeat: no-repeat;
                mix-blend-mode: screen;
                filter: blur(0.3px);
                will-change: transform, opacity;
              }
              &::before {
                background-image: radial-gradient(
                    circle 10px at 8% 40%,
                    rgba(244, 211, 94, 0.95),
                    transparent 70%
                  ),
                  radial-gradient(circle 6px at 22% 72%, rgba(255, 236, 179, 0.9), transparent 70%),
                  radial-gradient(circle 14px at 36% 30%, rgba(224, 122, 95, 0.7), transparent 70%),
                  radial-gradient(circle 8px at 50% 78%, rgba(255, 255, 255, 0.85), transparent 70%),
                  radial-gradient(circle 12px at 64% 44%, rgba(244, 211, 94, 0.8), transparent 70%),
                  radial-gradient(circle 7px at 78% 68%, rgba(255, 236, 179, 0.85), transparent 70%),
                  radial-gradient(circle 5px at 90% 32%, rgba(255, 255, 255, 0.9), transparent 70%),
                  radial-gradient(circle 11px at 96% 82%, rgba(224, 122, 95, 0.65), transparent 70%);
                animation: bokehDriftA 42s ease-in-out infinite,
                  bokehTwinkleA 6s ease-in-out infinite;
              }
              &::after {
                background-image: radial-gradient(
                    circle 8px at 14% 66%,
                    rgba(255, 255, 255, 0.75),
                    transparent 70%
                  ),
                  radial-gradient(circle 13px at 28% 24%, rgba(244, 211, 94, 0.7), transparent 70%),
                  radial-gradient(circle 6px at 42% 54%, rgba(224, 122, 95, 0.85), transparent 70%),
                  radial-gradient(circle 10px at 56% 32%, rgba(255, 236, 179, 0.7), transparent 70%),
                  radial-gradient(circle 5px at 70% 74%, rgba(255, 255, 255, 0.85), transparent 70%),
                  radial-gradient(circle 15px at 84% 50%, rgba(244, 211, 94, 0.65), transparent 70%),
                  radial-gradient(circle 7px at 92% 62%, rgba(255, 236, 179, 0.8), transparent 70%);
                animation: bokehDriftB 56s ease-in-out infinite,
                  bokehTwinkleB 8s ease-in-out infinite;
                animation-delay: -14s, -3s;
              }
              @keyframes bokehDriftA {
                0% {
                  transform: translate(0, 0);
                }
                50% {
                  transform: translate(-30px, 8px);
                }
                100% {
                  transform: translate(0, 0);
                }
              }
              @keyframes bokehDriftB {
                0% {
                  transform: translate(0, 0);
                }
                50% {
                  transform: translate(24px, -6px);
                }
                100% {
                  transform: translate(0, 0);
                }
              }
              @keyframes bokehTwinkleA {
                0%,
                100% {
                  opacity: 0.45;
                }
                50% {
                  opacity: 1;
                }
              }
              @keyframes bokehTwinkleB {
                0%,
                100% {
                  opacity: 0.35;
                }
                50% {
                  opacity: 0.85;
                }
              }
              @media (prefers-reduced-motion: reduce) {
                &::before,
                &::after {
                  animation: none;
                  opacity: 0.65;
                }
              }
            `}
          />
          <IconButton
            aria-label="Close banner"
            position="absolute"
            right={3}
            top={3}
            icon={<MdClose />}
            size="sm"
            variant="ghost"
            color="white"
            opacity={0.5}
            onClick={handleCloseBanner}
            _hover={{ opacity: 1, backgroundColor: 'rgba(255, 255, 255, 0.1)' }}
          />
          <Flex
            direction={['column', 'row']}
            alignItems={['flex-start', 'center']}
            gap={[4, 5]}
            maxW="950px"
            margin="0 auto"
          >
            <HStack spacing={4} alignItems="center">
              <Box
                borderRadius="50%"
                overflow="hidden"
                flexShrink={0}
                width={['60px', '70px']}
                height={['60px', '70px']}
                border="3px solid rgba(255,255,255,0.2)"
              >
                <Image
                  alt="Blonde person with makeup and dimples"
                  src={Lemon}
                  width="100%"
                  height="100%"
                  objectFit="cover"
                />
              </Box>
              <VStack align="start" spacing={1} flex={1}>
                <Text fontSize={['sm', 'md']} display={['block', 'block', 'none']}>
                  <Text as="span" color={theme.colors.yellow[400]} fontWeight="semibold">
                    Enjoying the site?
                  </Text>{' '}
                  Solo dev, no ads, just server bills. Any support keeps it running 💛
                </Text>
                <Text fontSize="md" display={['none', 'none', 'block']}>
                  <Text as="span" color={theme.colors.yellow[400]} fontWeight="semibold">
                    Enjoying the site? 🍋
                  </Text>{' '}
                  I'm Lemon, the solo dev keeping this place ad-free, investor-free, and tragically
                  running on actual server bills. If your clan calls it home, any support helps a
                  ton.
                </Text>
                {isBattleshipEnabled(user) ? (
                  <Text fontSize={['xs', 'sm']} opacity={0.6}>
                    Also... OSRS Battleship is live! :-) Check out <strong>Battleship</strong> for a
                    fun big team event type.
                  </Text>
                ) : isChampionForgeEnabled(user) ? (
                  <Text fontSize={['xs', 'sm']} opacity={0.6}>
                    Also, event runners, go check out <strong>Champion Forge</strong>! I've been
                    hard at work on this one :) ⚔️
                  </Text>
                ) : (
                  <Text fontSize={['xs', 'sm']} opacity={0.6}>
                    <strong>Battleship</strong> is coming soon... Big two-team OSRS competition ⚓
                  </Text>
                )}
                <SupportMeter skip={!showDefaultBanner} />
                <RecentTipsTicker skip={!showDefaultBanner} />
              </VStack>
            </HStack>
            <Flex
              justifyContent="center"
              flexDirection={['row', 'column']}
              alignItems="center"
              gap={3}
              flexShrink={0}
              w={['100%', 'auto']}
            >
              <PleaseEffect>
                <Link to="/support" onClick={() => trackSupportLink('banner-support')}>
                  <Flex
                    as="span"
                    align="center"
                    gap={2}
                    backgroundColor={theme.colors.yellow[400]}
                    color="gray.900"
                    paddingX={5}
                    paddingY={2}
                    borderRadius="md"
                    fontWeight="semibold"
                    fontSize="sm"
                    _hover={{ backgroundColor: theme.colors.yellow[300] }}
                  >
                    <FaHeart color={theme.colors.red[500]} /> Support
                  </Flex>
                </Link>
              </PleaseEffect>
              {isBattleshipEnabled(user) ? (
                <Link to="/battleship">
                  <Text color={theme.colors.yellow[400]} fontSize="sm" textAlign="center">
                    Battleship →
                  </Text>
                </Link>
              ) : isChampionForgeEnabled(user) ? (
                <Link to="/champion-forge">
                  <Text color={theme.colors.yellow[400]} fontSize="sm" textAlign="center">
                    Champion Forge →
                  </Text>
                </Link>
              ) : (
                <HStack spacing={1}>
                  <Text color={theme.colors.gray[400]} fontSize="sm" textAlign="center">
                    Battleship
                  </Text>
                  <Chip variant="warn" size="sm">
                    Soon
                  </Chip>
                </HStack>
              )}
            </Flex>
          </Flex>
        </Box>
      </Collapse>

      {/* Main Navigation Bar */}
      <Box position="relative" zIndex={20}>
        <Flex
          alignItems="center"
          backgroundColor={`rgba(50, 104, 107, 1)`}
          borderBottom={`4px ${theme.colors.teal[800]} solid`}
          boxShadow="4px 4px 8px 2px rgba(0, 0, 0, 0.07)"
          color={theme.colors.gray[200]}
          justifyContent="space-between"
          paddingX={['16px', '32px']}
          paddingY="16px"
          position="relative"
          zIndex={5}
        >
          <Link style={{ display: 'flex', alignItems: 'center' }} to="/faq">
            <Icon
              aria-hidden
              as={MdContactSupport}
              color={theme.colors.blue[300]}
              height={['48px', '32px']}
              width={['48px', '32px']}
            />
            <Text display={['none', 'block']} fontWeight="semibold" marginLeft="8px">
              faq
            </Text>
          </Link>
          {/* Arc text around the bottom of the gem circle — desktop only */}
          <Box
            display={['none', 'block']}
            position="absolute"
            left="50%"
            top="50%"
            transform="translate(-50%, -50%)"
            marginTop="25px"
            pointerEvents="none"
            zIndex={6}
          >
            {/* SVG is 120×120; the 100px circle maps to center=(60,60) r=50.
              Arc radius 56 places text just outside the circle's bottom rim. */}
            <svg width="120" height="120" viewBox="0 0 120 120">
              <defs>
                <path id="navBottomArc" d="M 4,60 A 56,56 0 0,0 116,60" />
              </defs>
              <text
                fill={theme.colors.teal[100]}
                fontSize="8"
                fontWeight="800"
                letterSpacing="3"
                textAnchor="middle"
                fontFamily="sans-serif"
              >
                <textPath href="#navBottomArc" startOffset="50%">
                  OSRS BINGO HUB
                </textPath>
              </text>
            </svg>
          </Box>

          <Flex
            alignItems="center"
            backgroundColor={theme.colors.gray[400]}
            borderRadius="50%"
            boxShadow="4px 4px 8px 2px rgba(0, 0, 0, 0.07)"
            css={css`
              position: absolute;
              background: ${theme.colors.teal[600]};
              border-radius: 50%;
              overflow: hidden;
              cursor: pointer;

              &::before {
                content: '';
                zindex: 0;
                position: absolute;
                top: 0;
                left: 0;
                right: 0;
                bottom: 0;
                background: linear-gradient(
                  120deg,
                  rgba(255, 255, 255, 0.3) 25%,
                  rgba(0, 0, 0, 0.1) 50%,
                  rgba(255, 255, 255, 0.3) 75%
                );
                background-size: 200% 100%;
                transition: background 0.4s ease;
                pointer-events: none;
              }

              &:hover::before {
                animation: glimmer 1.5s infinite linear;
              }

              @keyframes glimmer {
                0% {
                  background-position: -200% 0;
                }
                100% {
                  background-position: 200% 0;
                }
              }
            `}
            height={['125px', '100px']}
            justifyContent="center"
            marginTop={['3px', '25px']}
            padding="8px"
            position="absolute"
            left="50%"
            top="50%"
            transform="translate(-50%, -50%)"
            width={['125px', '100px']}
          >
            <NavLink
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                height: '100%',
                width: '100%',
              }}
              to={user ? `/user/${user.id}` : '/'}
              aria-label="Home"
            >
              <Image
                aria-hidden
                height={['110px', '80px']}
                src={GemLogo}
                width={['110px', '80px']}
                loading="lazy"
              />
            </NavLink>
          </Flex>

          {user ? (
            <>
              {/* Backdrop */}
              {isNavMenuOpen && (
                <Box
                  position="fixed"
                  inset="0"
                  zIndex={98}
                  backgroundColor="rgba(0,0,0,0.45)"
                  onClick={() => setIsNavMenuOpen(false)}
                />
              )}

              {/* Trigger */}
              <Box
                cursor="pointer"
                display="flex"
                alignItems="center"
                position="relative"
                onClick={() => setIsNavMenuOpen((v) => !v)}
                _hover={{ opacity: 0.8 }}
              >
                <Text display={['none', 'block']} fontWeight="semibold" marginRight="8px">
                  {user.username}
                </Text>
                <Box position="relative">
                  <Image
                    aria-hidden
                    height={['48px', '32px']}
                    src={GnomeChild}
                    width={['48px', '32px']}
                  />
                  {totalBadgeCount > 0 && (
                    <Badge
                      position="absolute"
                      top="-4px"
                      right="-4px"
                      backgroundColor={theme.colors.red[500]}
                      color="white"
                      borderRadius="full"
                      fontSize="10px"
                      fontWeight="semibold"
                      minWidth="18px"
                      height="18px"
                      display="flex"
                      alignItems="center"
                      justifyContent="center"
                      boxShadow="0 2px 4px rgba(0,0,0,0.3)"
                    >
                      {totalBadgeCount > 9 ? '9+' : totalBadgeCount}
                    </Badge>
                  )}
                </Box>
              </Box>

              {/* Slide-in drawer */}
              <Box
                position="fixed"
                top="0"
                right="0"
                height="100vh"
                width="260px"
                zIndex={99}
                backgroundColor="#0d1520"
                borderLeft="3px solid rgba(50, 104, 107, 0.8)"
                boxShadow={isNavMenuOpen ? '-8px 0 40px rgba(0,0,0,0.8)' : 'none'}
                display="flex"
                flexDirection="column"
                transform={isNavMenuOpen ? 'translateX(0)' : 'translateX(100%)'}
                transition="transform 0.22s cubic-bezier(0.4, 0, 0.2, 1)"
              >
                {/* Drawer header */}
                <Box
                  padding="20px 16px 16px"
                  borderBottom="1px solid rgba(255,255,255,0.08)"
                  display="flex"
                  alignItems="center"
                  justifyContent="space-between"
                >
                  <HStack spacing={3}>
                    <Image src={GnomeChild} height="28px" width="28px" aria-hidden />
                    <Text fontWeight="semibold" color="white" fontSize="sm">
                      {user.username}
                    </Text>
                  </HStack>
                  <IconButton
                    icon={<MdClose />}
                    size="sm"
                    variant="ghost"
                    color="white"
                    opacity={0.5}
                    onClick={() => setIsNavMenuOpen(false)}
                    aria-label="Close menu"
                    _hover={{ opacity: 1, backgroundColor: 'rgba(255,255,255,0.1)' }}
                  />
                </Box>

                {/* Holiday toggle */}
                {isHolidayActive() && (
                  <Box
                    paddingX="20px"
                    paddingY="10px"
                    borderBottom="1px solid rgba(255,255,255,0.08)"
                    display="flex"
                    alignItems="center"
                    justifyContent="space-between"
                  >
                    <Text fontSize="xs" color="rgba(255,255,255,0.5)">
                      Holiday emojis
                    </Text>
                    <Switch
                      size="sm"
                      colorScheme="teal"
                      isChecked={holidayEmojisOn}
                      onChange={() => {
                        const next = !holidayEmojisOn;
                        setHolidayEmojisOn(next);
                        if (next) localStorage.removeItem(HOLIDAY_PREF_KEY);
                        else localStorage.setItem(HOLIDAY_PREF_KEY, '1');
                        window.dispatchEvent(new Event(HOLIDAY_PREF_EVENT));
                      }}
                    />
                  </Box>
                )}

                {/* Drawer items */}
                <Box overflowY="auto" flex={1} paddingBottom="16px">
                  {[
                    ...(canSeeSeasonal
                      ? [
                          {
                            section: 'Seasonal',
                            items: [
                              {
                                label: 'A Gielinor Whodunnit',
                                to: '/whodunnit',
                                isNew: true,
                              },
                            ],
                          },
                        ]
                      : []),
                    {
                      section: 'My Stuff',
                      items: [
                        { label: 'My Account', to: `/user/${user.id}` },
                        { label: 'My Boards', to: '/bingo' },
                        ...(isGroupDashboardEnabled(user)
                          ? [
                              {
                                label: 'My Group Activity',
                                to: '/group/activity',
                                hasNotif: unreadGroupCount > 0,
                              },
                            ]
                          : []),
                      ],
                    },
                    {
                      section: 'Create Events',
                      items: [
                        { label: 'Bingo Creator', to: '/boards/create' },
                        ...(isGielinorRushEnabled(user)
                          ? [{ label: 'Gielinor Rush', to: '/gielinor-rush' }]
                          : []),
                        ...(isBattleshipEnabled(user)
                          ? [{ label: 'Battleship', to: '/battleship' }]
                          : []),
                        ...(isChampionForgeEnabled(user)
                          ? [{ label: 'Champion Forge', to: '/champion-forge', isNew: true }]
                          : []),
                        ...(isGroupDashboardEnabled(user)
                          ? [{ label: 'Group Dashboard', to: '/group' }]
                          : []),
                      ],
                    },
                    {
                      section: 'Tools',
                      items: [
                        { label: 'Team Balancer', to: '/team-balancer' },
                        ...(isBlindDraftEnabled(user)
                          ? [{ label: 'Blind Draft', to: '/blind-draft' }]
                          : []),
                      ],
                    },
                    {
                      section: 'Discover',
                      items: [
                        { label: 'Browse All Boards', to: '/boards' },
                        ...(isGielinorRushEnabled(user)
                          ? [{ label: 'Active GR Events', to: '/gielinor-rush/active' }]
                          : []),
                        ...(isChampionForgeEnabled(user)
                          ? [{ label: 'CF Battle Gallery', to: '/champion-forge/gallery' }]
                          : []),
                      ],
                    },
                    ...(user?.admin
                      ? [
                          {
                            section: 'Site Admin',
                            items: [
                              { label: 'Monitoring', to: '/admin/monitoring' },
                              { label: 'Feature Flags', to: '/admin/flags' },
                              ...(isWhodunnitEnabled(user)
                                ? [
                                    {
                                      label: 'Whodunnit Admin',
                                      to: '/whodunnit/admin',
                                    },
                                    {
                                      label: 'Whodunnit Answer Key',
                                      to: '/whodunnit/answer-key',
                                    },
                                  ]
                                : []),
                            ],
                          },
                        ]
                      : []),
                  ].map(({ section, items }) => (
                    <Box key={section} paddingTop="16px">
                      <Text
                        paddingX="20px"
                        paddingBottom="4px"
                        fontSize="10px"
                        fontWeight="bold"
                        letterSpacing="0.1em"
                        color="rgba(255,255,255,0.35)"
                        textTransform="uppercase"
                      >
                        {section}
                      </Text>
                      {items.map((item) => (
                        <Link key={item.to} to={item.to} onClick={() => setIsNavMenuOpen(false)}>
                          <HStack
                            paddingX="20px"
                            paddingY="11px"
                            justifyContent="space-between"
                            transition="background 0.12s"
                            _hover={{ backgroundColor: 'rgba(255,255,255,0.07)' }}
                          >
                            <HStack spacing={2}>
                              <Text color="white" fontSize="sm" fontWeight="medium">
                                {item.label}
                              </Text>
                              {item.hasNotif && (
                                <Box
                                  w="7px"
                                  h="7px"
                                  borderRadius="full"
                                  bg="red.400"
                                  flexShrink={0}
                                />
                              )}
                            </HStack>
                            {item.isNew && (
                              <Chip variant="accent" size="sm">
                                New
                              </Chip>
                            )}
                          </HStack>
                        </Link>
                      ))}
                    </Box>
                  ))}
                </Box>

                {/* Support button */}
                <VStack
                  alignItems="center"
                  padding="16px"
                  borderTop="1px solid rgba(255,255,255,0.08)"
                  margin="0 auto"
                >
                  <PleaseEffect>
                    <Link
                      to="/support"
                      onClick={() => {
                        trackSupportLink('nav-menu');
                        setIsNavMenuOpen(false);
                      }}
                    >
                      <HStack
                        justifyContent="center"
                        padding="10px 16px"
                        backgroundColor="rgba(244, 211, 94, 0.12)"
                        borderRadius="8px"
                        border="1px solid rgba(244, 211, 94, 0.3)"
                        _hover={{ backgroundColor: 'rgba(244, 211, 94, 0.2)' }}
                        transition="background 0.12s"
                        spacing={2}
                      >
                        <FaHeart color={theme.colors.red[400]} size={13} />
                        <Text color={theme.colors.yellow[300]} fontSize="sm" fontWeight="semibold">
                          Support the Site
                        </Text>
                      </HStack>
                    </Link>
                  </PleaseEffect>
                  <HubButton
                    variant="ghost"
                    size="sm"
                    leftIcon={<Icon as={MdDoorBack} />}
                    onClick={logout}
                    as={Link}
                    to="/"
                  >
                    Logout
                  </HubButton>
                </VStack>
              </Box>
            </>
          ) : (
            <Link
              style={{ display: 'flex', alignItems: 'center', position: 'relative' }}
              to={loginUrl}
            >
              <Text display={['none', 'block']} fontWeight="semibold" marginRight="8px">
                log in
              </Text>
              <Image
                aria-hidden
                height={['48px', '32px']}
                src={GnomeChild}
                width={['48px', '32px']}
              />
            </Link>
          )}
        </Flex>
        <HolidayEmojiFall />
      </Box>
    </Box>
  );
};

export default NavBar;
