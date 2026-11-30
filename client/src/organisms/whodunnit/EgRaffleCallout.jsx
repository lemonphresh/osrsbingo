import React from 'react';
import { Box, HStack, Text } from '@chakra-ui/react';
import { FaGift } from 'react-icons/fa';
import WaxSeal from './WaxSeal';
import { WD_COLORS, WD_FONTS, PAPER_CARD_SX } from './whodunnitTheme';

// Eternal Gems holiday raffle note. Shown on the /whodunnit rules page
// (before playing) and on the completed-case page, where it sits outside the
// Casebook Report so it isn't baked into shared images. `title` lets each
// page phrase the headline for where the player is.
const EgRaffleCallout = ({ title = 'Case closed. Your agency goes in the hat.' }) => (
  <Box sx={PAPER_CARD_SX} px={{ base: 5, md: 7 }} py={{ base: 5, md: 6 }} borderLeft="4px solid" borderLeftColor="#2bb3a3">
    <HStack spacing={{ base: 4, md: 6 }} align="center">
      <Box flexShrink={0} display={{ base: 'none', sm: 'block' }} pb={{ sm: '30px' }}>
        <WaxSeal label="EG" icon={FaGift} size={64} rotate={-8} ribbonColor="#1d7d72" />
      </Box>
      <Box minW={0}>
        <Text
          fontFamily={WD_FONTS.typewriter}
          fontSize="10px"
          letterSpacing="0.3em"
          textTransform="uppercase"
          color="#1d7d72"
          mb={1}
        >
          Eternal Gems holiday raffle
        </Text>
        <Text
          fontFamily={WD_FONTS.heading}
          fontStyle="italic"
          fontSize={{ base: 'xl', md: '2xl' }}
          color={WD_COLORS.ink}
          lineHeight="1.15"
          mb={2}
        >
          {title}
        </Text>
        <Text fontFamily={WD_FONTS.typewriter} fontSize="sm" color={WD_COLORS.inkFaded} lineHeight="1.7">
          If at least one detective on your team is a member of Eternal Gems, completing this case
          enters your team into a raffle for some holiday goodies.
        </Text>
      </Box>
    </HStack>
  </Box>
);

export default EgRaffleCallout;
