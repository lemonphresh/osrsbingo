import React, { useState } from 'react';
import { Box, Button, HStack, IconButton, Text } from '@chakra-ui/react';
import { CloseIcon } from '@chakra-ui/icons';
import { Link as RouterLink } from 'react-router-dom';
import { FaHeart } from 'react-icons/fa';
import WaxSeal from './WaxSeal';
import PleaseEffect from '../../atoms/PleaseEffect';
import { WD_COLORS, WD_FONTS, PAPER_CARD_SX } from './whodunnitTheme';
import {
  dismissSupportNudges,
  shouldShowSupportNudge,
  trackSupportLink,
} from '../../utils/supportTracking';

// "P.S." support card on the case-closed page. Same paper-and-wax family as
// the Eternal Gems raffle note above it, but mirrored (seal and accent edge on
// the right) so the two read as separate notes, not a repeat.
//
// Same rules as SupportNudge: hidden on a first visit and for 30 days after a
// dismiss or a pay click. `preview` (admin playground) always shows it and
// skips persistence and tracking.
const PLACEMENT = 'whodunnit-complete';
const ROSE_PAPER = '#f5dcd6';
const ROSE_PAPER_EDGE = '#d8aea4';

const WhodunnitSupportNote = ({ preview = false }) => {
  const [visible, setVisible] = useState(() => preview || shouldShowSupportNudge());
  if (!visible) return null;

  const dismiss = () => {
    if (!preview) dismissSupportNudges();
    setVisible(false);
  };

  return (
    <Box
      // Rose-tinted paper so the P.S. stands apart from the cream raffle note.
      sx={{ ...PAPER_CARD_SX, bg: ROSE_PAPER, borderColor: ROSE_PAPER_EDGE }}
      position="relative"
      px={{ base: 5, md: 7 }}
      py={{ base: 5, md: 6 }}
      borderRight="4px solid"
      borderRightColor={WD_COLORS.wax}
    >
      <IconButton
        aria-label="Hide this note"
        icon={<CloseIcon boxSize={2} />}
        size="xs"
        variant="ghost"
        position="absolute"
        top={2}
        right={2}
        color={WD_COLORS.inkPencil}
        _hover={{ color: WD_COLORS.wax, bg: 'transparent' }}
        onClick={dismiss}
      />
      <HStack spacing={{ base: 4, md: 6 }} align="center">
        <Box minW={0} flex={1} pr={{ base: 4, sm: 0 }}>
          <Text
            fontFamily={WD_FONTS.typewriter}
            fontSize="10px"
            letterSpacing="0.3em"
            textTransform="uppercase"
            color={WD_COLORS.wax}
            mb={1}
          >
            from the powers that be
          </Text>
          <Text
            fontFamily={WD_FONTS.heading}
            fontStyle="italic"
            fontSize={{ base: 'xl', md: '2xl' }}
            color={WD_COLORS.ink}
            lineHeight="1.15"
            mb={2}
          >
            Psst... Did you have fun?
          </Text>
          <Text
            fontFamily={WD_FONTS.typewriter}
            fontSize="sm"
            color={WD_COLORS.inkFaded}
            lineHeight="1.7"
            mb={4}
          >
            This site runs on the desire to see number go up, goodwill and one tiny, exhausted
            developer. No ads or nothin'. Ever! A small tip keeps the lights on into 2027 so they
            can keep doing cool things like this for you and the rest of the incredible OSRS Bingo
            Hub community.
          </Text>
          <PleaseEffect color={WD_COLORS.wax}>
            <Button
              as={RouterLink}
              to="/support"
              onClick={() => {
                if (!preview) trackSupportLink(PLACEMENT);
              }}
              size="sm"
              bg={WD_COLORS.wax}
              color={WD_COLORS.paper}
              _hover={{ bg: WD_COLORS.waxHighlight, textDecoration: 'none' }}
              _active={{ bg: WD_COLORS.waxDeep }}
              fontFamily={WD_FONTS.typewriter}
              letterSpacing="0.05em"
              borderRadius="2px"
              boxShadow="0 2px 0 rgba(0,0,0,0.25)"
            >
              Support the site
            </Button>
          </PleaseEffect>
        </Box>
        {/* Room at the top so the seal clears the close button. */}
        <Box
          flexShrink={0}
          display={{ base: 'none', sm: 'block' }}
          pt={4}
          pb={{ sm: '30px' }}
          pr={{ sm: 2 }}
        >
          <WaxSeal
            label="uwu"
            icon={FaHeart}
            size={64}
            rotate={-6}
            ribbonColor={WD_COLORS.waxDeep}
          />
        </Box>
      </HStack>
    </Box>
  );
};

export default WhodunnitSupportNote;
