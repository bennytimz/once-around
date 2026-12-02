import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { DrawSVGPlugin } from "gsap/DrawSVGPlugin";
import type { GiftView, IslandView, RingSnapshot } from "../../shared/types.ts";
import { ArtDefs, BoatArt, GiftGlyph, IslandArt, RIBBON } from "./art.tsx";
import { reducedMotion } from "../lib/sound.ts";
import s from "./RingScene.module.css";

gsap.registerPlugin(DrawSVGPlugin);

export interface KulaBurst {
  key: string;
  islandId: string;
}

interface Props {
  snap: RingSnapshot;
  serverNow: () => number;
  kulas?: KulaBurst[];
  onKulaDone?: (key: string) => void;
  /** Phones: tighter labels. */
  compact?: boolean;
  label?: string;
}

type Pt = { x: number; y: number };

const W = 1000;

export function RingScene({ snap, serverNow, kulas = [], onKulaDone, compact, label }: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const [aspect, setAspect] = useState(1.6);
  useLayoutEffect(() => {
    const el = wrap.current!;
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) setAspect(r.width / r.height);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const H = Math.round(Math.min(1500, Math.max(560, W / aspect)));
  const islands = snap.islands;
  const n = islands.length;
  const center: Pt = useMemo(() => ({ x: W / 2, y: H / 2 + 10 }), [H]);
  const rx = W * 0.37;
  const ry = Math.min(H * 0.34, rx * 1.1);
  const scale = (n <= 6 ? 1 : Math.max(0.4, Math.min(1, 7 / n))) * (compact ? 0.88 : 1);

  const pos = useMemo(() => {
    const m = new Map<string, Pt>();
    islands.forEach((isl, i) => {
      const a = -Math.PI / 2 + (i / Math.max(1, n)) * Math.PI * 2;
      m.set(isl.id, { x: center.x + Math.cos(a) * rx, y: center.y + Math.sin(a) * ry });
    });
    return m;
  }, [islands, n, center.x, center.y, rx, ry]);

  // Live refs for the animation loop.
  const snapRef = useRef(snap);
  snapRef.current = snap;
  const posRef = useRef(pos);
  posRef.current = pos;
  const boatRefs = useRef(new Map<string, SVGGElement>());
  const trailRefs = useRef(new Map<string, SVGPathElement>());
  const frostRefs = useRef(new Map<string, SVGCircleElement>());

  useEffect(() => {
    const calm = reducedMotion();
    const tick = () => {
      const now = serverNow();
      const t = performance.now() / 1000;
      const sn = snapRef.current;
      const P = posRef.current;
      for (const g of sn.gifts) {
        const el = boatRefs.current.get(g.id);
        if (!el) continue;
        const p = boatPose(g, P, now, center, calm ? 0 : t);
        if (!p) {
          el.style.opacity = "0";
          continue;
        }
        el.style.opacity = "1";
        el.setAttribute("transform", `translate(${p.x.toFixed(1)},${p.y.toFixed(1)}) rotate(${p.rot.toFixed(1)}) scale(${scale})`);
        const trail = trailRefs.current.get(g.id);
        if (trail) {
          const len = Number(trail.dataset.len || 0);
          trail.style.strokeDashoffset = String(len * (1 - p.progress));
          trail.style.opacity = String(p.sailing ? 0.9 : Math.max(0, 0.9 - (now - g.landedAt) / 2500));
        }
        const frost = frostRefs.current.get(g.id);
        if (frost) {
          const docked = g.holderId && now >= g.landedAt && g.status === "sailing";
          const hold = g.deadlineAt - g.landedAt;
          const left = docked ? Math.max(0, Math.min(1, (g.deadlineAt - now) / hold)) : 0;
          const c = 2 * Math.PI * 30;
          frost.style.opacity = docked ? "1" : "0";
          frost.style.strokeDasharray = `${(c * left).toFixed(1)} ${c.toFixed(1)}`;
          frost.style.stroke = left < 0.25 ? "#DCE8F0" : left < 0.5 ? "#BFD6E4" : "#F4B860";
        }
      }
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, [serverNow, center, scale]);

  const sailing = snap.gifts.filter((g) => g.status === "sailing");
  const homeByIsland = new Map<string, GiftView[]>();
  if (snap.ring.kind === "family") {
    for (const g of snap.gifts) if (g.status !== "sailing" && g.toId) homeByIsland.set(g.toId, [...(homeByIsland.get(g.toId) ?? []), g]);
  }
  const showLabel = (i: IslandView) => n <= 20 || i.online || i.id === snap.you;
  const ellipse = (dr: number) => {
    const a = rx + dr;
    const b = ry + dr * 0.8;
    return `M${center.x} ${center.y - b} A${a} ${b} 0 1 1 ${center.x - 0.01} ${center.y - b} Z`;
  };

  return (
    <div ref={wrap} className={s.wrap}>
      <svg viewBox={`0 0 ${W} ${H}`} className={s.svg} role="img" aria-label={label ?? describe(snap)}>
        <ArtDefs />
        {/* The currents: red flows clockwise, gold counterclockwise. */}
        <path d={ellipse(46 * scale)} className={`${s.current} ${s.red}`} />
        <path d={ellipse(-40 * scale)} className={`${s.current} ${s.gold}`} />

        {/* Trails of boats under way. */}
        {sailing.map((g) => {
          const a = pos.get(g.prevHolderId ?? g.route[0]);
          const b = g.holderId ? pos.get(g.holderId) : null;
          if (!a || !b) return null;
          const c = ctrlPoint(a, b, center, g.ribbon);
          return (
            <path
              key={`${g.id}:${g.stops}`}
              d={`M${a.x} ${a.y} Q${c.x} ${c.y} ${b.x} ${b.y}`}
              ref={(el) => {
                if (el) {
                  const len = el.getTotalLength();
                  el.dataset.len = String(len);
                  el.style.strokeDasharray = `${len} ${len}`;
                  trailRefs.current.set(g.id, el);
                } else trailRefs.current.delete(g.id);
              }}
              className={s.trail}
              stroke={RIBBON[g.ribbon]}
            />
          );
        })}

        {islands.map((isl) => {
          const p = pos.get(isl.id)!;
          const home = homeByIsland.get(isl.id) ?? [];
          return (
            <g key={isl.id} transform={`translate(${p.x},${p.y})`}>
              <IslandArt id={isl.id} lit={isl.online} elf={isl.isElf} spirit={isl.spirit} scale={scale} you={isl.id === snap.you} host={isl.id === snap.ring.hostIslandId} />
              {home.length > 0 && (
                <g transform={`translate(${-44 * scale},${-30 * scale})`} className={s.home}>
                  <circle r={26 * scale} fill="url(#homeGlow)" />
                  {home.slice(0, 3).map((g, i) => (
                    <g key={g.id} transform={`translate(${i * 12 * scale},${-i * 8 * scale})`}>
                      <GiftGlyph ribbon={g.ribbon} size={0.62 * scale} />
                    </g>
                  ))}
                </g>
              )}
              {showLabel(isl) && <IslandLabel island={isl} scale={scale} you={isl.id === snap.you} compact={compact} />}
            </g>
          );
        })}

        {snap.gifts.map((g) =>
          g.status === "sailing" ? (
            <g
              key={g.id}
              ref={(el) => {
                if (el) boatRefs.current.set(g.id, el);
                else boatRefs.current.delete(g.id);
              }}
              style={{ opacity: 0 }}
              className={s.boat}
            >
              <circle
                r="30"
                cy="-10"
                className={s.frost}
                ref={(el) => {
                  if (el) frostRefs.current.set(g.id, el);
                  else frostRefs.current.delete(g.id);
                }}
              />
              <BoatArt ribbon={g.ribbon} facing={g.ribbon === "red" ? 1 : -1} />
            </g>
          ) : null,
        )}

        {kulas.map((k) => {
          const p = pos.get(k.islandId);
          return p ? <KulaBurstFx key={k.key} at={p} scale={scale} onDone={() => onKulaDone?.(k.key)} /> : null;
        })}
      </svg>
    </div>
  );
}

/** Split a long name over two lines at the space nearest its middle, so full names always show. */
export function labelLines(name: string): string[] {
  if (name.length <= 14 || !name.includes(" ")) return [name];
  let best = -1;
  for (let i = 0; i < name.length; i++) if (name[i] === " " && (best < 0 || Math.abs(i - name.length / 2) < Math.abs(best - name.length / 2))) best = i;
  return [name.slice(0, best), name.slice(best + 1)];
}

function IslandLabel({ island, scale, you, compact }: { island: IslandView; scale: number; you: boolean; compact?: boolean }) {
  const lines = you ? ["You"] : labelLines(island.name);
  const longest = Math.max(...lines.map((l) => l.length));
  const base = Math.max(12, (compact ? 17 : 15) * Math.max(scale, 0.75));
  // A very long single word shrinks rather than being cut.
  const fs = longest > 18 ? (base * 18) / longest : base;
  const lh = fs * 1.12;
  const w = Math.max(56, longest * fs * 0.56 + 18);
  const h = lh * lines.length + 10;
  const code = island.spirit ? "SPIRIT" : island.isElf ? "ELF" : island.countryCode || "";
  return (
    <g transform={`translate(0,${30 * scale + 8})`} className={s.label}>
      <title>{island.name}</title>
      <rect x={-w / 2} y={0} width={w} height={h} rx="2" className={you ? s.labelYou : s.labelPaper} />
      <text textAnchor="middle" fontSize={fs} className={s.labelText}>
        {lines.map((l, i) => (
          <tspan key={i} x="0" y={5 + fs * 0.92 + i * lh}>
            {l}
          </tspan>
        ))}
      </text>
      {code && (
        <text x={w / 2 + 5} y={fs * 0.95} textAnchor="start" fontSize={Math.max(base * 0.66, 9)} className={island.spirit ? s.spiritStamp : island.isElf ? s.elfStamp : s.stamp}>
          {code}
        </text>
      )}
    </g>
  );
}

function ctrlPoint(a: Pt, b: Pt, c: Pt, ribbon: "red" | "gold"): Pt {
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  let ox = mid.x - c.x;
  let oy = mid.y - c.y;
  const l = Math.hypot(ox, oy) || 1;
  ox /= l;
  oy /= l;
  const dist = Math.hypot(b.x - a.x, b.y - a.y);
  const k = ribbon === "red" ? 0.32 : -0.26;
  return { x: mid.x + ox * dist * k, y: mid.y + oy * dist * k };
}

const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

function boatPose(g: GiftView, P: Map<string, Pt>, now: number, center: Pt, t: number) {
  const bob = Math.sin(t * 1.6 + g.id.charCodeAt(0)) * 3;
  const tilt = Math.sin(t * 1.2 + g.id.charCodeAt(1)) * 3;
  const side = g.ribbon === "red" ? 1 : -1;
  if (g.holderId) {
    const to = P.get(g.holderId);
    const from = P.get(g.prevHolderId ?? g.route[0]);
    if (!to) return null;
    if (now < g.landedAt && from) {
      const raw = Math.max(0, Math.min(1, (now - g.sailedAt) / Math.max(1, g.landedAt - g.sailedAt)));
      const p = ease(raw);
      const c = ctrlPoint(from, to, center, g.ribbon);
      const x = (1 - p) ** 2 * from.x + 2 * (1 - p) * p * c.x + p * p * to.x;
      const y = (1 - p) ** 2 * from.y + 2 * (1 - p) * p * c.y + p * p * to.y;
      const dx = 2 * (1 - p) * (c.x - from.x) + 2 * p * (to.x - c.x);
      const lean = Math.max(-12, Math.min(12, dx * 0.02));
      return { x, y: y + 28 + bob, rot: lean + tilt, progress: raw, sailing: true };
    }
    return { x: to.x + side * 54, y: to.y + 26 + bob, rot: tilt, progress: 1, sailing: false };
  }
  // Becalmed: waiting at sea beyond the last island.
  const last = P.get(g.prevHolderId ?? g.route[g.route.length - 1]);
  if (!last) return { x: center.x, y: center.y + bob, rot: tilt, progress: 1, sailing: false };
  return { x: last.x + (center.x - last.x) * 0.3, y: last.y + (center.y - last.y) * 0.3 + bob, rot: tilt * 2, progress: 1, sailing: false };
}

function describe(snap: RingSnapshot) {
  const lit = snap.islands.filter((i) => i.online).length;
  const sailing = snap.gifts.filter((g) => g.status === "sailing").length;
  return `A ring of ${snap.islands.length} islands, ${lit} lit, with ${sailing} ${sailing === 1 ? "gift" : "gifts"} at sea.`;
}

/** The Kula moment: red and gold ribbons braid around the island, then a burst of light. */
function KulaBurstFx({ at, scale, onDone }: { at: Pt; scale: number; onDone: () => void }) {
  const g = useRef<SVGGElement>(null);
  useEffect(() => {
    const root = g.current!;
    const q = gsap.utils.selector(root);
    const tl = gsap.timeline({ onComplete: onDone });
    tl.set(root, { opacity: 1 })
      .fromTo(q(".braid"), { drawSVG: "0% 0%" }, { drawSVG: "0% 100%", duration: 1.1, ease: "power2.inOut", stagger: 0.08 })
      .fromTo(q(".ring"), { scale: 0.2, opacity: 0.9, transformOrigin: "50% 50%" }, { scale: 2.4, opacity: 0, duration: 1.2, ease: "power2.out" }, 0.9)
      .fromTo(
        q(".spark"),
        { x: 0, y: 0, opacity: 1, scale: 1 },
        {
          x: (i: number) => Math.cos((i / 14) * Math.PI * 2) * (90 + (i % 3) * 30),
          y: (i: number) => Math.sin((i / 14) * Math.PI * 2) * (70 + (i % 3) * 24),
          opacity: 0,
          scale: 0.3,
          duration: 1.3,
          ease: "power3.out",
        },
        0.95,
      )
      .to(q(".braid"), { opacity: 0, duration: 0.6 }, 1.6)
      .to(q(".caption"), { opacity: 1, y: -6, duration: 0.4 }, 1.0)
      .to(q(".caption"), { opacity: 0, duration: 0.5 }, 2.9);
    return () => {
      tl.kill();
    };
  }, [onDone]);
  const wave = (phase: number) => {
    let d = "";
    for (let x = -90; x <= 90; x += 6) {
      const y = Math.sin(x / 14 + phase) * 16 - 30;
      d += `${d ? " L" : "M"}${x} ${y.toFixed(1)}`;
    }
    return d;
  };
  return (
    <g ref={g} transform={`translate(${at.x},${at.y}) scale(${Math.max(0.7, scale)})`} style={{ opacity: 0 }} pointerEvents="none">
      <circle className="ring" cy="-30" r="50" fill="none" stroke="#FCE3B0" strokeWidth="4" />
      <path className="braid" d={wave(0)} stroke="#C8323C" strokeWidth="6" fill="none" strokeLinecap="round" />
      <path className="braid" d={wave(Math.PI)} stroke="#D9A441" strokeWidth="6" fill="none" strokeLinecap="round" />
      {Array.from({ length: 14 }, (_, i) => (
        <circle key={i} className="spark" cy="-30" r={i % 2 ? 3 : 4.5} fill={i % 3 ? "#FCE3B0" : i % 2 ? "#C8323C" : "#D9A441"} />
      ))}
      <g className="caption" style={{ opacity: 0 }}>
        <rect x="-74" y="-112" width="148" height="34" rx="3" fill="#F5EDE0" />
        <text x="0" y="-89" textAnchor="middle" fontSize="18" fontFamily="var(--font-display)" fontWeight="600" fill="#2A211C">
          A Kula moment
        </text>
      </g>
    </g>
  );
}
