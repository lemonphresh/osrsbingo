// A Gielinor Whodunnit — visual identity tokens.
//
// The event page is styled as a detective's desk: dark oiled-leather blotter,
// aged paper case files, faded typewriter notes, red wax accents. Reuses
// spoopy's leather-texture-over-base-color technique but in a warm brown
// palette instead of dusty purple.

// ── Palette ────────────────────────────────────────────────────────────

export const WD_COLORS = {
  // The leather blotter — base for the whole event page
  deskDeep:      '#1a0f08',
  desk:          '#2a1a10',
  deskWorn:      '#3a2718',
  deskEdge:      '#4a3421',

  // Case-file paper (cards, notebook pages)
  paper:         '#efe4c9',
  paperEdge:     '#d6c69b',
  paperShadow:   '#b8a577',
  paperFold:     '#a08c62',

  // Ink on paper — typewriter + handwritten
  ink:           '#2a1810',
  inkFaded:      '#5a3f2c',
  inkPencil:     '#77624a',

  // Manila folder tone (for larger containers)
  manila:        '#c9a86b',
  manilaShadow:  '#a0824e',
  manilaEdge:    '#7e6238',

  // Red wax accents (seals, "confidential" stamps)
  wax:           '#9e2a2e',
  waxDeep:       '#6e1a1e',
  waxHighlight:  '#c44046',

  // Brass / worn gold (for hinting UI)
  brass:         '#a37a2d',
  brassLight:    '#c9a04c',
  brassDeep:     '#6e5019',

  // Muted teal, for progress/complete indicators (Watson's fountain pen)
  fountain:      '#3a6b6f',
  fountainDeep:  '#264749',
};

// ── Fonts ──────────────────────────────────────────────────────────────
//
// Loaded via @fontsource in client/src/index.js.
//   typewriter → Special Elite — case files, buttons, riddles
//   hand       → Caveat        — margin notes, character asides
//   heading    → Georgia serif — big titles ("A Gielinor Whodunnit")
//   body       → Poppins       — fallback for regular UI text

export const WD_FONTS = {
  typewriter: "'Special Elite', 'Courier New', monospace",
  hand:       "'Caveat', 'Kalam', cursive",
  heading:    "'Georgia', 'Times New Roman', serif",
  body:       "'Poppins', 'system-ui', sans-serif",
};

// ── Shared surfaces ────────────────────────────────────────────────────
// Small reusable "sx" prop objects Chakra components can spread. Keeps the
// paper-look consistent without leaking a huge CSS block into every card.

export const PAPER_CARD_SX = {
  bg: WD_COLORS.paper,
  color: WD_COLORS.ink,
  borderRadius: '2px',
  border: '1px solid',
  borderColor: WD_COLORS.paperShadow,
  boxShadow:
    '0 2px 0 rgba(0,0,0,0.15), 0 8px 20px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.4)',
  position: 'relative',
  _before: {
    content: '""',
    position: 'absolute',
    inset: 0,
    background:
      'radial-gradient(ellipse at top left, rgba(0,0,0,0.02) 0%, transparent 40%),' +
      'radial-gradient(ellipse at bottom right, rgba(120,80,20,0.04) 0%, transparent 45%)',
    pointerEvents: 'none',
    borderRadius: 'inherit',
  },
};

export const MANILA_FOLDER_SX = {
  bg: WD_COLORS.manila,
  color: WD_COLORS.ink,
  borderRadius: '4px',
  border: '1px solid',
  borderColor: WD_COLORS.manilaEdge,
  boxShadow:
    '0 4px 0 rgba(0,0,0,0.2), 0 10px 24px rgba(0,0,0,0.4)',
  // Manila tab notch — visible upper-right tab
  position: 'relative',
};

// A subtle deterministic rotation per key, so cards on a "desk" don't sit
// perfectly grid-aligned. Deterministic → same key always same tilt.
export function paperRotation(key, spreadDeg = 2) {
  if (!key) return 0;
  let hash = 0;
  const str = String(key);
  for (let i = 0; i < str.length; i++) hash = (hash * 31 + str.charCodeAt(i)) | 0;
  const range = spreadDeg * 2;
  return ((hash % range) - spreadDeg);
}
