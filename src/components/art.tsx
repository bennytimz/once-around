// Papercut art: islands, lantern boats and wrapped gifts, as SVG.
import type { Ribbon } from "../../shared/types.ts";
import { SpiritFigure } from "./SpiritArt.tsx";

export function seeded(str: string) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const RIBBON = { red: "#C8323C", gold: "#D9A441" } as const;
const PAPER = { red: "#2C5A4C", gold: "#7C2731" } as const; // red ribbon on pine paper, gold ribbon on berry paper

function mound(rnd: () => number, w: number, hgt: number, y0: number) {
  // A soft, lumpy dome built from a few random humps.
  const n = 4;
  let d = `M${-w / 2} ${y0}`;
  const pts: [number, number][] = [];
  for (let i = 1; i < n; i++) {
    const x = -w / 2 + (w * i) / n + (rnd() - 0.5) * (w / n) * 0.4;
    const edge = Math.sin((i / n) * Math.PI);
    pts.push([x, y0 - hgt * edge * (0.75 + rnd() * 0.35)]);
  }
  let prev: [number, number] = [-w / 2, y0];
  for (const p of [...pts, [w / 2, y0] as [number, number]]) {
    const cx = (prev[0] + p[0]) / 2;
    d += ` Q${prev[0] + (cx - prev[0]) * 0.6} ${Math.min(prev[1], p[1]) - 4} ${cx} ${(prev[1] + p[1]) / 2 - 2} T${p[0]} ${p[1]}`;
    prev = p;
  }
  return d + " Z";
}

interface IslandProps {
  id: string;
  lit: boolean;
  elf?: boolean;
  /** A Night Sailor's glyph: the island shows the spirit instead of a house. */
  spirit?: string;
  scale?: number;
  you?: boolean;
  host?: boolean;
}

/** A cut-paper island with a tiny house whose window glows when its islander is here. */
export function IslandArt({ id, lit, elf, spirit, scale = 1, you, host }: IslandProps) {
  const rnd = seeded(id);
  const w = 120;
  const back = mound(rnd, w * 1.04, 34 + rnd() * 10, 8);
  const mid = mound(rnd, w * 0.92, 30 + rnd() * 8, 10);
  const front = mound(rnd, w * 0.78, 22 + rnd() * 6, 12);
  const treeA = -38 + rnd() * 12;
  const treeB = 26 + rnd() * 12;
  const roof = elf ? "#2E6B4F" : rnd() > 0.5 ? "#B8323C" : "#8E2A33";
  return (
    <g transform={`scale(${scale})`} className={lit ? "island lit" : "island"}>
      <ellipse cx="0" cy="16" rx="64" ry="9" fill="#020a12" opacity="0.45" />
      <path d={back} fill="#152c27" transform="translate(3,2)" />
      <path d={mid} fill="#1F3D36" />
      {/* snow on the hilltop */}
      <path d={mid} fill="#E8EEF2" opacity="0.92" style={{ clipPath: "inset(0 0 64% 0)" }} />
      <path d={front} fill="#2B5247" />
      <path d={front} fill="none" stroke="rgb(255 255 255 / .12)" strokeWidth="1" />
      {/* little pines */}
      {[treeA, treeB].map((x, i) => (
        <g key={i} transform={`translate(${x},${-4 - i * 3})`}>
          <path d="M0 -22 L8 -8 L4 -8 L10 2 L-10 2 L-4 -8 L-8 -8 Z" fill={i ? "#163a2f" : "#1b4436"} />
          <path d="M0 -22 L5 -13 L-5 -13 Z" fill="#E8EEF2" opacity=".85" />
        </g>
      ))}
      {spirit ? (
        <g transform="translate(0,-8)">
          <SpiritFigure glyph={spirit} />
        </g>
      ) : (
      /* house */
      <g transform="translate(0,-26)">
        {lit && <circle cx="0" cy="2" r="30" fill="url(#windowGlow)" className="window-glow" />}
        <rect x="-12" y="-6" width="24" height="18" fill="#EFE4D2" />
        <rect x="-12" y="-6" width="24" height="18" fill="none" stroke="rgb(0 0 0 / .12)" />
        {elf ? (
          <path d="M-16 -5 L0 -30 Q4 -34 7 -30 L16 -5 Z" fill={roof} />
        ) : (
          <path d="M-16 -5 L0 -20 L16 -5 Z" fill={roof} />
        )}
        {elf ? <circle cx="6" cy="-31" r="3" fill="#F5EDE0" /> : <rect x="6" y="-19" width="5" height="9" fill="#5a3b2c" />}
        <rect x="-5" y="-1" width="10" height="9" rx="1" fill={lit ? "#F4B860" : "#1b2733"} className={lit ? "window" : undefined} />
        <path d="M0 -1 V8 M-5 3.5 H5" stroke={lit ? "#c27b2c" : "#2c3a46"} strokeWidth="1" />
        <path d="M-14 12 H14" stroke="rgb(0 0 0 / .2)" />
      </g>
      )}
      {host && (
        <g transform="translate(22,-58)">
          <path d="M0 0 V26" stroke="#3b2a20" strokeWidth="2" />
          <path d="M0 0 L16 5 L0 10 Z" fill="#F4B860" />
        </g>
      )}
      {you && <ellipse cx="0" cy="14" rx="70" ry="13" fill="none" stroke="#F4B860" strokeWidth="2.5" strokeDasharray="5 6" className="you-ring" />}
    </g>
  );
}

/** A wrapped gift box, drawn about 34 units wide. */
export function GiftGlyph({ ribbon, size = 1 }: { ribbon: Ribbon; size?: number }) {
  const rib = RIBBON[ribbon];
  const paper = PAPER[ribbon];
  return (
    <g transform={`scale(${size})`}>
      <rect x="-15" y="-22" width="30" height="22" fill={paper} />
      <rect x="-15" y="-22" width="30" height="22" fill="none" stroke="rgb(0 0 0 / .25)" />
      <rect x="-17" y="-27" width="34" height="7" fill={paper} />
      <rect x="-3" y="-27" width="6" height="27" fill={rib} />
      <rect x="-15" y="-14" width="30" height="5" fill={rib} />
      <path d="M0 -27 C-12 -40 -18 -26 0 -27 Z M0 -27 C12 -40 18 -26 0 -27 Z" fill={rib} stroke="rgb(0 0 0 / .2)" strokeWidth=".6" />
      <circle cx="0" cy="-27" r="2.6" fill={rib} />
    </g>
  );
}

/** A small boat carrying a gift, with a lantern on a pole. */
export function BoatArt({ ribbon, facing = 1 }: { ribbon: Ribbon; facing?: 1 | -1 }) {
  return (
    <g>
      <circle cx={18 * facing} cy="-40" r="26" fill="url(#lanternGlow)" className="lantern-glow" />
      <path d="M-30 0 Q0 18 30 0 L24 0 Q0 9 -24 0 Z" fill="#5B3A29" />
      <path d="M-32 -1 Q0 15 32 -1" stroke="#7A5038" strokeWidth="3" fill="none" strokeLinecap="round" />
      <line x1={18 * facing} y1="0" x2={18 * facing} y2="-36" stroke="#3B2A20" strokeWidth="1.6" />
      <rect x={18 * facing - 3.5} y="-43" width="7" height="9" rx="1.5" fill="#F4B860" />
      <g transform="translate(-3,1)">
        <GiftGlyph ribbon={ribbon} size={0.78} />
      </g>
    </g>
  );
}

/** Shared SVG defs for glows. Render once inside any <svg> that uses the art. */
export function ArtDefs() {
  return (
    <defs>
      <radialGradient id="windowGlow">
        <stop offset="0" stopColor="#F4B860" stopOpacity=".55" />
        <stop offset="1" stopColor="#F4B860" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="lanternGlow">
        <stop offset="0" stopColor="#F4B860" stopOpacity=".7" />
        <stop offset="1" stopColor="#F4B860" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="spiritGlow">
        <stop offset="0" stopColor="#DCE8F0" stopOpacity=".38" />
        <stop offset="1" stopColor="#DCE8F0" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="homeGlow">
        <stop offset="0" stopColor="#FCE3B0" stopOpacity=".9" />
        <stop offset=".4" stopColor="#F4B860" stopOpacity=".35" />
        <stop offset="1" stopColor="#F4B860" stopOpacity="0" />
      </radialGradient>
    </defs>
  );
}
