import type { ReactNode } from "react";
import { AbsoluteFill, Easing, interpolate, Sequence, useCurrentFrame, useVideoConfig } from "remotion";
import { FPS } from "./data";
import { C, Title } from "./parts";

/* Full-bleed papercut scenes drawn in SVG: no website UI. Everything moves every frame. */

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const smooth = Easing.inOut(Easing.sin);
/** 0 → 1 between seconds a and b. */
export const ramp = (t: number, a: number, b: number) => interpolate(t, [a, b], [0, 1], { ...clamp, easing: smooth });

/** A tiny deterministic random, so every render draws the same sky. */
function rnd(i: number) {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function wavePath(y: number, amp: number, wl: number, phase: number, x0 = -600, x1 = 4800) {
  let d = `M${x0} 1400 L${x0} ${y}`;
  for (let x = x0; x <= x1; x += 30) d += ` L${x} ${(y + amp * Math.sin((x / wl) * Math.PI * 2 + phase) + amp * 0.35 * Math.sin((x / (wl * 0.43)) * Math.PI * 2 - phase * 1.3)).toFixed(1)}`;
  return d + ` L${x1} 1400 Z`;
}

export function PaperDefs() {
  return (
    <defs>
      <filter id="pc-shadow" x="-20%" y="-20%" width="140%" height="160%">
        <feDropShadow dx="0" dy="6" stdDeviation="6" floodColor="#020812" floodOpacity=".55" />
      </filter>
      <filter id="pc-soft" x="-20%" y="-20%" width="140%" height="160%">
        <feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="#020812" floodOpacity=".45" />
      </filter>
      <filter id="pc-blur">
        <feGaussianBlur stdDeviation="18" />
      </filter>
      <linearGradient id="pc-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#050d18" />
        <stop offset=".55" stopColor="#10284a" />
        <stop offset="1" stopColor="#1f4a72" />
      </linearGradient>
      <radialGradient id="pc-moon">
        <stop offset="0" stopColor="#FFF6DE" stopOpacity=".55" />
        <stop offset="1" stopColor="#FFF6DE" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="pc-glow">
        <stop offset="0" stopColor="#FFE7B0" stopOpacity=".95" />
        <stop offset=".35" stopColor="#F4B860" stopOpacity=".55" />
        <stop offset="1" stopColor="#F4B860" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="pc-red">
        <stop offset="0" stopColor="#FFD0B8" stopOpacity=".95" />
        <stop offset=".4" stopColor="#E0503C" stopOpacity=".55" />
        <stop offset="1" stopColor="#C8323C" stopOpacity="0" />
      </radialGradient>
    </defs>
  );
}

/** Paper grain and a vignette over the whole frame. */
export function PaperFinish({ vignette = 0.75 }: { vignette?: number }) {
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <svg width="100%" height="100%" style={{ position: "absolute", inset: 0 }}>
        <filter id="pc-grain">
          <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="7" />
          <feColorMatrix values="0 0 0 0 1  0 0 0 0 .95  0 0 0 0 .85  0 0 0 .5 0" />
        </filter>
        <rect width="100%" height="100%" filter="url(#pc-grain)" opacity=".16" />
      </svg>
      <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 45%, transparent 45%, rgb(2 6 14 / ${vignette}) 100%)` }} />
    </AbsoluteFill>
  );
}

export function Stars({ t, n = 90, w = 4400, h = 480 }: { t: number; n?: number; w?: number; h?: number }) {
  return (
    <g>
      {Array.from({ length: n }, (_, i) => (
        <circle key={i} cx={-400 + rnd(i) * w} cy={rnd(i + 99) * h} r={0.8 + rnd(i + 7) * 1.8} fill="#F5EDE0" opacity={0.35 + 0.55 * (0.5 + 0.5 * Math.sin(t * (1 + rnd(i + 3) * 2) + i))} />
      ))}
    </g>
  );
}

/** Layered cut-paper sea: back bands pale and slow, front bands dark and quick. */
export function Sea({ t, top = 560, x0 = -600, x1 = 4800 }: { t: number; top?: number; x0?: number; x1?: number }) {
  const bands = [
    { y: top, amp: 5, wl: 520, sp: 0.35, fill: "#2a5d84" },
    { y: top + 60, amp: 8, wl: 640, sp: -0.45, fill: "#214f74" },
    { y: top + 140, amp: 11, wl: 760, sp: 0.6, fill: "#1a4264" },
    { y: top + 240, amp: 14, wl: 900, sp: -0.7, fill: "#133555" },
    { y: top + 360, amp: 18, wl: 1050, sp: 0.85, fill: "#0d2842" },
  ];
  return (
    <g>
      {bands.map((b, i) => (
        <g key={i}>
          <path d={wavePath(b.y, b.amp, b.wl, t * b.sp + i, x0, x1)} fill={b.fill} filter="url(#pc-soft)" />
          <path d={wavePath(b.y + 2, b.amp, b.wl, t * b.sp + i, x0, x1).replace(/ L\S+ 1400 Z$/, "").replace(/^M\S+ 1400 /, "M")} fill="none" stroke="#F5EDE0" strokeOpacity={0.1 + i * 0.03} strokeWidth="2" />
        </g>
      ))}
    </g>
  );
}

export function Moon({ x, y, r = 46 }: { x: number; y: number; r?: number }) {
  return (
    <g>
      <circle cx={x} cy={y} r={r * 4} fill="url(#pc-moon)" />
      <circle cx={x} cy={y} r={r} fill="#F4EBD6" filter="url(#pc-soft)" />
      <circle cx={x + r * 0.35} cy={y - r * 0.1} r={r * 0.86} fill="#d9ccb0" opacity=".35" />
    </g>
  );
}

function Palm({ x, y, h, lean, t, i }: { x: number; y: number; h: number; lean: number; t: number; i: number }) {
  const sway = Math.sin(t * 0.9 + i) * 3;
  const tx = x + lean + sway;
  const ty = y - h;
  return (
    <g>
      <path d={`M${x} ${y} Q${x + lean * 0.2} ${y - h * 0.6} ${tx} ${ty}`} stroke="#2b2018" strokeWidth={h * 0.06} fill="none" strokeLinecap="round" />
      {[-150, -110, -60, -20, 20, 60].map((a, k) => {
        const r = (a + sway * 3) * (Math.PI / 180);
        const L = h * (0.42 + (k % 2) * 0.08);
        const ex = tx + Math.cos(r) * L;
        const ey = ty + Math.sin(r) * L * 0.6 + L * 0.25;
        return <path key={k} d={`M${tx} ${ty} Q${(tx + ex) / 2} ${ty - L * 0.28} ${ex} ${ey} Q${(tx + ex) / 2} ${ty - L * 0.08} ${tx} ${ty}`} fill={k % 2 ? "#24503a" : "#2f6447"} />;
      })}
    </g>
  );
}

/** A papercut island: a mound, a beach, a few palms and maybe a fire. */
export function Island({ x, y, w, h, palms = 2, fire = false, t, seed = 0, tone = 0 }: { x: number; y: number; w: number; h: number; palms?: number; fire?: boolean; t: number; seed?: number; tone?: number }) {
  const greens = ["#1f4a35", "#1a3f2e", "#163526"];
  return (
    <g filter="url(#pc-shadow)">
      <path d={`M${x - w * 0.62} ${y + 4} Q${x} ${y - h * 0.32} ${x + w * 0.62} ${y + 4} Z`} fill="#d8c39a" />
      <path d={`M${x - w / 2} ${y} C${x - w * 0.32} ${y - h} ${x + w * 0.28} ${y - h * 1.05} ${x + w / 2} ${y} Z`} fill={greens[tone % 3]} />
      <path d={`M${x - w * 0.3} ${y - h * 0.55} C${x - w * 0.1} ${y - h * 0.85} ${x + w * 0.12} ${y - h * 0.86} ${x + w * 0.28} ${y - h * 0.6}`} stroke="#3c7a55" strokeOpacity=".5" strokeWidth="3" fill="none" />
      {Array.from({ length: palms }, (_, i) => (
        <Palm key={i} x={x - w * 0.25 + (i * w * 0.5) / Math.max(1, palms - 1) + (rnd(seed + i) - 0.5) * 20} y={y - h * 0.5} h={h * (0.9 + rnd(seed + i + 5) * 0.5)} lean={(rnd(seed + i + 9) - 0.5) * 50} t={t} i={i + seed} />
      ))}
      {fire && (
        <g>
          <circle cx={x + w * 0.18} cy={y - h * 0.35} r={60 + Math.sin(t * 7) * 6} fill="url(#pc-glow)" opacity=".7" />
          <path d={`M${x + w * 0.18 - 9} ${y - h * 0.3} Q${x + w * 0.18} ${y - h * 0.3 - 26 - Math.sin(t * 9) * 5} ${x + w * 0.18 + 9} ${y - h * 0.3} Z`} fill="#F4B860" />
        </g>
      )}
    </g>
  );
}

/** A Massim sailing canoe: hull, outrigger, carved splashboards, a pandanus sail and paddlers. */
export function Canoe({ x, y, s = 1, t, necklace = 0, flip = false }: { x: number; y: number; s?: number; t: number; necklace?: number; flip?: boolean }) {
  const bob = Math.sin(t * 2.1 + x * 0.01) * 4;
  const roll = Math.sin(t * 1.7 + x * 0.01) * 1.6;
  return (
    <g transform={`translate(${x} ${y + bob}) rotate(${roll}) scale(${flip ? -s : s} ${s})`}>
      {/* outrigger float and struts */}
      <ellipse cx="0" cy="-8" rx="150" ry="9" fill="#3d2a1c" />
      {[-80, -20, 40, 100].map((sx) => (
        <path key={sx} d={`M${sx} -10 L${sx + 6} -44`} stroke="#4a3322" strokeWidth="5" />
      ))}
      {/* hull */}
      <path d="M-185 -40 Q-196 -66 -168 -70 L160 -70 Q200 -74 192 -42 Q110 -18 -185 -40 Z" fill="#6b4529" filter="url(#pc-soft)" />
      <path d="M-170 -64 L170 -64" stroke="#8b5e3a" strokeWidth="4" />
      {/* carved splashboards: cream, red and black, like the lagim boards of the Massim canoes */}
      {[-150, 140].map((bx, k) => (
        <g key={bx} transform={`translate(${bx} -70)`}>
          <path d="M-16 0 Q-22 -40 0 -46 Q22 -40 16 0 Z" fill="#efe2c4" />
          <circle cx="0" cy="-24" r="8" fill={C.red} />
          <path d="M-9 -10 Q0 -2 9 -10" stroke="#1b1410" strokeWidth="3" fill="none" />
          <circle cx="0" cy="-24" r="3" fill="#1b1410" opacity={k ? 0.9 : 0.8} />
        </g>
      ))}
      {/* mast and sail */}
      <path d="M-20 -70 L-28 -300" stroke="#3a281b" strokeWidth="6" />
      <path d="M-26 -292 Q110 -270 128 -120 Q60 -86 -22 -84 Z" fill="#d9c39a" filter="url(#pc-soft)" />
      {[0.25, 0.5, 0.75].map((k) => (
        <path key={k} d={`M${-26 + 4 * k} ${-292 + 208 * k} Q${40 + 40 * k} ${-260 + 160 * k} ${110 + 18 * k} ${-140 + 30 * k}`} stroke="#a88d60" strokeWidth="2" fill="none" opacity=".7" />
      ))}
      {/* paddlers */}
      {[-110, -60, 60].map((px, k) => {
        const a = Math.sin(t * 3.2 + k * 1.3) * 22;
        return (
          <g key={px} transform={`translate(${px} -74)`}>
            <circle cx="0" cy="-34" r="9" fill="#1b1410" />
            <path d="M-9 -24 Q0 -30 9 -24 L7 0 L-7 0 Z" fill="#1b1410" />
            <g transform={`rotate(${a + 25} 0 -18)`}>
              <path d="M0 -18 L28 46" stroke="#2b2018" strokeWidth="3.5" />
              <ellipse cx="30" cy="52" rx="5" ry="11" fill="#2b2018" transform="rotate(-24 30 52)" />
            </g>
          </g>
        );
      })}
      {/* the soulava: a red shell necklace, carried to be given away */}
      {necklace > 0 && <Necklace x={10} y={-120} r={22} glow={necklace} t={t} />}
    </g>
  );
}

export function Necklace({ x, y, r, glow, t }: { x: number; y: number; r: number; glow: number; t: number }) {
  return (
    <g>
      <circle cx={x} cy={y} r={r * (3.5 + glow * 3 + Math.sin(t * 3) * 0.3)} fill="url(#pc-red)" opacity={Math.min(1, glow)} />
      {Array.from({ length: 16 }, (_, i) => {
        const a = (i / 16) * Math.PI * 2 + t * 0.15;
        return <ellipse key={i} cx={x + Math.cos(a) * r} cy={y + Math.sin(a) * r * 1.15} rx={r * 0.2} ry={r * 0.14} fill={i % 2 ? "#c8323c" : "#e0503c"} stroke="#5a1418" strokeWidth="1" transform={`rotate(${(a * 180) / Math.PI} ${x + Math.cos(a) * r} ${y + Math.sin(a) * r * 1.15})`} />;
      })}
      <path d={`M${x} ${y + r * 1.15} L${x} ${y + r * 1.75}`} stroke="#5a1418" strokeWidth="2" />
      <ellipse cx={x} cy={y + r * 2.05} rx={r * 0.32} ry={r * 0.45} fill="#F5EDE0" stroke="#8a7a60" strokeWidth="1.5" />
    </g>
  );
}

function Steamer({ x, y, t }: { x: number; y: number; t: number }) {
  return (
    <g opacity=".75">
      {Array.from({ length: 7 }, (_, i) => (
        <circle key={i} cx={x + 30 + i * 26 + Math.sin(t + i) * 4} cy={y - 52 - i * 9} r={8 + i * 3} fill="#5d6b7a" opacity={0.45 - i * 0.05} />
      ))}
      <path d={`M${x - 70} ${y - 14} L${x + 70} ${y - 14} L${x + 56} ${y} L${x - 60} ${y} Z`} fill="#0b1522" />
      <rect x={x - 30} y={y - 30} width="50" height="16" fill="#0b1522" />
      <rect x={x + 18} y={y - 52} width="12" height="24" fill="#0b1522" />
    </g>
  );
}

function Tent({ x, y, t, writer }: { x: number; y: number; t: number; writer: number }) {
  return (
    <g filter="url(#pc-shadow)">
      <circle cx={x + 70} cy={y - 40} r={90 + Math.sin(t * 6) * 5} fill="url(#pc-glow)" opacity=".75" />
      <path d={`M${x - 70} ${y} L${x} ${y - 96} L${x + 70} ${y} Z`} fill="#ecdfc4" />
      <path d={`M${x} ${y - 96} L${x + 22} ${y} L${x - 14} ${y} Z`} fill="#3a2c20" />
      <path d={`M${x} ${y - 96} L${x} ${y - 116}`} stroke="#3a2c20" strokeWidth="4" />
      {/* the lantern */}
      <rect x={x + 62} y={y - 30} width="16" height="22" rx="3" fill="#F4B860" />
      {/* a man at a camp table, writing */}
      <g transform={`translate(${x + 120} ${y})`}>
        <rect x="-28" y="-34" width="56" height="6" fill="#3a2c20" />
        <path d="M-22 -28 L-24 0 M22 -28 L24 0" stroke="#3a2c20" strokeWidth="4" />
        <rect x="-14" y="-40" width="24" height="6" fill="#F5EDE0" transform={`rotate(-6 0 -37)`} />
        <circle cx="30" cy="-70" r="11" fill="#1b1410" />
        <ellipse cx="30" cy="-79" rx="17" ry="6" fill="#efe2c4" />
        <path d="M18 -58 Q30 -64 42 -58 L44 -24 L18 -24 Z" fill="#efe2c4" />
        <path d={`M20 -50 L${4 + Math.sin(t * 8) * 3 * writer} -40`} stroke="#efe2c4" strokeWidth="6" strokeLinecap="round" />
        <path d="M18 -24 L16 0 M42 -24 L46 0" stroke="#1b1410" strokeWidth="5" />
      </g>
    </g>
  );
}

type Cam = { x: number; y: number; z: number };

function camAt(t: number, keys: [number, Cam][]): Cam {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, c1] = keys[i];
    const [t0, c0] = keys[i - 1];
    if (t <= t1) {
      const k = smooth((t - t0) / (t1 - t0));
      return { x: c0.x + (c1.x - c0.x) * k, y: c0.y + (c1.y - c0.y) * k, z: c0.z + (c1.z - c0.z) * k };
    }
  }
  return keys[keys.length - 1][1];
}

/** Draws a world wider than the frame through a moving camera, with parallax by depth. */
function World({ cam, children }: { cam: Cam; children: (layer: (depth: number, node: ReactNode) => ReactNode) => ReactNode }) {
  const { width, height } = useVideoConfig();
  const w = width / cam.z;
  const h = height / cam.z;
  const layer = (depth: number, node: ReactNode) => <g transform={`translate(${((cam.x - 960) * (1 - depth)).toFixed(1)} ${((cam.y - 540) * (1 - depth) * 0.5).toFixed(1)})`}>{node}</g>;
  return (
    <svg viewBox={`${cam.x - w / 2} ${cam.y - h / 2} ${w} ${h}`} preserveAspectRatio="xMidYMid slice" style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}>
      <PaperDefs />
      {children(layer)}
    </svg>
  );
}

// The canoes enter from the left as the narration turns to them.
const leadX = (t: number) => 1300 + (t - 9.6) * 240;

/**
 * 1915: the moon over the Trobriand Islands, a man stranded by war writing in his tent,
 * and sailing canoes crossing open sea to give away a red shell necklace.
 */
export function Opening1915({ len }: { len: number }) {
  const f = useCurrentFrame();
  const t = f / FPS;
  const lead = leadX(t);
  const necklace = ramp(t, 13.6, 15.2) + ramp(t, 16.2, 18.4) * 1.4;
  const cam = camAt(t, [
    [0, { x: 900, y: 520, z: 1.0 }],
    [5.2, { x: 1250, y: 560, z: 1.12 }],
    [9.6, { x: 2150, y: 540, z: 1.06 }],
    [14.6, { x: leadX(14.6) + 60, y: 600, z: 1.3 }],
    [len, { x: leadX(len) + 18, y: 680, z: 2.7 }],
  ]);
  const yearIn = ramp(t, 0.3, 1.3) * (1 - ramp(t, 4.2, 5.2));
  const end = ramp(t, len - 0.9, len);
  return (
    <AbsoluteFill style={{ background: "#050d18" }}>
      <World cam={cam}>
        {(layer) => (
          <>
            {layer(0, <rect x="-1000" y="-600" width="6800" height="2400" fill="url(#pc-sky)" />)}
            {layer(0.05, <Stars t={t} />)}
            {layer(0.08, <Moon x={1500} y={150} r={48} />)}
            {/* far islands and the steamer leaving with the war */}
            {layer(
              0.25,
              <>
                <path d={wavePath(560, 3, 700, 0)} fill="#2f6690" />
                <Steamer x={1700 - ramp(t, 4.4, 10) * 520} y={566} t={t} />
                {[600, 1900, 2500, 3200].map((x, i) => (
                  <path key={x} d={`M${x - 150} 566 C${x - 90} ${530 - i * 4} ${x + 70} ${528} ${x + 160} 566 Z`} fill="#16324a" />
                ))}
              </>,
            )}
            {layer(0.5, <Sea t={t} top={590} />)}
            {layer(
              0.6,
              <>
                <Island x={1800} y={650} w={300} h={70} palms={3} t={t} seed={3} tone={1} fire />
                <Island x={2350} y={630} w={220} h={56} palms={2} t={t} seed={8} tone={2} />
                <Island x={2900} y={660} w={340} h={78} palms={4} t={t} seed={13} tone={1} fire />
                <Island x={3500} y={640} w={240} h={60} palms={2} t={t} seed={21} tone={2} />
              </>,
            )}
            {layer(
              0.85,
              <>
                <Island x={1180} y={760} w={560} h={110} palms={3} t={t} seed={30} />
                <Tent x={1120} y={712} t={t} writer={ramp(t, 1.5, 2.5)} />
              </>,
            )}
            {layer(
              1,
              <>
                <Canoe x={lead - 760} y={820} s={0.7} t={t} />
                <Canoe x={lead - 400} y={800} s={0.8} t={t} />
                <path d={wavePath(860, 12, 520, t * 1.1 + 2)} fill="#0f2e4c" filter="url(#pc-soft)" />
                <Canoe x={lead} y={880} s={1} t={t} necklace={necklace} />
                <path d={wavePath(920, 16, 680, -t * 1.3)} fill="#0b2238" filter="url(#pc-soft)" />
              </>,
            )}
          </>
        )}
      </World>
      <AbsoluteFill style={{ alignItems: "center", paddingTop: 110, pointerEvents: "none" }}>
        <div style={{ fontFamily: "Fraunces", fontWeight: 600, fontSize: 150, color: C.cream, letterSpacing: 6, opacity: yearIn, transform: `translateY(${(1 - yearIn) * 20}px)`, textShadow: "0 8px 40px rgb(0 0 0 / .6)" }}>1915</div>
      </AbsoluteFill>
      <PaperFinish />
      <AbsoluteFill style={{ background: "#050d18", opacity: end * 0.85 }} />
    </AbsoluteFill>
  );
}

/** A lantern gift boat with a ribboned present aboard. */
export function GiftBoat({ x, y, s = 1, t, ribbon = C.red }: { x: number; y: number; s?: number; t: number; ribbon?: string }) {
  return (
    <g transform={`translate(${x} ${y + Math.sin(t * 2.4) * 3}) rotate(${Math.sin(t * 1.9) * 3}) scale(${s})`}>
      <circle cx="0" cy="-30" r="70" fill="url(#pc-glow)" opacity=".8" />
      <path d="M-46 -8 Q-50 -20 -40 -20 L40 -20 Q52 -22 48 -8 Q20 4 -46 -8 Z" fill="#6b4529" filter="url(#pc-soft)" />
      <rect x="-20" y="-50" width="40" height="30" fill="#2C5A4C" />
      <rect x="-24" y="-58" width="48" height="10" fill="#2C5A4C" />
      <rect x="-4" y="-58" width="8" height="38" fill={ribbon} />
      <rect x="-20" y="-38" width="40" height="6" fill={ribbon} />
      <path d="M0 -58 C-14 -76 -26 -62 0 -58 Z M0 -58 C14 -76 26 -62 0 -58 Z" fill={ribbon} />
      <path d="M30 -20 L30 -64" stroke="#3a281b" strokeWidth="3" />
      <rect x="25" y="-74" width="10" height="12" rx="2" fill="#FFE7B0" />
    </g>
  );
}

/**
 * The title: the necklace's glow opens into a ring of islands, and a gift boat sails it.
 * Fills the frame in either orientation.
 */
export function RingTitle({ len, titleAt, sub, vertical = false, url }: { len: number; titleAt: number; sub?: string; vertical?: boolean; url?: string }) {
  const f = useCurrentFrame();
  const t = f / FPS;
  const { width, height } = useVideoConfig();
  const cx = width / 2;
  const cy = vertical ? height * 0.47 : height * 0.5;
  const rx = vertical ? 400 : 760;
  const ry = vertical ? 640 : 330;
  const open = ramp(t, 0, 1.8);
  const ringR = (k: number) => 0.15 + 0.85 * k;
  const n = 10;
  const sail = (t * 0.32 + 0.6) % 1;
  const ba = sail * Math.PI * 2 - Math.PI / 2;
  const gold = ((0.55 - t * 0.22) % 1 + 1) % 1;
  const ga = gold * Math.PI * 2 - Math.PI / 2;
  const push = 1 + ramp(t, 0, len) * 0.06;
  const dim = ramp(t, titleAt - 0.4, titleAt + 0.4);
  return (
    <AbsoluteFill style={{ background: "#050d18" }}>
      <svg viewBox={`0 0 ${width} ${height}`} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}>
        <PaperDefs />
        <g transform={`translate(${cx} ${cy}) scale(${push}) translate(${-cx} ${-cy})`}>
          <rect x="-200" y="-200" width={width + 400} height={height + 400} fill="url(#pc-sky)" />
          <Stars t={t} n={vertical ? 70 : 90} w={width + 400} h={height * (vertical ? 0.4 : 0.45)} />
          <Moon x={vertical ? width * 0.78 : width * 0.84} y={vertical ? 230 : 140} r={vertical ? 44 : 40} />
          <Sea t={t} top={vertical ? height * 0.3 : height * 0.36} x0={-300} x1={width + 300} />
          {/* the glow the necklace left behind */}
          <circle cx={cx} cy={cy} r={(vertical ? 380 : 420) * (1 - open * 0.6)} fill="url(#pc-red)" opacity={1 - open * 0.75} />
          <ellipse cx={cx} cy={cy} rx={rx * ringR(open)} ry={ry * ringR(open)} fill="none" stroke={C.red} strokeOpacity=".75" strokeWidth="4" strokeDasharray="18 14" strokeDashoffset={-t * 30} />
          <ellipse cx={cx} cy={cy} rx={rx * ringR(open) * 0.9} ry={ry * ringR(open) * 0.88} fill="none" stroke={C.gold} strokeOpacity=".6" strokeWidth="3" strokeDasharray="6 12" strokeDashoffset={t * 24} />
          {Array.from({ length: n }, (_, i) => {
            const a = (i / n) * Math.PI * 2 - Math.PI / 2;
            const k = ringR(ramp(t, 0.2 + i * 0.08, 1.4 + i * 0.08));
            const x = cx + Math.cos(a) * rx * k;
            const y = cy + Math.sin(a) * ry * k;
            return <Island key={i} x={x} y={y + 18} w={vertical ? 120 : 130} h={vertical ? 36 : 34} palms={1 + (i % 2)} t={t} seed={i * 5} tone={i % 3} fire={i % 3 === 0} />;
          })}
          <GiftBoat x={cx + Math.cos(ba) * rx * ringR(open)} y={cy + Math.sin(ba) * ry * ringR(open)} s={(vertical ? 1.15 : 1.05) * open} t={t} />
          <GiftBoat x={cx + Math.cos(ga) * rx * ringR(open) * 0.9} y={cy + Math.sin(ga) * ry * ringR(open) * 0.88} s={(vertical ? 0.95 : 0.9) * open} t={t + 1} ribbon={C.gold} />
        </g>
      </svg>
      <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% ${vertical ? 47 : 50}%, rgb(5 13 24 / .78) 0%, rgb(5 13 24 / .5) 30%, transparent 55%)`, opacity: dim }} />
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", paddingBottom: vertical ? 120 : 0, paddingInline: 60 }}>
        <Sequence from={Math.round(titleAt * FPS)} layout="none">
          <Title big="Once Around" sub={sub} url={url} align="center" vertical={vertical} />
        </Sequence>
      </AbsoluteFill>
      <PaperFinish vignette={0.7} />
    </AbsoluteFill>
  );
}
