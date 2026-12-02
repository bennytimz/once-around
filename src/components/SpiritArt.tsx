import type { ReactElement } from "react";

// The Night Sailors' avatars: small cut-paper spirits standing where a house
// would be. Each is drawn about 44 units tall, centred on x = 0, feet at y = 0.

const CREAM = "#F5EDE0";
const FROST = "#DCE8F0";
const AMBER = "#F4B860";
const EMBER = "#E2683C";
const NIGHT = "#0B1A2B";
const INK = "#2A211C";
const PINE = "#1b4436";

const shadow = { filter: "drop-shadow(0 2px 1.5px rgb(0 0 0 / .45))" };

function Lantern() {
  return (
    <g style={shadow}>
      <path d="M0 -44 V-38" stroke={INK} strokeWidth="2" />
      <path d="M-7 -38 H7 L5 -34 H-5 Z" fill={INK} />
      <rect x="-8" y="-34" width="16" height="22" rx="3" fill={AMBER} />
      <path d="M-4 -30 V-16 M4 -30 V-16" stroke="#c27b2c" strokeWidth="1.4" />
      <rect x="-6" y="-12" width="12" height="4" fill={INK} />
      <path d="M-11 -2 Q0 -10 11 -2" stroke={FROST} strokeWidth="2.4" fill="none" strokeLinecap="round" />
    </g>
  );
}

function Ferryman() {
  return (
    <g style={shadow}>
      <path d="M16 -44 L-14 0" stroke="#7A5038" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M-14 0 L-18 6 L-10 4 Z" fill="#7A5038" />
      <path d="M0 -40 C-9 -40 -11 -30 -11 -24 L-14 0 H12 L9 -24 C9 -30 8 -40 0 -40 Z" fill={FROST} />
      <path d="M0 -36 C-5 -36 -6 -30 -6 -27 H6 C6 -30 5 -36 0 -36 Z" fill={NIGHT} />
      <circle cx="-2" cy="-29" r="1.1" fill={AMBER} />
      <circle cx="2.5" cy="-29" r="1.1" fill={AMBER} />
      <path d="M-11 -14 H10" stroke="#b9cbd6" strokeWidth="1.2" />
    </g>
  );
}

function Tide() {
  return (
    <g style={shadow}>
      <path d="M-18 0 C-18 -18 -6 -34 10 -34 C20 -34 22 -22 13 -20 C6 -18 4 -26 9 -27 C0 -30 -6 -16 -2 0 Z" fill={FROST} />
      <path d="M-12 0 C-12 -12 -4 -22 6 -24" stroke="#8fb1c6" strokeWidth="2" fill="none" />
      <circle cx="12" cy="-28" r="1.6" fill={NIGHT} />
      <path d="M-20 0 Q-14 -4 -8 0 Q-2 -4 4 0 Q10 -4 16 0" stroke={CREAM} strokeWidth="2" fill="none" />
    </g>
  );
}

function Ember() {
  return (
    <g style={shadow}>
      <path d="M0 -44 C6 -34 16 -28 12 -12 C10 -4 4 0 0 0 C-4 0 -11 -4 -12 -12 C-14 -22 -6 -26 -4 -34 C-2 -28 2 -28 0 -44 Z" fill={EMBER} />
      <path d="M0 -26 C4 -20 7 -16 5 -9 C4 -4 2 -2 0 -2 C-3 -2 -6 -5 -5 -10 C-4 -15 -1 -17 0 -26 Z" fill={AMBER} />
      <circle cx="0" cy="-8" r="2.4" fill="#FCE3B0" />
    </g>
  );
}

function Owl() {
  return (
    <g style={shadow}>
      <path d="M-12 0 C-15 -12 -13 -28 -11 -36 L-6 -30 C-2 -32 2 -32 6 -30 L11 -36 C13 -28 15 -12 12 0 Z" fill="#8a6a4f" />
      <path d="M-7 -2 C-9 -10 -8 -16 0 -18 C8 -16 9 -10 7 -2 Z" fill={CREAM} opacity=".85" />
      <circle cx="-5" cy="-24" r="4.6" fill={CREAM} />
      <circle cx="5" cy="-24" r="4.6" fill={CREAM} />
      <circle cx="-5" cy="-24" r="2.2" fill={AMBER} />
      <circle cx="5" cy="-24" r="2.2" fill={AMBER} />
      <path d="M-1.5 -20 L0 -16 L1.5 -20 Z" fill={INK} />
      <path d="M-6 -10 Q0 -7 6 -10 M-5 -6 Q0 -3 5 -6" stroke="#8a6a4f" strokeWidth="1" fill="none" />
    </g>
  );
}

function Aurora() {
  return (
    <g style={shadow}>
      <path d="M-18 -10 C-12 -30 -4 -18 0 -36 C4 -20 10 -34 16 -14" stroke="#8fd3a8" strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M-14 -4 C-8 -22 -2 -12 2 -28 C6 -14 12 -24 18 -6" stroke="#6fc3c9" strokeWidth="3" fill="none" strokeLinecap="round" opacity=".9" />
      <path d="M-10 0 C-5 -12 0 -6 4 -18 C8 -8 12 -14 16 0" stroke="#c9a6e0" strokeWidth="2.4" fill="none" strokeLinecap="round" opacity=".85" />
    </g>
  );
}

function Bell() {
  return (
    <g style={shadow}>
      <path d="M-4 -42 H4 V-38 H-4 Z" fill={INK} />
      <path d="M0 -38 C-9 -38 -11 -28 -11 -20 C-11 -12 -15 -9 -16 -6 H16 C15 -9 11 -12 11 -20 C11 -28 9 -38 0 -38 Z" fill="#D9A441" />
      <path d="M-6 -30 C-7 -24 -7 -18 -8 -12" stroke="#FCE3B0" strokeWidth="1.6" fill="none" opacity=".8" />
      <circle cx="0" cy="-2" r="3.2" fill="#a77826" />
      <path d="M-16 -6 H16" stroke="#a77826" strokeWidth="1.4" />
      <path d="M-22 -26 Q-19 -22 -22 -18 M22 -26 Q19 -22 22 -18" stroke={FROST} strokeWidth="1.4" fill="none" opacity=".8" />
    </g>
  );
}

function Fox() {
  return (
    <g style={shadow}>
      <path d="M8 0 C20 -2 24 -14 18 -22 C22 -12 14 -6 6 -6 Z" fill={EMBER} />
      <path d="M19 -21 C21 -18 21 -15 20 -12 C18 -14 17 -18 19 -21 Z" fill={CREAM} />
      <path d="M-10 0 C-12 -10 -8 -18 0 -20 C8 -18 10 -10 8 0 Z" fill={EMBER} />
      <path d="M-12 -38 L-8 -24 L-2 -28 Z M12 -38 L8 -24 L2 -28 Z" fill={EMBER} />
      <path d="M-9 -28 C-9 -34 -4 -36 0 -36 C4 -36 9 -34 9 -28 L0 -16 Z" fill={EMBER} />
      <path d="M-9 -28 L0 -16 L-3 -26 Z M9 -28 L0 -16 L3 -26 Z" fill={CREAM} />
      <circle cx="0" cy="-17" r="1.6" fill={INK} />
      <path d="M-5 -27 l2 1 M5 -27 l-2 1" stroke={INK} strokeWidth="1.4" strokeLinecap="round" />
    </g>
  );
}

function Starling() {
  return (
    <g style={shadow}>
      <path d="M-16 -14 C-8 -16 -2 -22 4 -22 C10 -22 12 -18 16 -18 L11 -15 C11 -6 4 -2 -4 -4 L-12 0 L-9 -6 C-12 -8 -14 -11 -16 -14 Z" fill="#3e4c66" />
      <path d="M-4 -14 C2 -16 6 -12 4 -7" stroke="#7d8fb3" strokeWidth="1.4" fill="none" />
      <circle cx="7" cy="-19" r="1.2" fill={CREAM} />
      <path d="M0 -44 L2 -38 L8 -38 L3 -34 L5 -28 L0 -32 L-5 -28 L-3 -34 L-8 -38 L-2 -38 Z" fill={AMBER} />
      <path d="M-3 0 V4 M2 -1 V4" stroke={INK} strokeWidth="1.2" />
    </g>
  );
}

function PineKeeper() {
  return (
    <g style={shadow}>
      <path d="M0 -38 L10 -22 H5 L14 -8 H-14 L-5 -22 H-10 Z" fill={PINE} />
      <path d="M0 -38 L5 -30 H-5 Z M-5 -22 H5 L8 -17 H-8 Z" fill={CREAM} opacity=".9" />
      <rect x="-2.5" y="-8" width="5" height="8" fill="#5a3b2c" />
      <path d="M0 -46 L1.6 -42 H5.5 L2.4 -39.6 L3.6 -36 L0 -38.4 L-3.6 -36 L-2.4 -39.6 L-5.5 -42 H-1.6 Z" fill={AMBER} />
      <circle cx="-6" cy="-14" r="1.4" fill={EMBER} />
      <circle cx="5" cy="-24" r="1.4" fill={AMBER} />
    </g>
  );
}

const FIGURES: Record<string, () => ReactElement> = {
  lantern: Lantern,
  ferryman: Ferryman,
  tide: Tide,
  ember: Ember,
  owl: Owl,
  aurora: Aurora,
  bell: Bell,
  fox: Fox,
  starling: Starling,
  pine: PineKeeper,
};

/** A Night Sailor's avatar, with a soft halo so spirits read differently from houses. */
export function SpiritFigure({ glyph }: { glyph: string }) {
  const F = FIGURES[glyph] ?? Lantern;
  return (
    <g className="spirit">
      <circle cx="0" cy="-22" r="30" fill="url(#spiritGlow)" className="spirit-glow" />
      <F />
    </g>
  );
}
