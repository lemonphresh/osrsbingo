import React, { useMemo, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useQuery } from '@apollo/client';
import {
  Box,
  VStack,
  HStack,
  Text,
  Spinner,
  Center,
  Input,
  InputGroup,
  InputLeftElement,
  Wrap,
  WrapItem,
  SimpleGrid,
  Grid,
  IconButton,
  Tooltip,
  useClipboard,
} from '@chakra-ui/react';
import { SearchIcon, CopyIcon, CheckIcon } from '@chakra-ui/icons';
import { GET_WHODUNNIT_ANSWER_KEY } from '../../graphql/whodunnitOperations';
import WhodunnitDesk from '../../organisms/whodunnit/WhodunnitDesk';
import WaxSeal from '../../organisms/whodunnit/WaxSeal';
import { WD_COLORS, WD_FONTS, PAPER_CARD_SX } from '../../organisms/whodunnit/whodunnitTheme';
import { useAuth } from '../../providers/AuthProvider';
import { useLoginUrl } from '../../utils/loginRedirect';
import usePageTitle from '../../hooks/usePageTitle';

// Site-admin answer key for A Gielinor Whodunnit. Renders the full story
// (answers, accepted variants, hints) in authoring order so a ref can help a
// stuck team quickly. Data comes from the admin-only whodunnitAnswerKey query.

const KICKER_SX = {
  fontFamily: WD_FONTS.typewriter,
  fontSize: '10px',
  letterSpacing: '0.3em',
  textTransform: 'uppercase',
};

function nodeKicker(node) {
  if (node.type === 'choice') return `Choice ${node.choiceKey || ''}`.trim();
  if (node.type === 'narrative_ending') return 'The conclusion';
  if (node.index != null) return `Chapter ${node.index}`;
  return 'Case file';
}

function chapterRef(story, nodeId) {
  const n = story.nodes?.[nodeId];
  return n?.index != null ? `Ch. ${n.index}` : nodeId;
}

// Does this node match the filter? Searches titles, ids, clue text,
// answers, accepted variants, hints, and choice options.
function nodeMatches(nodeId, node, q) {
  if (!q) return true;
  const bag = [
    nodeId,
    node.title,
    node.index != null ? `chapter ${node.index}` : '',
    ...(node.clues || []).flatMap((c) => [
      c.id,
      c.label,
      c.prompt,
      c.answer,
      c.hint,
      c.subject,
      ...(c.accept || []),
    ]),
    ...(node.options || []).flatMap((o) => [o.key, o.label, o.description]),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return bag.includes(q);
}

function ClueRow({ clue }) {
  const { hasCopied, onCopy } = useClipboard(clue.answer || '');
  const alsoAccepts = (clue.accept || []).filter(
    (a) => a.toLowerCase() !== String(clue.answer || '').toLowerCase(),
  );

  return (
    <Grid
      templateColumns={{ base: '1fr', md: 'minmax(0, 1fr) 300px' }}
      gap={{ base: 4, md: 6 }}
      py={5}
      borderTop="1px dashed"
      borderColor={WD_COLORS.paperShadow}
      _first={{ borderTop: 'none', pt: 2 }}
    >
      {/* Left: the riddle as players see it */}
      <Box minW={0}>
        <HStack spacing={2} mb={2}>
          <Box
            bg={WD_COLORS.ink}
            color={WD_COLORS.paper}
            px={2}
            py={0.5}
            fontFamily={WD_FONTS.typewriter}
            fontSize="2xs"
            letterSpacing="0.15em"
            textTransform="uppercase"
            borderRadius="1px"
          >
            {clue.label || clue.id}
          </Box>
          {clue.subject && (
            <Text fontFamily={WD_FONTS.typewriter} fontSize="xs" color={WD_COLORS.inkPencil}>
              {clue.subject}
            </Text>
          )}
        </HStack>
        <Text
          fontFamily={WD_FONTS.typewriter}
          fontStyle="italic"
          fontSize="sm"
          color={WD_COLORS.inkFaded}
          lineHeight="1.65"
        >
          {clue.prompt}
        </Text>
      </Box>

      {/* Right: the solution */}
      <VStack align="stretch" spacing={3}>
        <Box>
          <Text sx={KICKER_SX} color={WD_COLORS.fountain} mb={1}>
            Answer
          </Text>
          <HStack spacing={2} align="center">
            <Text
              fontFamily={WD_FONTS.typewriter}
              fontWeight="bold"
              fontSize="xl"
              color={WD_COLORS.ink}
              lineHeight="1.2"
              borderBottom="2px solid"
              borderColor={WD_COLORS.fountain}
              wordBreak="break-word"
            >
              {clue.answer || '(none)'}
            </Text>
            {clue.answer && (
              <Tooltip label={hasCopied ? 'Copied' : 'Copy answer'} hasArrow>
                <IconButton
                  aria-label="Copy answer"
                  icon={hasCopied ? <CheckIcon /> : <CopyIcon />}
                  size="xs"
                  variant="ghost"
                  color={hasCopied ? WD_COLORS.fountain : WD_COLORS.inkPencil}
                  _hover={{ bg: 'rgba(0,0,0,0.06)', color: WD_COLORS.ink }}
                  onClick={onCopy}
                />
              </Tooltip>
            )}
          </HStack>
        </Box>

        {alsoAccepts.length > 0 && (
          <Box>
            <Text sx={KICKER_SX} color={WD_COLORS.inkPencil} mb={1.5}>
              Also accepts
            </Text>
            <Wrap spacing={1.5}>
              {alsoAccepts.map((a) => (
                <WrapItem key={a}>
                  <Box
                    px={2}
                    py={0.5}
                    border="1px solid"
                    borderColor={WD_COLORS.paperShadow}
                    bg="rgba(255,255,255,0.35)"
                    borderRadius="2px"
                    fontFamily={WD_FONTS.typewriter}
                    fontSize="xs"
                    color={WD_COLORS.inkFaded}
                  >
                    {a}
                  </Box>
                </WrapItem>
              ))}
            </Wrap>
          </Box>
        )}

        {clue.hint && (
          <Box
            bg="rgba(255, 220, 130, 0.35)"
            borderLeft="3px solid"
            borderLeftColor={WD_COLORS.brass}
            px={3}
            py={2}
            borderRadius="0 2px 2px 0"
          >
            <Text sx={KICKER_SX} color={WD_COLORS.brassDeep} mb={0.5}>
              Hint
            </Text>
            <Text fontFamily={WD_FONTS.typewriter} fontSize="sm" color={WD_COLORS.ink}>
              {clue.hint}
            </Text>
          </Box>
        )}
      </VStack>
    </Grid>
  );
}

function ChapterSection({ story, nodeId, node }) {
  const clues = Array.isArray(node.clues) ? node.clues : [];
  const isPuzzle = clues.length > 0;
  const isChoice = node.type === 'choice';
  const anchor = `wd-key-${nodeId}`;

  // Narrative chapters have nothing to solve: keep them as a slim row so
  // the puzzles stand out.
  if (!isPuzzle && !isChoice) {
    return (
      <HStack
        id={anchor}
        spacing={4}
        px={5}
        py={3}
        bg="rgba(0,0,0,0.22)"
        border="1px solid"
        borderColor="rgba(201, 160, 76, 0.18)"
        borderRadius="3px"
        scrollMarginTop="24px"
        flexWrap="wrap"
      >
        <Text sx={KICKER_SX} color={WD_COLORS.brass} minW="96px">
          {nodeKicker(node)}
        </Text>
        <Text fontFamily={WD_FONTS.heading} fontStyle="italic" color={WD_COLORS.paper} flex={1}>
          {node.title}
        </Text>
        <Text fontFamily={WD_FONTS.typewriter} fontSize="xs" color={WD_COLORS.brass}>
          {node.input?.type === 'team_name' ? 'Story only · team names their agency' : 'Story only'}
        </Text>
      </HStack>
    );
  }

  return (
    <Box id={anchor} sx={PAPER_CARD_SX} px={{ base: 5, md: 7 }} py={{ base: 5, md: 6 }} scrollMarginTop="24px">
      <HStack justify="space-between" align="flex-start" mb={isChoice ? 4 : 2} spacing={4}>
        <Box minW={0}>
          <Text sx={KICKER_SX} color={WD_COLORS.wax} mb={1}>
            {nodeKicker(node)}
          </Text>
          <Text
            fontFamily={WD_FONTS.heading}
            fontStyle="italic"
            fontSize={{ base: 'xl', md: '2xl' }}
            color={WD_COLORS.ink}
            lineHeight="1.15"
          >
            {node.title}
          </Text>
        </Box>
        <Text fontFamily={WD_FONTS.typewriter} fontSize="xs" color={WD_COLORS.inkPencil} flexShrink={0} pt={1}>
          {isPuzzle ? `${clues.length} ${clues.length === 1 ? 'clue' : 'clues'}` : nodeId}
        </Text>
      </HStack>

      {isPuzzle && clues.map((clue) => <ClueRow key={clue.id} clue={clue} />)}

      {isChoice && (
        <>
          <SimpleGrid columns={{ base: 1, md: (node.options || []).length || 1 }} spacing={4}>
            {(node.options || []).map((opt) => (
              <Box
                key={opt.key}
                border="1px solid"
                borderColor={WD_COLORS.paperShadow}
                bg="rgba(255,255,255,0.3)"
                borderRadius="2px"
                p={4}
              >
                <HStack spacing={2} mb={1}>
                  <Box
                    bg={WD_COLORS.wax}
                    color={WD_COLORS.paper}
                    px={1.5}
                    fontFamily={WD_FONTS.typewriter}
                    fontSize="2xs"
                    letterSpacing="0.1em"
                    borderRadius="1px"
                  >
                    {opt.key}
                  </Box>
                  <Text fontFamily={WD_FONTS.typewriter} fontWeight="bold" color={WD_COLORS.ink}>
                    {opt.label}
                  </Text>
                </HStack>
                <Text fontFamily={WD_FONTS.hand} fontSize="lg" color={WD_COLORS.inkFaded} lineHeight="1.2" mb={3}>
                  {opt.description}
                </Text>
                <Text sx={KICKER_SX} color={WD_COLORS.inkPencil} mb={1}>
                  Order
                </Text>
                <Text fontFamily={WD_FONTS.typewriter} fontSize="sm" color={WD_COLORS.ink}>
                  {(opt.path || []).map((id) => chapterRef(story, id)).join('  →  ')}
                </Text>
              </Box>
            ))}
          </SimpleGrid>
          {node.convergeNodeId && (
            <Text fontFamily={WD_FONTS.typewriter} fontSize="xs" color={WD_COLORS.inkPencil} mt={3}>
              Both paths visit the same chapters, then continue at {chapterRef(story, node.convergeNodeId)}.
            </Text>
          )}
        </>
      )}
    </Box>
  );
}

// Presentational view, exported separately from the data-fetching page.
export function AnswerKeyContent({ story }) {
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();

  const entries = useMemo(() => Object.entries(story?.nodes || {}), [story]);
  const visible = entries.filter(([id, n]) => nodeMatches(id, n, q));
  const clueCount = entries.reduce((sum, [, n]) => sum + (n.clues?.length || 0), 0);
  const chapterCount = entries.filter(([, n]) => n.index != null).length;
  const jumpTargets = entries.filter(([, n]) => (n.clues?.length || 0) > 0 || n.type === 'choice');

  return (
    <Box maxW="1100px" mx="auto" px={{ base: 4, md: 5 }} py={{ base: 8, md: 10 }}>
      <VStack align="stretch" spacing={6}>
        <HStack justify="space-between" align="flex-start" spacing={6}>
          <Box minW={0}>
            <Text sx={KICKER_SX} color={WD_COLORS.waxHighlight} mb={2}>
              Confidential · Site admins only
            </Text>
            <Text
              as="h1"
              fontFamily={WD_FONTS.heading}
              fontStyle="italic"
              fontSize={{ base: '3xl', md: '5xl' }}
              color={WD_COLORS.paper}
              lineHeight="1"
            >
              The Answer Key
            </Text>
            <Text fontFamily={WD_FONTS.typewriter} color={WD_COLORS.brass} fontSize="sm" mt={3}>
              {story?.title}
              {story?.subtitle ? ` · ${story.subtitle}` : ''} · {chapterCount} chapters · {clueCount} clues
            </Text>
          </Box>
          <Box display={{ base: 'none', md: 'block' }} pt={2} pr={4}>
            <WaxSeal label="KEY" size={96} rotate={12} />
          </Box>
        </HStack>

        <Box
          borderLeft="3px solid"
          borderColor={WD_COLORS.brass}
          bg="rgba(0,0,0,0.25)"
          px={4}
          py={3}
          borderRadius="0 3px 3px 0"
        >
          <Text fontFamily={WD_FONTS.typewriter} fontSize="sm" color={WD_COLORS.paperEdge} lineHeight="1.7">
            Answers are matched loosely: capitalization, spaces and punctuation are ignored, and
            &quot;gp&quot; or &quot;coins&quot; are stripped. So &quot;1,000 gp&quot; matches
            &quot;1000&quot;. Don&apos;t share this page with players.
          </Text>
        </Box>

        {/* Search + jump bar */}
        <VStack align="stretch" spacing={3}>
          <HStack spacing={4} flexWrap="wrap">
            <InputGroup maxW={{ base: '100%', md: '420px' }}>
              <InputLeftElement pointerEvents="none">
                <SearchIcon color={WD_COLORS.inkPencil} />
              </InputLeftElement>
              <Input
                placeholder="Search a clue, answer, hint, or chapter..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                bg={WD_COLORS.paper}
                color={WD_COLORS.ink}
                borderColor={WD_COLORS.paperShadow}
                fontFamily={WD_FONTS.typewriter}
                fontSize="sm"
                _placeholder={{ color: WD_COLORS.inkPencil, fontStyle: 'italic' }}
                _hover={{ borderColor: WD_COLORS.brass }}
                _focus={{ borderColor: WD_COLORS.wax, boxShadow: `0 0 0 1px ${WD_COLORS.wax}` }}
              />
            </InputGroup>
            {q && (
              <Text fontFamily={WD_FONTS.typewriter} fontSize="sm" color={WD_COLORS.brassLight}>
                {visible.length === 0
                  ? 'Nothing matches.'
                  : `${visible.length} of ${entries.length} sections match`}
              </Text>
            )}
          </HStack>
          {!q && (
            <Wrap spacing={1.5}>
              <WrapItem>
                <Text sx={KICKER_SX} color={WD_COLORS.brass} pt="5px" pr={1}>
                  Jump to
                </Text>
              </WrapItem>
              {jumpTargets.map(([id, n]) => (
                <WrapItem key={id}>
                  <Box
                    as="a"
                    href={`#wd-key-${id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      document.getElementById(`wd-key-${id}`)?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    display="inline-block"
                    minW="34px"
                    textAlign="center"
                    px={2}
                    py={1}
                    bg="rgba(0,0,0,0.3)"
                    border="1px solid"
                    borderColor="rgba(201, 160, 76, 0.35)"
                    borderRadius="2px"
                    fontFamily={WD_FONTS.typewriter}
                    fontSize="xs"
                    color={n.type === 'choice' ? WD_COLORS.waxHighlight : WD_COLORS.brassLight}
                    _hover={{ bg: 'rgba(201, 160, 76, 0.15)', color: WD_COLORS.paper }}
                    title={n.title}
                  >
                    {n.type === 'choice' ? n.choiceKey || 'Choice' : n.index}
                  </Box>
                </WrapItem>
              ))}
            </Wrap>
          )}
        </VStack>

        <VStack align="stretch" spacing={4}>
          {visible.map(([nodeId, node]) => (
            <ChapterSection key={nodeId} story={story} nodeId={nodeId} node={node} />
          ))}
        </VStack>
      </VStack>
    </Box>
  );
}

const WhodunnitAnswerKeyPage = () => {
  const { user } = useAuth();
  const loginUrl = useLoginUrl();
  usePageTitle('Whodunnit Answer Key');
  const { data, loading, error } = useQuery(GET_WHODUNNIT_ANSWER_KEY, {
    skip: !user?.admin,
  });

  if (!user) return <Navigate to={loginUrl} />;
  if (!user.admin) return <Navigate to="/" />;

  return (
    <WhodunnitDesk>
      {loading && (
        <Center py={20}>
          <Spinner color={WD_COLORS.brassLight} />
        </Center>
      )}
      {error && (
        <Box maxW="1100px" mx="auto" px={5} py={10}>
          <Box sx={PAPER_CARD_SX} p={5} borderLeft="4px solid" borderLeftColor={WD_COLORS.wax}>
            <Text fontFamily={WD_FONTS.typewriter} color={WD_COLORS.wax}>
              Couldn&apos;t load the answer key: {error.message}
            </Text>
          </Box>
        </Box>
      )}
      {!loading && !error && data?.whodunnitAnswerKey && (
        <AnswerKeyContent story={data.whodunnitAnswerKey} />
      )}
    </WhodunnitDesk>
  );
};

export default WhodunnitAnswerKeyPage;
