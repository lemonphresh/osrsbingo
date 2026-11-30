import React, { useState } from 'react';
import { Box, Text, HStack, SimpleGrid, Collapse, Button } from '@chakra-ui/react';
import { WD_COLORS, WD_FONTS, PAPER_CARD_SX } from './whodunnitTheme';

// Player-facing rules for A Gielinor Whodunnit. Every line here should match
// what the server actually enforces (see server/schema/resolvers/Whodunnit.js
// and server/utils/whodunnit/story.js). If a mechanic changes, update this.
const RULES = [
  {
    title: 'Assemble your agency',
    body:
      'Play solo or with up to three teammates (four detectives total). Whoever opens the case needs Discord linked to their site account, and every teammate must be a registered site user with Discord linked too. Your team is set when the case is opened.',
  },
  {
    title: 'One shared case file',
    body:
      'Everyone on the team works the same case. Answers, hints, choices, and your prime suspect sync live for the whole team, so split up and cover ground.',
  },
  {
    title: 'Solve every clue to move on',
    body:
      'Each chapter has one or more riddles. Every clue in a chapter must be answered correctly before you can continue. The answers are found in game: talking to NPCs, browsing shops, examining things, and visiting places.',
  },
  {
    title: 'Wrong answers are free',
    body:
      'Guess as many times as you like. There is no penalty for a wrong answer. Capitalization, spacing, and punctuation do not matter, and "gp" or "coins" are ignored, so "1,000 gp" and "1000" count the same.',
  },
  {
    title: 'Research is allowed',
    body:
      'The wiki, guides, maps, and anything else you can look up are all fair game. Watson relies on his instincts. You are welcome to rely on the internet.',
  },
  {
    title: 'No spoilers',
    body:
      'Keep answers, hints, and solutions to yourselves. Talk through clues privately with your own teammates, not in public channels or with other teams. Let everyone else enjoy being confused.',
  },
  {
    title: 'Hints cost pride, not points',
    body:
      'Each clue has one hint. Revealing it shows the hint to your whole team and marks that clue on your final Casebook Report. There is no other penalty.',
  },
  {
    title: 'Choices set the order',
    body:
      'Twice, Watson will ask you to pick a theory. You will investigate every lead either way. Your choice only decides which comes first, and Watson will have opinions about it.',
  },
  {
    title: 'Name a prime suspect',
    body:
      'The notebook has a Prime Suspect field. It is optional and you can change it any time. Every change is logged, and your report will count how many suspects you cycled through.',
  },
  {
    title: 'The clock is always running',
    body:
      'There is no deadline, so play at your own pace. The case timer starts when the case is opened and stops when you finish, including time spent away. Your report shows the total and a per-chapter breakdown.',
  },
  {
    title: 'Close the case',
    body:
      'Reach the end to unlock your Casebook Report: time taken, hints used, suspects considered, and the route you chose. Copy or download it as an image to share. You can open a new case any time to try for a cleaner run.',
  },
];

const CaseRules = ({ defaultOpen = true }) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <Box sx={PAPER_CARD_SX} p={{ base: 5, md: 6 }}>
      <HStack justify="space-between" align="center" flexWrap="wrap" gap={2}>
        <Box>
          <Text
            fontFamily={WD_FONTS.typewriter}
            fontSize="10px"
            letterSpacing="0.4em"
            color={WD_COLORS.wax}
            textTransform="uppercase"
            mb={1}
          >
            Case briefing
          </Text>
          <Text
            as="h2"
            fontFamily={WD_FONTS.heading}
            fontSize={{ base: 'xl', md: '2xl' }}
            fontStyle="italic"
            color={WD_COLORS.ink}
            lineHeight="1.1"
          >
            Rules of the Investigation
          </Text>
        </Box>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => setIsOpen((v) => !v)}
          fontFamily={WD_FONTS.typewriter}
          color={WD_COLORS.inkFaded}
          _hover={{ bg: 'rgba(0,0,0,0.05)', color: WD_COLORS.ink }}
          aria-expanded={isOpen}
        >
          {isOpen ? 'Hide rules' : 'Read the rules'}
        </Button>
      </HStack>

      <Collapse in={isOpen} animateOpacity>
        <SimpleGrid columns={{ base: 1, md: 2 }} spacingX={8} spacingY={5} mt={5}>
          {RULES.map((rule, i) => (
            <HStack key={rule.title} align="start" spacing={3}>
              <Text
                fontFamily={WD_FONTS.typewriter}
                fontSize="sm"
                color={WD_COLORS.wax}
                minW="24px"
                pt="2px"
              >
                {String(i + 1).padStart(2, '0')}
              </Text>
              <Box>
                <Text
                  fontFamily={WD_FONTS.typewriter}
                  fontSize="sm"
                  fontWeight="bold"
                  color={WD_COLORS.ink}
                  mb={1}
                >
                  {rule.title}
                </Text>
                <Text fontSize="sm" color={WD_COLORS.inkFaded} lineHeight="1.6">
                  {rule.body}
                </Text>
              </Box>
            </HStack>
          ))}
        </SimpleGrid>

        <Text
          fontFamily={WD_FONTS.hand}
          fontSize="xl"
          color={WD_COLORS.inkPencil}
          mt={6}
          textAlign="right"
        >
          Watson already knows whodunnit. Try to keep up.
        </Text>
      </Collapse>
    </Box>
  );
};

export default CaseRules;
