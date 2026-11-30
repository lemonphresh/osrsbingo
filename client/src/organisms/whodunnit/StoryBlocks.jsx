import React from 'react';
import { Box, Text, VStack, HStack, Avatar, Tooltip } from '@chakra-ui/react';
import { WD_COLORS, WD_FONTS } from './whodunnitTheme';
import watsonPortrait from '../../assets/whodunnit/watson.png';
import snowflakePortrait from '../../assets/whodunnit/snowflake.png';
import { discordAvatarUrl } from '../../utils/whodunnit/discordAvatar';

// Head-and-shoulders crops of the full-body renders. `width` is the image
// width as a % of the cameo; `left`/`top` shift it so the face sits centered.
const PORTRAITS = {
  watson: { src: watsonPortrait, alt: 'Watson', width: '220%', left: '-60%', top: '-16%' },
  snowflake: { src: snowflakePortrait, alt: 'Snowflake', width: '185%', left: '-28%', top: '-16%' },
};

// Round cameo with a brass ring, like a photo pinned to the case file.
function Portrait({ who, accent }) {
  const p = PORTRAITS[who];
  if (!p) return null;
  return (
    <Box
      flexShrink={0}
      w={{ base: '52px', md: '64px' }}
      h={{ base: '52px', md: '64px' }}
      borderRadius="full"
      overflow="hidden"
      position="relative"
      border="2px solid"
      borderColor={accent}
      boxShadow={`0 0 0 3px rgba(0,0,0,0.35), 0 4px 10px rgba(0,0,0,0.45)`}
      bg="radial-gradient(circle at 50% 35%, #4a3421 0%, #2a1a10 70%)"
    >
      <img
        src={p.src}
        alt={p.alt}
        loading="lazy"
        draggable={false}
        style={{
          position: 'absolute',
          width: p.width,
          maxWidth: 'none',
          left: p.left,
          top: p.top,
          userSelect: 'none',
        }}
      />
    </Box>
  );
}

// Renders the "blocks" array on story nodes. Each block gets a distinct
// treatment so different kinds of content read as different desk items:
//
//   scene            → italic serif narration on the leather (novel voice)
//   watson           → typed dictation card, cream on manila, wax-red mark
//   watson_stage     → same, with a stage direction next to Watson's name
//   character        → typewriter POV — first-person, straight prose
//   character_aside  → handwritten margin scribble in Caveat, brass ink
//   snowflake        → typed dictation card in fountain-teal
//   snowflake_stage  → same, with stage direction
//   stage_direction  → parenthetical action beat in Caveat, muted

// ── Team avatars (for the "you" lines) ─────────────────────────────────
// The character / character_aside blocks address the players as "you", so
// they get a little overlapping stack of the team's Discord avatars.
function TeamAvatars({ team, ring }) {
  const members = (team || []).filter((m) => m.user);
  if (!members.length) return null;
  return (
    <HStack spacing={0} flexShrink={0} pt="2px" aria-label="Your team">
      {members.map((m, i) => {
        const name = m.user.rsn || m.user.displayName || m.user.username;
        const src = discordAvatarUrl(m.user);
        return (
          <Tooltip key={m.id || m.userId || i} label={name} hasArrow openDelay={150}>
            <Avatar
              src={src}
              name={name}
              size="sm"
              boxSize={{ base: '26px', md: '30px' }}
              fontSize="10px"
              bg={src ? WD_COLORS.desk : '#5865F2'}
              color="white"
              border="2px solid"
              borderColor={ring}
              ml={i === 0 ? 0 : { base: '-9px', md: '-10px' }}
              zIndex={members.length - i}
              boxShadow="0 2px 4px rgba(0,0,0,0.4)"
            />
          </Tooltip>
        );
      })}
    </HStack>
  );
}

// ── Speaker card (used for Watson / Snowflake dialogue) ────────────────
function DialogueCard({ label, stage, text, accent, portrait }) {
  return (
    <HStack
      align="flex-start"
      spacing={{ base: 3, md: 4 }}
      position="relative"
      bg="rgba(239, 228, 201, 0.06)"
      borderLeft="3px solid"
      borderLeftColor={accent}
      py={3}
      pl={{ base: 3, md: 4 }}
      pr={3}
      borderRadius="0 3px 3px 0"
    >
      {portrait && <Portrait who={portrait} accent={accent} />}
      <Box flex={1} minW={0}>
      <HStack spacing={2} mb={1.5}>
        <Text
          fontFamily={WD_FONTS.typewriter}
          fontSize="10px"
          fontWeight="bold"
          letterSpacing="0.3em"
          color={accent}
          textTransform="uppercase"
        >
          {label}
        </Text>
        {stage && (
          <Text
            fontFamily={WD_FONTS.hand}
            fontSize="md"
            color={WD_COLORS.brass}
            fontStyle="italic"
            lineHeight="1"
          >
            ({stage})
          </Text>
        )}
      </HStack>
      <Text
        color={WD_COLORS.paper}
        fontFamily={WD_FONTS.typewriter}
        whiteSpace="pre-wrap"
        lineHeight="1.7"
        sx={{
          '& strong': { color: WD_COLORS.brassLight, fontWeight: 'bold' },
          '& em': { fontStyle: 'italic', color: WD_COLORS.paperShadow },
        }}
      >
        {formatInline(text)}
      </Text>
      </Box>
    </HStack>
  );
}

function Block({ block, team }) {
  switch (block.speaker) {
    case 'watson':
      return (
        <DialogueCard label="Watson" text={block.text} accent={WD_COLORS.waxHighlight} portrait="watson" />
      );
    case 'watson_stage':
      return (
        <DialogueCard
          label="Watson"
          stage={block.stage}
          text={block.text}
          accent={WD_COLORS.waxHighlight}
          portrait="watson"
        />
      );
    case 'snowflake':
      return (
        <DialogueCard label="Snowflake" text={block.text} accent={WD_COLORS.fountain} portrait="snowflake" />
      );
    case 'snowflake_stage':
      return (
        <DialogueCard
          label="Snowflake"
          stage={block.stage}
          text={block.text}
          accent={WD_COLORS.fountain}
          portrait="snowflake"
        />
      );

    case 'character':
      // First-person straight prose, typewritten. Feels like a field agent's
      // dictated observation — no speaker label, just the line.
      return (
        <HStack align="flex-start" spacing={3} pl={2}>
          <TeamAvatars team={team} ring={WD_COLORS.paperShadow} />
          <Text
            color={WD_COLORS.paper}
            fontFamily={WD_FONTS.typewriter}
            whiteSpace="pre-wrap"
            lineHeight="1.7"
            flex={1}
            minW={0}
            sx={{
              '& strong': { color: WD_COLORS.brassLight, fontWeight: 'bold' },
            }}
          >
            {formatInline(block.text)}
          </Text>
        </HStack>
      );

    case 'character_aside':
      // Internal monologue — bigger handwritten scrawl in brass ink, no
      // background. Like a note the character jotted in the margin.
      return (
        <HStack
          align="flex-start"
          spacing={3}
          pl={4}
          borderLeft="2px dashed"
          borderLeftColor="rgba(163, 122, 45, 0.4)"
        >
          <TeamAvatars team={team} ring={WD_COLORS.brass} />
          <Text
            flex={1}
            minW={0}
            color={WD_COLORS.brassLight}
            fontFamily={WD_FONTS.hand}
            fontSize="xl"
            fontStyle="italic"
            whiteSpace="pre-wrap"
            lineHeight="1.35"
            sx={{
              '& strong': { color: WD_COLORS.paper, fontWeight: 'bold' },
              '& em': { fontStyle: 'italic' },
            }}
          >
            {formatInline(block.text)}
          </Text>
        </HStack>
      );

    case 'stage_direction':
      return (
        <Text
          textAlign="center"
          color={WD_COLORS.brass}
          fontFamily={WD_FONTS.hand}
          fontSize="lg"
          fontStyle="italic"
          opacity={0.75}
          py={1}
        >
          {block.text}
        </Text>
      );

    case 'scene':
    default:
      // Narrator voice — italic serif on the leather. No card, feels like
      // reading a novel paragraph.
      return (
        <Text
          color={WD_COLORS.paper}
          fontFamily={WD_FONTS.heading}
          fontStyle="italic"
          fontSize="md"
          whiteSpace="pre-wrap"
          lineHeight="1.8"
          sx={{
            '& strong': { fontStyle: 'normal', color: WD_COLORS.brassLight, fontWeight: 'bold' },
            '& em': { fontStyle: 'italic' },
          }}
        >
          {formatInline(block.text)}
        </Text>
      );
  }
}

// Very lightweight markdown-ish renderer: **bold** and _italic_.
function formatInline(text) {
  if (!text) return null;
  const parts = [];
  let remaining = text;
  const re = /(\*\*[^*]+\*\*|_[^_]+_)/;
  let i = 0;
  while (remaining) {
    const m = remaining.match(re);
    if (!m) {
      parts.push(<span key={i++}>{remaining}</span>);
      break;
    }
    const idx = m.index;
    if (idx > 0) parts.push(<span key={i++}>{remaining.slice(0, idx)}</span>);
    const tok = m[0];
    if (tok.startsWith('**')) {
      parts.push(<strong key={i++}>{tok.slice(2, -2)}</strong>);
    } else {
      parts.push(<em key={i++}>{tok.slice(1, -1)}</em>);
    }
    remaining = remaining.slice(idx + tok.length);
  }
  return parts;
}

// `team` (campaign.members) is optional; when present, the "you" lines show
// the team's Discord avatars.
const StoryBlocks = ({ blocks, team }) => {
  if (!blocks || !blocks.length) return null;
  return (
    <VStack spacing={5} align="stretch">
      {blocks.map((b, i) => (
        <Block key={i} block={b} team={team} />
      ))}
    </VStack>
  );
};

export default StoryBlocks;
export { formatInline };
