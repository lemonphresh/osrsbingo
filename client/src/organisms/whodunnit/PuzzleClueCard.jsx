import React, { useState } from 'react';
import {
  Box,
  Text,
  Input,
  Button,
  HStack,
  VStack,
  Avatar,
  useDisclosure,
} from '@chakra-ui/react';
import { keyframes } from '@emotion/react';
import { CheckCircleIcon, WarningIcon } from '@chakra-ui/icons';
import HintDialog from './HintDialog';
import { formatInline } from './StoryBlocks';
import { discordAvatarUrl, memberName } from '../../utils/whodunnit/discordAvatar';

import {
  WD_COLORS,
  WD_FONTS,
  PAPER_CARD_SX,
  paperRotation,
} from './whodunnitTheme';

const dotPulse = keyframes`
  0%, 80%, 100% { opacity: 0.2; transform: translateY(0); }
  40% { opacity: 1; transform: translateY(-2px); }
`;

// "Zezima is typing..." line under the answer box.
function TypingIndicator({ typers }) {
  if (!typers?.length) return null;
  const names = typers.map(memberName);
  const label =
    names.length === 1
      ? `${names[0]} is writing something down`
      : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]} are writing`;
  return (
    <HStack spacing={2} color={WD_COLORS.inkFaded} aria-live="polite">
      <HStack spacing={0}>
        {typers.map((m, i) => {
          const src = discordAvatarUrl(m.user, 32);
          return (
            <Avatar
              key={m.id || m.userId}
              src={src}
              name={memberName(m)}
              boxSize="20px"
              fontSize="8px"
              bg={src ? WD_COLORS.desk : '#5865F2'}
              color="white"
              border="1.5px solid"
              borderColor={WD_COLORS.paper}
              ml={i === 0 ? 0 : '-6px'}
            />
          );
        })}
      </HStack>
      <Text fontFamily={WD_FONTS.hand} fontSize="lg" lineHeight="1">
        {label}
      </Text>
      <HStack spacing="3px" pt="2px">
        {[0, 1, 2].map((i) => (
          <Box
            key={i}
            w="4px"
            h="4px"
            borderRadius="full"
            bg={WD_COLORS.inkFaded}
            animation={`${dotPulse} 1.2s ${i * 0.15}s infinite ease-in-out`}
          />
        ))}
      </HStack>
    </HStack>
  );
}


// A single clue view. Rendered as a piece of case-file paper on the desk.
// Paper bg, typewriter labels, ink-toned prompt text, cream fill-in-the-
// blank input. Slight deterministic rotation so a stack of clues doesn't
// sit perfectly aligned.
const PuzzleClueCard = ({
  clue,
  submittedAnswer,       // string or null
  submittedBy,           // rsn of whoever submitted it, or null
  isCorrect,             // boolean — server-verified
  hintUsed,              // boolean
  hintText,              // string or null — server-provided when hint is used
  onSubmit,              // (answerString) => Promise
  onUseHint,             // () => Promise
  typers,                // team members currently typing in this clue
  onTyping,              // () => void, called on each keystroke
  disabled,              // boolean — campaign is complete
}) => {
  const [draft, setDraft] = useState(submittedAnswer || '');
  // Keep the input in sync when a teammate submits (live subscription),
  // unless this player is mid-edit on something different.
  const [lastSeen, setLastSeen] = useState(submittedAnswer);
  if (submittedAnswer !== lastSeen) {
    setLastSeen(submittedAnswer);
    if (!draft || draft === lastSeen) setDraft(submittedAnswer || '');
  }
  const [showFeedback, setShowFeedback] = useState(false);
  const [busy, setBusy] = useState(false);
  const hintDialog = useDisclosure();
  const [hintRevealed, setHintRevealed] = useState(hintUsed);
  // Hint appears only after an attempted answer (or if a prior submission
  // exists from a teammate).
  const [attempted, setAttempted] = useState(Boolean(submittedAnswer));

  // null while nothing has been submitted, true/false after server verdict.
  const correct = submittedAnswer ? Boolean(isCorrect) : null;
  const rot = paperRotation(clue.id, 1.2);

  const submit = async () => {
    if (!draft.trim() || busy || disabled) return;
    setBusy(true);
    setShowFeedback(false);
    try {
      await onSubmit(draft.trim());
      setAttempted(true);
      setShowFeedback(true);
    } finally {
      setBusy(false);
    }
  };

  const confirmHint = async () => {
    hintDialog.onClose();
    await onUseHint();
    setHintRevealed(true);
  };

  return (
    <Box
      sx={PAPER_CARD_SX}
      p={5}
      transform={`rotate(${rot}deg)`}
      borderColor={correct ? WD_COLORS.fountain : WD_COLORS.paperShadow}
      borderWidth={correct ? '2px' : '1px'}
      overflow="hidden"
    >
      {/* Rubber stamp in the corner once solved */}
      {correct === true && (
        <Box
          position="absolute"
          // Bottom-right, beside the short "On file" row, so it never
          // lands on the clue text.
          bottom={{ base: '14px', md: '16px' }}
          right={{ base: '12px', md: '22px' }}
          zIndex={2}
          px={3}
          py={1}
          border="3px double"
          borderColor="rgba(58, 107, 111, 0.85)"
          color="rgba(58, 107, 111, 0.9)"
          fontFamily={WD_FONTS.typewriter}
          fontSize={{ base: 'sm', md: 'md' }}
          fontWeight="bold"
          letterSpacing="0.25em"
          transform="rotate(-9deg)"
          borderRadius="3px"
          pointerEvents="none"
          sx={{ maskImage: 'linear-gradient(115deg, #000 55%, rgba(0,0,0,0.6) 75%, #000 95%)' }}
        >
          SOLVED
        </Box>
      )}
      <VStack align="stretch" spacing={4} position="relative" zIndex={1}>
        <HStack spacing={3}>
          <Box
            bg={WD_COLORS.ink}
            color={WD_COLORS.paper}
            px={2.5}
            py={0.5}
            fontFamily={WD_FONTS.typewriter}
            fontSize="2xs"
            letterSpacing="0.15em"
            textTransform="uppercase"
            borderRadius="1px"
          >
            {clue.label}
          </Box>
          {hintUsed && (
            <Text
              color={WD_COLORS.brassDeep}
              fontFamily={WD_FONTS.typewriter}
              fontSize="2xs"
              letterSpacing="0.15em"
              textTransform="uppercase"
            >
              🔍 Hint used
            </Text>
          )}
        </HStack>

        <Text
          color={WD_COLORS.ink}
          fontFamily={WD_FONTS.typewriter}
          fontStyle="italic"
          whiteSpace="pre-wrap"
          lineHeight="1.65"
        >
          {formatInline(clue.prompt)}
        </Text>

        {(hintRevealed || hintUsed) && (
          <Box
            bg="rgba(255, 220, 130, 0.35)"
            p={3}
            borderLeft="3px solid"
            borderLeftColor={WD_COLORS.brass}
            borderRadius="sm"
          >
            <Text
              fontSize="2xs"
              color={WD_COLORS.brassDeep}
              fontWeight="bold"
              mb={1}
              textTransform="uppercase"
              letterSpacing="0.15em"
              fontFamily={WD_FONTS.typewriter}
            >
              Hint
            </Text>
            <Text color={WD_COLORS.ink} fontFamily={WD_FONTS.typewriter}>
              {hintText || '(hint loading…)'}
            </Text>
          </Box>
        )}

        {correct === true ? (
          <HStack
            spacing={3}
            pt={3}
            borderTop="1px dashed"
            borderColor={WD_COLORS.paperShadow}
            align="baseline"
            flexWrap="wrap"
          >
            <CheckCircleIcon color={WD_COLORS.fountain} boxSize={4} alignSelf="center" />
            <Text
              fontFamily={WD_FONTS.typewriter}
              fontSize="2xs"
              letterSpacing="0.15em"
              textTransform="uppercase"
              color={WD_COLORS.inkFaded}
            >
              On file
            </Text>
            <Text fontFamily={WD_FONTS.hand} fontSize="2xl" color={WD_COLORS.ink} lineHeight="1">
              {submittedAnswer}
            </Text>
            {submittedBy && (
              <Text fontFamily={WD_FONTS.typewriter} fontSize="xs" color={WD_COLORS.inkPencil}>
                cracked by {submittedBy}
              </Text>
            )}
          </HStack>
        ) : (
        <HStack>
          <Input
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              onTyping?.();
            }}
            onKeyDown={(e) => e.key === 'Enter' && submit()}
            placeholder="Your answer..."
            bg="rgba(255,255,255,0.5)"
            color={WD_COLORS.ink}
            borderColor={WD_COLORS.paperShadow}
            fontFamily={WD_FONTS.typewriter}
            _placeholder={{ color: WD_COLORS.inkPencil, fontStyle: 'italic' }}
            _focus={{
              borderColor: WD_COLORS.wax,
              boxShadow: `0 0 0 1px ${WD_COLORS.wax}`,
            }}
            isDisabled={disabled || correct === true}
          />
          <Button
            onClick={submit}
            isLoading={busy}
            isDisabled={disabled || !draft.trim() || correct === true}
            bg={WD_COLORS.wax}
            color={WD_COLORS.paper}
            _hover={{ bg: WD_COLORS.waxHighlight }}
            _disabled={{ bg: WD_COLORS.paperShadow, color: WD_COLORS.inkPencil, cursor: 'not-allowed' }}
            fontFamily={WD_FONTS.typewriter}
            letterSpacing="0.05em"
          >
            Submit
          </Button>
        </HStack>
        )}

        {correct !== true && <TypingIndicator typers={typers} />}

        {/* Wrong answer on file (from anyone on the team). Persistent, so a
            teammate's miss is visible too, not just your own. */}
        {correct === false && (
          <HStack color={WD_COLORS.wax} spacing={2} align="start">
            <WarningIcon mt="3px" />
            <Text fontSize="sm" fontFamily={WD_FONTS.typewriter} fontStyle="italic">
              {showFeedback
                ? 'Watson would like you to check your answer again.'
                : `"${submittedAnswer}"${submittedBy ? ` (from ${submittedBy})` : ''} isn't it. Watson would like you to check again.`}
            </Text>
          </HStack>
        )}

        {attempted && !hintUsed && !hintRevealed && correct !== true && (
          <Button
            size="sm"
            onClick={hintDialog.onOpen}
            alignSelf="flex-start"
            isDisabled={disabled}
            variant="outline"
            borderColor={WD_COLORS.brass}
            color={WD_COLORS.brassDeep}
            bg="rgba(163, 122, 45, 0.1)"
            _hover={{ bg: 'rgba(163, 122, 45, 0.2)', borderColor: WD_COLORS.brassDeep }}
            fontFamily={WD_FONTS.typewriter}
            leftIcon={<Text as="span">🔍</Text>}
          >
            Need a hint?
          </Button>
        )}
      </VStack>

      <HintDialog isOpen={hintDialog.isOpen} onCancel={hintDialog.onClose} onConfirm={confirmHint} />
    </Box>
  );
};

export default PuzzleClueCard;
