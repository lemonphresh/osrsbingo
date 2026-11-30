import React, { useId, useMemo } from 'react';
import { Box, Icon } from '@chakra-ui/react';

// A Watson-stamped wax seal with a holiday ribbon peeking out from
// underneath. Drawn as SVG so the wax can have an irregular poured edge,
// a real pressed impression, and lighting that reads as wax, not plastic.
//
// Layers, back to front (light comes from the upper left throughout):
//   1. Ribbon tail behind the seal, showing a react-icon
//   2. Poured wax puddle: lumpy, deterministic outline per label
//   3. Raised rim of wax displaced around the signet press
//   4. Pressed depression: darker floor, shadowed upper-left wall,
//      lit lower-right wall
//   5. Beaded border and the label, embossed (raised from the floor)
//   6. Glossy specular highlights and a faint wax texture
//
// Props:
//   label       - short text in the seal (i.e. "OPEN", "042")
//   icon        - react-icons component (i.e. GiChristmasTree)
//   size        - width/height of the seal, px (default 76)
//   rotate      - seal rotation, deg (default -8)
//   ribbonColor - hex for the ribbon body (default deep pine green)
//   ribbonTrim  - hex for the ribbon side highlight (default gold)
//   iconColor   - hex for the icon (default cream)

// Smooth closed path through points using Catmull-Rom to cubic Bezier.
function smoothClosedPath(points) {
  const n = points.length;
  let d = `M ${points[0][0].toFixed(2)} ${points[0][1].toFixed(2)}`;
  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += ` C ${c1x.toFixed(2)} ${c1y.toFixed(2)}, ${c2x.toFixed(2)} ${c2y.toFixed(2)}, ${p2[0].toFixed(2)} ${p2[1].toFixed(2)}`;
  }
  return `${d} Z`;
}

// Lumpy poured-wax outline in a 100x100 box, stable for a given seed.
function puddlePath(seed) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0;
  const s = (Math.abs(h) % 1000) / 160;
  const N = 22;
  const pts = [];
  for (let i = 0; i < N; i++) {
    const t = (i / N) * Math.PI * 2;
    const r =
      43.5 +
      2.6 * Math.sin(3 * t + s) +
      1.6 * Math.sin(5 * t + 2.1 * s) +
      1.1 * Math.sin(8 * t + 3.3 * s) +
      0.7 * Math.sin(13 * t + s * 0.7);
    pts.push([50 + r * Math.cos(t), 50 + r * Math.sin(t)]);
  }
  return smoothClosedPath(pts);
}

// Fit the label inside the pressed ring.
function labelFontSize(text) {
  const n = [...String(text)].length;
  if (n <= 1) return 24;
  if (n === 2) return 19;
  if (n === 3) return 16;
  if (n === 4) return 13.5;
  if (n === 5) return 11.5;
  return 10;
}

const WaxSeal = ({
  label,
  icon: IconComponent,
  size = 76,
  rotate = -8,
  ribbonColor = '#1e5a2b',
  ribbonTrim = '#c9a04c',
  iconColor = '#f4ead0',
}) => {
  const rawId = useId();
  const uid = `wax${rawId.replace(/[^a-zA-Z0-9]/g, '')}`;
  const puddle = useMemo(() => puddlePath(String(label ?? 'W')), [label]);
  const text = String(label ?? '').toUpperCase();
  const fs = labelFontSize(text);
  // Emboss offsets are in viewBox units, so they'd shrink to nothing on
  // small seals. Scale them up as the seal gets smaller to keep ~1px of
  // visible relief.
  const relief = Math.max(0.7, (0.75 * 100) / size);
  // Long labels get squeezed to fit rather than overflow the ring.
  const textFit = [...text].length >= 5 ? { textLength: 44, lengthAdjust: 'spacingAndGlyphs' } : {};

  // Ribbon geometry:
  //   behindAmount = how much of the ribbon is hidden behind the seal
  //   peekAmount   = how much extends BELOW the seal's bottom edge
  const behindAmount = Math.round(size * 0.28);
  const peekAmount = Math.round(size * 0.7);
  const ribbonWidth = Math.round(size * 0.68);
  const ribbonHeight = behindAmount + peekAmount;
  const ribbonTop = size - behindAmount;
  const iconSize = Math.round(size * 0.4);
  const iconBottomPad = Math.round(ribbonHeight * 0.28);
  const clipPath = 'polygon(0 0, 100% 0, 100% 82%, 50% 100%, 0 82%)';

  // Beads around the inside of the pressed ring.
  const beads = useMemo(
    () =>
      Array.from({ length: 24 }, (_, i) => {
        const t = (i / 24) * Math.PI * 2;
        return [50 + 27.2 * Math.cos(t), 50 + 27.2 * Math.sin(t)];
      }),
    [],
  );

  const g = (name) => `${uid}-${name}`;
  const url = (name) => `url(#${g(name)})`;

  return (
    <Box
      position="relative"
      display="inline-block"
      width={`${size}px`}
      height={`${size}px`}
      sx={{ userSelect: 'none' }}
    >
      {IconComponent && (
        <Box
          position="absolute"
          left="50%"
          top={`${ribbonTop}px`}
          transform={`translateX(-50%) rotate(${rotate + 6}deg)`}
          transformOrigin="top center"
          width={`${ribbonWidth}px`}
          height={`${ribbonHeight}px`}
          bg={ribbonColor}
          zIndex={0}
          sx={{ clipPath }}
          filter="drop-shadow(0 5px 8px rgba(0,0,0,0.55))"
          display="flex"
          alignItems="flex-end"
          justifyContent="center"
          pb={`${iconBottomPad}px`}
        >
          {/* Ribbon gold trim on the sides */}
          <Box position="absolute" left="10%" top="0" bottom="18%" width="2px" bg={ribbonTrim} opacity={0.85} />
          <Box position="absolute" right="10%" top="0" bottom="18%" width="2px" bg={ribbonTrim} opacity={0.85} />
          {/* Fabric depth, kept light so it doesn't muddy the icon */}
          <Box
            position="absolute"
            inset={0}
            sx={{
              background:
                'linear-gradient(180deg, rgba(0,0,0,0.2) 0%, transparent 40%, rgba(0,0,0,0.25) 100%)',
              clipPath,
            }}
            pointerEvents="none"
          />
          <Icon
            as={IconComponent}
            boxSize={`${iconSize}px`}
            color={iconColor}
            style={{
              position: 'relative',
              zIndex: 1,
              filter: 'drop-shadow(0 1px 1px rgba(0,0,0,0.5))',
            }}
          />
        </Box>
      )}

      <svg
        viewBox="0 0 100 100"
        width={size}
        height={size}
        aria-hidden="true"
        style={{
          position: 'relative',
          zIndex: 1,
          overflow: 'visible',
          transform: `rotate(${rotate}deg)`,
          filter: 'drop-shadow(0 6px 10px rgba(0,0,0,0.5)) drop-shadow(0 1px 1.5px rgba(0,0,0,0.6))',
        }}
      >
        <defs>
          {/* Wax body: warm highlight upper-left, deep oxblood lower-right */}
          <radialGradient id={g('body')} cx="38%" cy="34%" r="72%">
            <stop offset="0%" stopColor="#d2464f" />
            <stop offset="38%" stopColor="#a8262f" />
            <stop offset="78%" stopColor="#741820" />
            <stop offset="100%" stopColor="#4a0d12" />
          </radialGradient>
          {/* Raised rim: lit on the upper-left, shaded lower-right */}
          <linearGradient id={g('rim')} x1="0.15" y1="0.1" x2="0.85" y2="0.9">
            <stop offset="0%" stopColor="#e2646b" />
            <stop offset="45%" stopColor="#9e2a31" />
            <stop offset="100%" stopColor="#4f0e14" />
          </linearGradient>
          {/* Depression floor: flatter and a touch darker than the body */}
          <radialGradient id={g('floor')} cx="55%" cy="58%" r="62%">
            <stop offset="0%" stopColor="#9a242c" />
            <stop offset="100%" stopColor="#6e161d" />
          </radialGradient>
          {/* Inner wall: shadow falls on the upper-left, light on lower-right */}
          <linearGradient id={g('wall')} x1="0.2" y1="0.15" x2="0.8" y2="0.85">
            <stop offset="0%" stopColor="#2a0306" stopOpacity="0.75" />
            <stop offset="55%" stopColor="#2a0306" stopOpacity="0" />
            <stop offset="100%" stopColor="#ff9aa0" stopOpacity="0.35" />
          </linearGradient>
          {/* Faint mottled wax texture */}
          <filter id={g('grain')} x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="3" />
            <feColorMatrix values="0 0 0 0 0.3  0 0 0 0 0.02  0 0 0 0 0.05  0 0 0 0.55 0" />
          </filter>
          <filter id={g('soft')} x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="1.4" />
          </filter>
          <clipPath id={g('clip')}>
            <path d={puddle} />
          </clipPath>
        </defs>

        {/* 1. Poured puddle */}
        <path d={puddle} fill={url('body')} />
        {/* Edge darkening where the wax thins out at its border */}
        <path d={puddle} fill="none" stroke="#3a080c" strokeOpacity="0.45" strokeWidth="1.4" />
        {/* Wax texture, clipped to the puddle */}
        <rect
          x="0"
          y="0"
          width="100"
          height="100"
          filter={url('grain')}
          clipPath={url('clip')}
          opacity="0.35"
          style={{ mixBlendMode: 'multiply' }}
        />

        {/* 2. Raised rim of displaced wax around the press */}
        <circle cx="50" cy="50" r="34.5" fill={url('rim')} />
        <circle cx="50" cy="50" r="34.5" fill="none" stroke="#2a0306" strokeOpacity="0.35" strokeWidth="0.8" />

        {/* 3. Pressed depression */}
        <circle cx="50" cy="50" r="30.5" fill={url('floor')} />
        <circle cx="50" cy="50" r="30.5" fill={url('wall')} />
        <circle cx="50" cy="50" r="30.5" fill="none" stroke="#2a0306" strokeOpacity="0.55" strokeWidth="1" />

        {/* 4. Beaded border, each bead raised: light dot nudged up-left */}
        {beads.map(([x, y], i) => (
          <g key={i}>
            <circle cx={x + 0.35} cy={y + 0.35} r="1.05" fill="#2a0306" opacity="0.55" />
            <circle cx={x} cy={y} r="0.95" fill="#b8343d" />
            <circle cx={x - 0.3} cy={y - 0.3} r="0.4" fill="#ffb3b8" opacity="0.6" />
          </g>
        ))}

        {/* 5. Embossed label: shadow down-right, highlight up-left, face */}
        {text && (
          <g
            fontFamily="Georgia, 'Times New Roman', serif"
            fontWeight="700"
            fontSize={fs}
            letterSpacing={[...text].length >= 4 ? '0.6' : '0.3'}
            textAnchor="middle"
            dominantBaseline="central"
          >
            <text x={50 + relief} y={50 + relief * 1.2} fill="#1f0204" opacity="0.85" {...textFit}>
              {text}
            </text>
            <text x={50 - relief * 0.8} y={50 - relief * 0.9} fill="#ffc0c4" opacity="0.55" {...textFit}>
              {text}
            </text>
            <text x="50" y="50" fill="#b3313a" {...textFit}>
              {text}
            </text>
          </g>
        )}

        {/* 6. Gloss: soft sheen on the upper-left of the puddle and rim */}
        <ellipse
          cx="33"
          cy="25"
          rx="15"
          ry="6.5"
          fill="#fff"
          opacity="0.22"
          transform="rotate(-32 33 25)"
          filter={url('soft')}
          clipPath={url('clip')}
        />
        <path
          d="M 24 38 A 27 27 0 0 1 40 22"
          fill="none"
          stroke="#fff"
          strokeOpacity="0.4"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
        <circle cx="29" cy="27" r="1.3" fill="#fff" opacity="0.55" />
      </svg>
    </Box>
  );
};

export default WaxSeal;
