import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { Box, Text, useBreakpointValue } from '@chakra-ui/react';
import WaxSeal from './WaxSeal';
import { WD_COLORS, WD_FONTS } from './whodunnitTheme';

// Full-screen envelope overlay. The player breaks the wax seal, the flap
// swings open, a case-file letter slides up out of the envelope, then the
// overlay fades to reveal the page beneath.
//
// Phases:
//   closed   sealed envelope, idling, awaiting a click / Enter / Space
//   opening  seal pops off, flap rotates open
//   rising   flap drops behind the letter, letter slides up and out
//   done     overlay dismissed, page interactable
//
// Props:
//   icon         react-icon for the wax seal ribbon
//   sealLabel    short label pressed into the seal
//   storageKey   if set, only shows once per session per key
//   addressee    handwritten "To:" line on the envelope (i.e. agency name)
//   letterKicker small typed line at the top of the letter (i.e. "Chapter 4")
//   letterTitle  title typed on the letter (i.e. the node title)

const ENVELOPE_COLOR = '#d2b47a';
const ENVELOPE_ACCENT = '#b0915a';
const ENVELOPE_INSIDE = '#6e5130';

// Timings (ms). Keep in sync with the transition durations below.
const SEAL_MS = 300; // seal pops off before the flap moves
const FLAP_MS = 600;
const OPENING_MS = SEAL_MS + FLAP_MS;
const RISING_MS = 1250; // letter slides out, then a beat to read it

// Envelope geometry, as fractions of the envelope's height.
const FLAP_DEPTH = 0.58; // how far the top flap's tip reaches down

// Bottom edge of the site header (banners + nav), clamped to the viewport.
// The overlay starts here so dismissible banners and nav stay usable.
// Tracks banner collapse, window resize, and scroll.
function useHeaderBottom(active) {
  const [bottom, setBottom] = useState(0);
  useEffect(() => {
    if (!active) return undefined;
    const header = document.querySelector('[data-site-header]');
    if (!header) return undefined;
    const measure = () => setBottom(Math.max(0, Math.round(header.getBoundingClientRect().bottom)));
    measure();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    ro?.observe(header);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, { passive: true });
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure);
    };
  }, [active]);
  return bottom;
}

const EnvelopeReveal = ({
  children,
  icon,
  sealLabel = 'W',
  storageKey,
  addressee,
  letterKicker = 'From the Casebook of Watson',
  letterTitle = 'Case File',
  envelopeColor = ENVELOPE_COLOR,
  accentColor = ENVELOPE_ACCENT,
  insideColor = ENVELOPE_INSIDE,
}) => {
  const reduceMotion = useReducedMotion();
  const shouldShow = useMemo(() => {
    if (!storageKey) return true;
    try {
      return !sessionStorage.getItem(`wd-envelope-${storageKey}`);
    } catch {
      return true;
    }
  }, [storageKey]);

  const [phase, setPhase] = useState(shouldShow ? 'closed' : 'done');
  const headerBottom = useHeaderBottom(phase !== 'done');

  // Drive the phase timeline once the seal is broken.
  useEffect(() => {
    if (phase === 'opening') {
      const t = setTimeout(() => setPhase('rising'), OPENING_MS);
      return () => clearTimeout(t);
    }
    if (phase === 'rising') {
      const t = setTimeout(() => setPhase('done'), RISING_MS);
      return () => clearTimeout(t);
    }
    if (phase === 'done' && storageKey) {
      try {
        sessionStorage.setItem(`wd-envelope-${storageKey}`, '1');
      } catch {
        // ignore
      }
    }
    return undefined;
  }, [phase, storageKey]);

  const onOpen = () => {
    if (phase !== 'closed') return;
    setPhase(reduceMotion ? 'done' : 'opening');
  };

  return (
    <>
      {/* Children mount immediately so data queries fire, but stay hidden
          until the envelope is dismissed so nothing bleeds through. */}
      <Box
        style={{
          visibility: phase === 'done' ? 'visible' : 'hidden',
          pointerEvents: phase === 'done' ? 'auto' : 'none',
        }}
      >
        {children}
      </Box>
      <AnimatePresence>
        {phase !== 'done' && (
          <motion.div
            key="envelope-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45 }}
            style={{
              position: 'fixed',
              // Starts below the banners + nav so they stay visible and
              // clickable (i.e. dismissing a banner). The envelope is sized
              // to the remaining height via --wd-avail-h.
              top: headerBottom,
              left: 0,
              right: 0,
              bottom: 0,
              '--wd-avail-h': `calc(100vh - ${headerBottom}px)`,
              // Below the nav (z 20) so its gem logo, which hangs below the
              // bar, still draws on top.
              zIndex: 15,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '24px 16px',
              gap: '36px',
              // Desk-lamp pool of warm light around the envelope.
              background:
                'radial-gradient(ellipse 60% 55% at 50% 48%, rgba(120, 82, 36, 0.38) 0%, rgba(40, 24, 10, 0.88) 60%, rgba(12, 7, 3, 0.96) 100%)',
              backdropFilter: 'blur(14px)',
              WebkitBackdropFilter: 'blur(14px)',
            }}
          >
            <Envelope
              phase={phase}
              icon={icon}
              sealLabel={sealLabel}
              addressee={addressee}
              letterKicker={letterKicker}
              letterTitle={letterTitle}
              envelopeColor={envelopeColor}
              accentColor={accentColor}
              insideColor={insideColor}
              onOpen={onOpen}
              reduceMotion={reduceMotion}
            />
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: phase === 'closed' ? 1 : 0, y: 0 }}
              transition={{ delay: phase === 'closed' ? 0.4 : 0, duration: 0.35 }}
              style={{ textAlign: 'center', pointerEvents: 'none' }}
            >
              <Text
                fontFamily={WD_FONTS.hand}
                fontSize={{ base: '2xl', md: '3xl' }}
                color={WD_COLORS.brassLight}
                lineHeight="1"
              >
                break the seal
              </Text>
              <Text
                fontFamily={WD_FONTS.typewriter}
                fontSize="10px"
                letterSpacing="0.35em"
                textTransform="uppercase"
                color={WD_COLORS.brass}
                opacity={0.7}
                mt={2}
              >
                click or press enter
              </Text>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

const Envelope = ({
  phase,
  icon,
  sealLabel,
  addressee,
  letterKicker,
  letterTitle,
  envelopeColor,
  accentColor,
  insideColor,
  onOpen,
  reduceMotion,
}) => {
  const ref = useRef(null);
  const sealSize = useBreakpointValue({ base: 72, md: 104 }) ?? 104;
  const isClosed = phase === 'closed';
  const flapOpen = phase === 'opening' || phase === 'rising';
  const letterOut = phase === 'rising';

  // Focus the envelope so Enter / Space works without hunting for it.
  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
  }, []);

  const onKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onOpen();
    }
  };

  return (
    // Idle float while sealed. Separate wrapper so it doesn't fight the
    // hover lift on the envelope itself.
    <motion.div
      initial={false}
      animate={{ y: isClosed ? '0%' : '28%' }}
      transition={{ duration: 0.9, ease: [0.4, 0, 0.2, 1], delay: isClosed ? 0 : SEAL_MS / 1000 }}
    >
    <motion.div
      animate={isClosed && !reduceMotion ? { y: [0, -6, 0] } : { y: 0 }}
      transition={isClosed ? { duration: 4, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.3 }}
    >
      <Box
        ref={ref}
        role="button"
        tabIndex={0}
        aria-label="Break the seal and open the case file"
        onClick={onOpen}
        onKeyDown={onKeyDown}
        cursor={isClosed ? 'pointer' : 'default'}
        position="relative"
        // Width also capped by viewport height: the opened flap + letter
        // need roughly 1.6x the envelope height of vertical room.
        width="min(520px, 86vw, calc((var(--wd-avail-h, 100vh) - 140px) * 0.86))"
        sx={{ aspectRatio: '8 / 5' }}
        outline="none"
        transition="transform 0.25s ease"
        _hover={isClosed ? { transform: 'translateY(-4px) rotate(-0.5deg)' } : undefined}
        _focusVisible={{ boxShadow: `0 0 0 3px ${WD_COLORS.brassLight}`, borderRadius: '4px' }}
      >
        {/* Cast shadow on the desk */}
        <Box
          position="absolute"
          left="4%"
          right="4%"
          bottom="-7%"
          height="16%"
          borderRadius="50%"
          bg="rgba(0,0,0,0.55)"
          filter="blur(14px)"
          zIndex={0}
        />

        {/* Inside of the envelope, seen through the V once the flap opens */}
        <Box
          position="absolute"
          inset={0}
          zIndex={1}
          borderRadius="4px"
          sx={{
            background: `linear-gradient(180deg, ${insideColor} 0%, #4a3418 100%)`,
            boxShadow: 'inset 0 14px 28px rgba(0,0,0,0.6)',
          }}
        />

        {/* The letter. Sits inside the pocket and slides up once opened. */}
        <motion.div
          initial={false}
          animate={{ y: letterOut ? '-50%' : '0%' }}
          transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
          style={{
            position: 'absolute',
            left: '7%',
            right: '7%',
            top: '6%',
            // Tall enough that, risen, its bottom edge stays tucked behind
            // the bottom flap instead of exposing the envelope's inside.
            height: '92%',
            zIndex: 2,
          }}
        >
          <Letter kicker={letterKicker} title={letterTitle} />
        </motion.div>

        {/* Front pocket: left, right and bottom flaps folded over the letter */}
        <Box position="absolute" inset={0} zIndex={3} pointerEvents="none">
          <Pocket envelopeColor={envelopeColor} accentColor={accentColor} />

          {addressee && (
            <Text
              position="absolute"
              left="8%"
              bottom="9%"
              maxW="36%"
              noOfLines={2}
              fontFamily={WD_FONTS.hand}
              fontSize={{ base: 'md', md: 'xl' }}
              color={WD_COLORS.ink}
              opacity={0.78}
              transform="rotate(-4deg)"
              lineHeight="1.1"
            >
              To: {addressee}
            </Text>
          )}

          {/* Rubber-stamped CONFIDENTIAL, slightly uneven ink */}
          <Box
            position="absolute"
            right="7%"
            bottom="11%"
            px={2}
            py={0.5}
            border="2px solid"
            borderColor="rgba(158, 42, 46, 0.7)"
            borderRadius="3px"
            transform="rotate(7deg)"
            fontFamily={WD_FONTS.typewriter}
            fontSize={{ base: '9px', md: '11px' }}
            letterSpacing="0.22em"
            color="rgba(158, 42, 46, 0.75)"
            sx={{ maskImage: 'linear-gradient(100deg, #000 60%, rgba(0,0,0,0.55) 85%, #000 100%)' }}
          >
            CONFIDENTIAL
          </Box>
        </Box>

        {/* Top flap. Hinged on the top edge. Front face is paper, back face
            is the darker inside, so it reads correctly once flipped up. */}
        <motion.div
          initial={false}
          animate={{ rotateX: flapOpen ? 180 : 0 }}
          transition={{ duration: FLAP_MS / 1000, delay: flapOpen ? SEAL_MS / 1000 : 0, ease: [0.5, 0, 0.25, 1] }}
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: `${FLAP_DEPTH * 100}%`,
            transformOrigin: 'top center',
            transformPerspective: 1600,
            transformStyle: 'preserve-3d',
            // While sealed the flap covers everything. Once it's flipped up,
            // drop it behind the letter so the letter rises in front of it.
            zIndex: letterOut ? 1 : 4,
            pointerEvents: 'none',
          }}
        >
          <FlapFace color={envelopeColor} accent={accentColor} />
          <FlapFace color={insideColor} accent="#5a4020" back />
        </motion.div>

        {/* Wax seal at the flap tip. Separate from the flap so it can pop
            off on its own before the flap swings. */}
        <motion.div
          initial={false}
          animate={
            flapOpen
              ? { scale: [1, 1.16, 0.7], rotate: [0, -8, 24], opacity: [1, 1, 0], y: ['-50%', '-68%', '20%'] }
              : { scale: 1, rotate: 0, opacity: 1, y: '-50%' }
          }
          transition={{ duration: SEAL_MS / 1000 + 0.05, times: [0, 0.4, 1], ease: 'easeIn' }}
          style={{
            position: 'absolute',
            left: '50%',
            top: `${FLAP_DEPTH * 100}%`,
            x: '-50%',
            y: '-50%',
            zIndex: 5,
            pointerEvents: 'none',
          }}
        >
          <WaxSeal label={sealLabel} icon={icon} rotate={-6} size={sealSize} />
        </motion.div>
      </Box>
    </motion.div>
    </motion.div>
  );
};

// One face of the top flap, as an SVG triangle with a softened tip.
const FlapFace = ({ color, accent, back = false }) => {
  const id = back ? 'wd-flap-back' : 'wd-flap-front';
  return (
    <svg
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        overflow: 'visible',
        backfaceVisibility: 'hidden',
        WebkitBackfaceVisibility: 'hidden',
        transform: back ? 'rotateX(180deg)' : undefined,
      }}
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} />
          <stop offset="100%" stopColor={accent} />
        </linearGradient>
      </defs>
      {back ? (
        // Drawn tip-up: the face's own rotateX(180) plus the flap's 180
        // cancel out vertically, so this ends up hinge-down, tip-up.
        <path d="M0 100 H100 L54.5 6 Q50 -1 45.5 6 Z" fill={`url(#${id})`} />
      ) : (
        <>
          <path d="M0 0 H100 L54.5 94 Q50 101 45.5 94 Z" fill={`url(#${id})`} />
          {/* Edge shading where the flap sits over the pocket */}
          <path
            d="M0 0 L45.5 94 Q50 101 54.5 94 L100 0"
            fill="none"
            stroke="rgba(60, 38, 14, 0.35)"
            strokeWidth="0.9"
            vectorEffect="non-scaling-stroke"
          />
          {/* Crease highlight along the top fold */}
          <path d="M0 0.6 H100" stroke="rgba(255,255,255,0.35)" strokeWidth="0.8" />
        </>
      )}
    </svg>
  );
};

// Left, right and bottom flaps as one SVG so the fold shading lines up.
// viewBox matches the 8:5 envelope so nothing stretches.
const Pocket = ({ envelopeColor, accentColor }) => (
  <svg
    viewBox="0 0 160 100"
    preserveAspectRatio="none"
    style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible' }}
  >
    <defs>
      <linearGradient id="wd-pocket-left" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor={accentColor} />
        <stop offset="100%" stopColor={envelopeColor} />
      </linearGradient>
      <linearGradient id="wd-pocket-right" x1="1" y1="0" x2="0" y2="0">
        <stop offset="0%" stopColor={accentColor} />
        <stop offset="100%" stopColor={envelopeColor} />
      </linearGradient>
      <linearGradient id="wd-pocket-bottom" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor={envelopeColor} />
        <stop offset="100%" stopColor={accentColor} />
      </linearGradient>
      <filter id="wd-pocket-shadow" x="-10%" y="-20%" width="120%" height="140%">
        <feDropShadow dx="0" dy="-0.8" stdDeviation="1.1" floodColor="#000" floodOpacity="0.28" />
      </filter>
      {/* Paper grain */}
      <filter id="wd-paper-grain">
        <feTurbulence type="fractalNoise" baseFrequency="1.6" numOctaves="2" seed="7" />
        <feColorMatrix
          values="0 0 0 0 0.25  0 0 0 0 0.17  0 0 0 0 0.08  0 0 0 0.5 0"
        />
      </filter>
      <clipPath id="wd-pocket-clip">
        <path d="M0 0 L78 56 L0 100 Z" />
        <path d="M160 0 L82 56 L160 100 Z" />
        <path d="M0 100 L72 52 Q80 46 88 52 L160 100 Z" />
      </clipPath>
    </defs>

    {/* Side flaps */}
    <path d="M0 0 L78 56 Q80 57.5 78 59 L0 100 Z" fill="url(#wd-pocket-left)" />
    <path d="M160 0 L82 56 Q80 57.5 82 59 L160 100 Z" fill="url(#wd-pocket-right)" />
    {/* Bottom flap, folded over the sides, casting a soft shadow upward */}
    <path
      d="M0 100 L72 52 Q80 46 88 52 L160 100 Z"
      fill="url(#wd-pocket-bottom)"
      filter="url(#wd-pocket-shadow)"
    />
    {/* Fold edge highlights */}
    <path
      d="M0 100 L72 52 Q80 46 88 52 L160 100"
      fill="none"
      stroke="rgba(255,255,255,0.28)"
      strokeWidth="0.5"
    />
    <path d="M0 0 L78 56 M160 0 L82 56" fill="none" stroke="rgba(0,0,0,0.12)" strokeWidth="0.5" />

    {/* Grain over all three flaps */}
    <rect
      x="0"
      y="0"
      width="160"
      height="100"
      filter="url(#wd-paper-grain)"
      clipPath="url(#wd-pocket-clip)"
      opacity="0.35"
      style={{ mixBlendMode: 'multiply' }}
    />
  </svg>
);

// The case-file letter tucked inside. Only the top ~third is ever visible,
// so the content is front-loaded.
const Letter = ({ kicker, title }) => (
  <Box
    position="relative"
    width="100%"
    height="100%"
    bg={WD_COLORS.paper}
    borderRadius="2px"
    border="1px solid"
    borderColor={WD_COLORS.paperShadow}
    boxShadow="0 -2px 10px rgba(0,0,0,0.25), inset 0 1px 0 rgba(255,255,255,0.5)"
    px={{ base: 4, md: 6 }}
    pt={{ base: 3, md: 5 }}
    overflow="hidden"
  >
    <Text
      fontFamily={WD_FONTS.typewriter}
      fontSize={{ base: '8px', md: '10px' }}
      letterSpacing="0.3em"
      textTransform="uppercase"
      color={WD_COLORS.wax}
      noOfLines={1}
    >
      {kicker}
    </Text>
    <Text
      fontFamily={WD_FONTS.heading}
      fontStyle="italic"
      fontSize={{ base: 'md', md: '2xl' }}
      color={WD_COLORS.ink}
      lineHeight="1.15"
      mt={1}
      noOfLines={2}
    >
      {title}
    </Text>
    <Box borderBottom="1px solid" borderColor={WD_COLORS.paperShadow} mt={{ base: 2, md: 3 }} />
    {/* Faint typed lines, suggestion of a report */}
    {[92, 84, 88, 60].map((w, i) => (
      <Box
        key={i}
        h={{ base: '3px', md: '4px' }}
        w={`${w}%`}
        bg="rgba(42, 24, 16, 0.13)"
        borderRadius="1px"
        mt={{ base: 2, md: 3 }}
      />
    ))}
  </Box>
);

export default EnvelopeReveal;
