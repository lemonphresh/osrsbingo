import React, { useState } from 'react';
import {
  Box,
  Text,
  Button,
  VStack,
  HStack,
  Input,
  SimpleGrid,
} from '@chakra-ui/react';
import { CheckIcon } from '@chakra-ui/icons';
import StoryBlocks from './StoryBlocks';
import PuzzleClueCard from './PuzzleClueCard';
import {
  getNode,
  isNodeComplete,
  mergeFlavorForNode,
} from '../../utils/whodunnit/storyEngine';
import { WD_COLORS, WD_FONTS, PAPER_CARD_SX, paperRotation } from './whodunnitTheme';

// Dispatcher for a story node. Renders the right sub-view based on
// node.type and drives all the "next" mechanics (submit, hint, choice,
// advance, agency name input).
const NodeView = ({
  story,
  campaign,
  nodeId,
  onSubmitAnswer,
  onUseHint,
  onAdvance,
  onChoose,
  onSetAgencyName,
  typingByClue,   // Map clueId -> [userId] of teammates typing (optional)
  onTyping,       // (clueId) => void, called on keystrokes (optional)
}) => {
  const node = getNode(story, nodeId);
  if (!node) {
    return <Text color="red.300">Unknown node: {nodeId}</Text>;
  }

  const isComplete = campaign.status === 'COMPLETE';
  const answersForNode = (campaign.answers || []).filter((a) => a.nodeId === nodeId);
  const progressForNode = (campaign.nodeProgress || []).find((p) => p.nodeId === nodeId);
  const hintUsedIds = new Set(progressForNode?.hintUsedClueIds || []);
  const revealedHintById = new Map(
    (progressForNode?.revealedHints || []).map((h) => [h.clueId, h.hint])
  );

  const merge = mergeFlavorForNode(story, nodeId, {
    choiceAPath: campaign.choiceAPath,
    choiceBPath: campaign.choiceBPath,
  });

  const nodeComplete = isNodeComplete(node, answersForNode);
  const clues = node.clues || [];
  const solvedIds = new Set(answersForNode.filter((a) => a.correct).map((a) => a.clueId));
  const solvedCount = clues.filter((c) => solvedIds.has(c.id)).length;

  const kicker =
    node.type === 'choice'
      ? 'A decision'
      : node.type === 'narrative_ending'
        ? 'The conclusion'
        : node.index != null
          ? `Chapter ${node.index}`
          : 'Case file';

  return (
    <VStack align="stretch" spacing={6}>
      <Box>
        <HStack spacing={3} mb={2}>
          <Text
            fontFamily={WD_FONTS.typewriter}
            fontSize="xs"
            letterSpacing="0.3em"
            textTransform="uppercase"
            color={WD_COLORS.waxHighlight}
          >
            {kicker}
          </Text>
          <Box flex={1} h="1px" bg="rgba(201, 160, 76, 0.25)" />
        </HStack>
        <Text
          as="h2"
          fontFamily={WD_FONTS.heading}
          fontStyle="italic"
          fontSize={{ base: '2xl', md: '4xl' }}
          lineHeight="1.1"
          color={WD_COLORS.paper}
        >
          {node.title}
        </Text>
      </Box>

      {/* Watson's reaction to the path the team picked at the last choice */}
      {merge && <StoryBlocks blocks={[{ speaker: 'watson', text: merge }]} />}

      <StoryBlocks blocks={node.blocks} team={campaign.members} />

      {node.type === 'narrative' && (
        <NarrativeAdvance node={node} campaign={campaign} onAdvance={onAdvance} onSetAgencyName={onSetAgencyName} disabled={isComplete} />
      )}

      {(node.type === 'single_puzzle' || node.type === 'multi_puzzle') && (
        <>
          <HStack spacing={3} pt={2}>
            <Text
              fontFamily={WD_FONTS.typewriter}
              fontSize="xs"
              letterSpacing="0.3em"
              textTransform="uppercase"
              color={WD_COLORS.brassLight}
              flexShrink={0}
            >
              {clues.length === 1 ? 'The lead' : `The leads (${clues.length})`}
            </Text>
            <Box flex={1} h="1px" bg="rgba(201, 160, 76, 0.25)" />
          </HStack>
          <VStack align="stretch" spacing={5}>
            {clues.map((clue) => {
              const existing = answersForNode.find((a) => a.clueId === clue.id);
              return (
                <PuzzleClueCard
                  key={clue.id}
                  clue={clue}
                  submittedAnswer={existing?.answer || null}
                  submittedBy={existing?.submittedBy?.rsn || existing?.submittedBy?.username || null}
                  isCorrect={existing?.correct || false}
                  hintUsed={hintUsedIds.has(clue.id)}
                  hintText={revealedHintById.get(clue.id) || null}
                  typers={(typingByClue?.get(clue.id) || [])
                    .map((uid) => (campaign.members || []).find((m) => String(m.userId) === String(uid)))
                    .filter(Boolean)}
                  onTyping={onTyping ? () => onTyping(clue.id) : undefined}
                  onSubmit={(ans) => onSubmitAnswer(node.id || nodeId, clue.id, ans)}
                  onUseHint={() => onUseHint(nodeId, clue.id)}
                  disabled={isComplete}
                />
              );
            })}
          </VStack>

          {/* Progress + advance. Sits on its own strip so it reads as the
              chapter's "file it and move on" step. */}
          <HStack
            justify="space-between"
            flexWrap="wrap"
            gap={3}
            mt={2}
            pt={4}
            borderTop="1px dashed"
            borderColor="rgba(201, 160, 76, 0.3)"
          >
            <HStack spacing={3}>
              <HStack spacing={1.5}>
                {clues.map((c) => {
                  const done = solvedIds.has(c.id);
                  return (
                    <Box
                      key={c.id}
                      w="18px"
                      h="18px"
                      borderRadius="full"
                      border="1.5px solid"
                      borderColor={done ? WD_COLORS.fountain : 'rgba(201, 160, 76, 0.5)'}
                      bg={done ? WD_COLORS.fountain : 'transparent'}
                      display="flex"
                      alignItems="center"
                      justifyContent="center"
                      title={`${c.label || c.id}${done ? ': solved' : ''}`}
                    >
                      {done && <CheckIcon boxSize="9px" color={WD_COLORS.paper} />}
                    </Box>
                  );
                })}
              </HStack>
              <Text fontFamily={WD_FONTS.typewriter} fontSize="sm" color={WD_COLORS.brassLight}>
                {nodeComplete
                  ? 'Every lead accounted for.'
                  : `${solvedCount} of ${clues.length} solved`}
              </Text>
            </HStack>
            <Button
              onClick={() => onAdvance()}
              isDisabled={!nodeComplete || isComplete}
              size="lg"
              bg={WD_COLORS.wax}
              color={WD_COLORS.paper}
              _hover={{ bg: WD_COLORS.waxHighlight }}
              _active={{ bg: WD_COLORS.waxDeep }}
              boxShadow="0 2px 0 rgba(0,0,0,0.35)"
              _disabled={{
                bg: 'rgba(0,0,0,0.25)',
                color: WD_COLORS.brass,
                border: '1px solid',
                borderColor: 'rgba(201, 160, 76, 0.35)',
                boxShadow: 'none',
                cursor: 'not-allowed',
              }}
              fontFamily={WD_FONTS.typewriter}
              letterSpacing="0.05em"
            >
              {nodeComplete ? 'File it and move on →' : 'Solve every lead to continue'}
            </Button>
          </HStack>
        </>
      )}

      {node.type === 'choice' && (
        <ChoiceButtons node={node} onChoose={onChoose} />
      )}

      {node.type === 'narrative_ending' && (
        <HStack justify="flex-end">
          <Button
            onClick={() => onAdvance()}
            isDisabled={isComplete}
            bg={WD_COLORS.wax}
            color={WD_COLORS.paper}
            _hover={{ bg: WD_COLORS.waxHighlight }}
            fontFamily={WD_FONTS.typewriter}
            letterSpacing="0.05em"
          >
            {node.advanceLabel || 'Finish'}
          </Button>
        </HStack>
      )}
    </VStack>
  );
};

function NarrativeAdvance({ node, campaign, onAdvance, onSetAgencyName, disabled }) {
  // Server defaults new campaigns to "Untitled Case" — treat that as
  // effectively empty in the intro input so the placeholder shows.
  const initialName =
    campaign.agencyName && campaign.agencyName !== 'Untitled Case' ? campaign.agencyName : '';
  const [name, setName] = useState(initialName);
  const [saving, setSaving] = useState(false);

  const canAdvance = !node.input || Boolean(name.trim());

  const advance = async () => {
    if (node.input && name.trim() && name.trim() !== campaign.agencyName) {
      setSaving(true);
      await onSetAgencyName(name.trim());
      setSaving(false);
    }
    onAdvance();
  };

  return (
    <VStack align="stretch" spacing={4}>
      {node.input && (
        <Box>
          <Text
            fontSize="2xs"
            color={WD_COLORS.brassLight}
            fontWeight="bold"
            textTransform="uppercase"
            letterSpacing="0.2em"
            fontFamily={WD_FONTS.typewriter}
            mb={1}
          >
            {node.input.label}
          </Text>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={node.input.placeholder}
            bg="rgba(239, 228, 201, 0.9)"
            color={WD_COLORS.ink}
            borderColor={WD_COLORS.paperShadow}
            fontFamily={WD_FONTS.typewriter}
            _placeholder={{ color: WD_COLORS.inkPencil, fontStyle: 'italic' }}
            _focus={{
              borderColor: WD_COLORS.wax,
              boxShadow: `0 0 0 1px ${WD_COLORS.wax}`,
            }}
            maxLength={60}
            isDisabled={disabled}
          />
        </Box>
      )}
      <HStack justify="flex-end">
        <Button
          onClick={advance}
          isDisabled={disabled || !canAdvance}
          isLoading={saving}
          bg={WD_COLORS.wax}
          color={WD_COLORS.paper}
          _hover={{ bg: WD_COLORS.waxHighlight }}
          _disabled={{ bg: WD_COLORS.paperShadow, color: WD_COLORS.inkPencil, cursor: 'not-allowed' }}
          fontFamily={WD_FONTS.typewriter}
          letterSpacing="0.05em"
        >
          {node.advanceLabel || 'Continue →'}
        </Button>
      </HStack>
    </VStack>
  );
}

function ChoiceButtons({ node, onChoose }) {
  const [busyKey, setBusyKey] = useState(null);
  const choose = async (key) => {
    if (busyKey) return;
    setBusyKey(key);
    try {
      await onChoose(node.choiceKey, key);
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <SimpleGrid columns={{ base: 1, md: node.options.length }} spacing={5} pt={2}>
      {node.options.map((opt, i) => (
        <Box
          key={opt.key}
          as="button"
          type="button"
          onClick={() => choose(opt.key)}
          disabled={Boolean(busyKey)}
          textAlign="left"
          sx={PAPER_CARD_SX}
          p={6}
          transform={`rotate(${paperRotation(opt.key, 1.2)}deg)`}
          transition="transform 0.18s ease, box-shadow 0.18s ease"
          _hover={{
            transform: 'rotate(0deg) translateY(-3px)',
            boxShadow: '0 4px 0 rgba(0,0,0,0.18), 0 16px 32px rgba(0,0,0,0.45)',
          }}
          _focusVisible={{ outline: `2px solid ${WD_COLORS.brassLight}`, outlineOffset: '3px' }}
          opacity={busyKey && busyKey !== opt.key ? 0.6 : 1}
          cursor={busyKey ? 'wait' : 'pointer'}
        >
          <Text
            fontFamily={WD_FONTS.typewriter}
            fontSize="10px"
            letterSpacing="0.3em"
            textTransform="uppercase"
            color={WD_COLORS.wax}
            mb={2}
          >
            Theory {String.fromCharCode(65 + i)}
          </Text>
          <Text
            fontFamily={WD_FONTS.heading}
            fontStyle="italic"
            fontSize={{ base: 'xl', md: '2xl' }}
            color={WD_COLORS.ink}
            lineHeight="1.15"
          >
            {opt.label}
          </Text>
          {opt.description && (
            <Text fontFamily={WD_FONTS.hand} fontSize="xl" color={WD_COLORS.inkFaded} mt={2} lineHeight="1.25">
              {opt.description}
            </Text>
          )}
          <Text
            fontFamily={WD_FONTS.typewriter}
            fontSize="sm"
            color={WD_COLORS.wax}
            mt={5}
            pt={3}
            borderTop="1px dashed"
            borderColor={WD_COLORS.paperShadow}
          >
            {busyKey === opt.key ? 'Filing...' : 'Pursue this first →'}
          </Text>
        </Box>
      ))}
    </SimpleGrid>
  );
}

export default NodeView;
