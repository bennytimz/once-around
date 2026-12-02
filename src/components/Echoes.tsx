import { useEffect, useMemo, useRef, useState } from "react";
import type { Echo } from "../../shared/types.ts";
import { ArtDefs, BoatArt, IslandArt } from "./art.tsx";
import { WishTag } from "./WishTag.tsx";
import { reducedMotion } from "../lib/sound.ts";
import s from "./Echoes.module.css";

// Echoes: when nobody is sailing, the sea replays journeys that really came
// home, faintly and slower than life. Every name and wish here is real and
// saved in Netlify Blobs; nothing is invented, and the whole layer is labelled
// as the past.

const HOLD = 3400; // a tag stays up this long at each stop
const SAIL = 3800; // and the ghost boat takes this long between stops
const HOME = 4200; // "came home" card at the end of each journey
const W = 1000;
const H = 620;
const C = { x: W / 2, y: H / 2 };
const RX = 300;
const RY = 190;

const stepOf = (i: number) => (i === 0 ? 0 : HOLD + (i - 1) * (HOLD + SAIL) + SAIL);
const lengthOf = (e: Echo) => stepOf(e.stops.length - 1) + HOLD + HOME;

function angleOf(i: number, n: number, ribbon: Echo["ribbon"]) {
  const dir = ribbon === "red" ? 1 : -1; // red sails clockwise, gold counterclockwise
  return -Math.PI / 2 + dir * (i / Math.max(1, n)) * Math.PI * 2;
}
const at = (a: number) => ({ x: C.x + Math.cos(a) * RX, y: C.y + Math.sin(a) * RY });

function ago(ms: number) {
  const m = Math.round(ms / 60_000);
  if (m < 2) return "just now";
  if (m < 60) return `${m} minutes ago`;
  const h = Math.round(m / 60);
  if (h < 36) return `${h} hour${h === 1 ? "" : "s"} ago`;
  const d = Math.round(h / 24);
  return `${d} days ago`;
}

interface Beat {
  echo: number;
  stop: number; // index into stops; stops.length = the "came home" card
  sailing: boolean; // between stops: no tag shown
}

export function Echoes({ echoes, now }: { echoes: Echo[]; now: number }) {
  const boat = useRef<SVGGElement>(null);
  const [beat, setBeat] = useState<Beat>({ echo: 0, stop: 0, sailing: false });
  const list = useMemo(() => echoes.slice(0, 8), [echoes]);

  useEffect(() => {
    if (list.length === 0) return;
    const calm = reducedMotion();
    const total = list.reduce((a, e) => a + lengthOf(e), 0);
    const t0 = performance.now();
    let raf = 0;
    let last = "";
    const frame = () => {
      let t = (performance.now() - t0) % total;
      let ei = 0;
      while (t >= lengthOf(list[ei])) t -= lengthOf(list[ei++]);
      const e = list[ei];
      const n = e.stops.length;
      // Which stop are we at (or sailing towards)?
      let si = 0;
      while (si + 1 < n && t >= stepOf(si + 1) - SAIL) si++;
      const home = t >= stepOf(n - 1) + HOLD;
      const sailing = !home && si > 0 && t < stepOf(si);
      const key = `${ei}:${home ? n : si}:${sailing}`;
      if (key !== last) {
        last = key;
        setBeat({ echo: ei, stop: home ? n : si, sailing });
      }
      const g = boat.current;
      if (g) {
        // Between stops the boat glides along the ring; at a stop it rests.
        const arrive = stepOf(si);
        const k = si === 0 || calm ? 1 : Math.min(1, Math.max(0, (t - (arrive - SAIL)) / SAIL));
        const ease = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
        const a0 = angleOf(Math.max(0, si - 1), n, e.ribbon);
        const a1 = angleOf(si, n, e.ribbon);
        const p = at(a0 + (a1 - a0) * (si === 0 ? 1 : ease));
        const bob = calm ? 0 : Math.sin(performance.now() / 900) * 3;
        g.setAttribute("transform", `translate(${p.x.toFixed(1)},${(p.y - 8 + bob).toFixed(1)}) scale(0.8)`);
        g.style.opacity = home ? "0" : "0.9";
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [list]);

  if (list.length === 0) return null;
  const e = list[Math.min(beat.echo, list.length - 1)];
  const n = e.stops.length;
  const home = beat.stop >= n;
  const stop = e.stops[Math.min(beat.stop, n - 1)];
  const wishes = e.stops.filter((x) => x.wish).length;
  const countries = new Set(e.stops.map((x) => x.country).filter(Boolean)).size;

  return (
    <div className={s.root} aria-label="Past journeys: replays of gifts that already came home. Not live." role="region">
      <p className={s.chip}>
        <span className={s.dot} aria-hidden="true" />
        Past journey {list.length > 1 ? `${beat.echo + 1} of ${list.length}` : ""} · not live
      </p>

      <svg viewBox={`0 0 ${W} ${H}`} className={s.svg} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
        <ArtDefs />
        <ellipse cx={C.x} cy={C.y} rx={RX} ry={RY} className={s.wake} />
        {e.stops.map((st, i) => {
          const p = at(angleOf(i, n, e.ribbon));
          const reached = home || i < beat.stop || (i === beat.stop && !beat.sailing);
          return (
            <g key={`${e.id}:${i}`} transform={`translate(${p.x},${p.y})`} className={`${s.ghost} ${reached ? s.reached : ""}`}>
              <IslandArt id={`${e.id}:${i}:${st.name}`} lit={i === beat.stop && !home && !beat.sailing} scale={0.62} />
            </g>
          );
        })}
        <g ref={boat} className={s.boat}>
          <BoatArt ribbon={e.ribbon} facing={e.ribbon === "red" ? 1 : -1} />
        </g>
      </svg>

      <div className={s.center}>
        {home ? (
          <div key={`${e.id}:home`} className={`card-dark ${s.home}`} style={{ animationDuration: `${HOME}ms` }}>
            <p className={s.homeTitle}>Came home to {e.toName}</p>
            <p className="muted">
              {wishes} {wishes === 1 ? "wish" : "wishes"}
              {countries > 1 ? ` from ${countries} countries` : ""} · {ago(now - e.arrivedAt)}
            </p>
          </div>
        ) : beat.sailing ? null : (
          <WishTag
            key={`${e.id}:${beat.stop}`}
            className={s.tag}
            style={{ animationDuration: `${HOLD}ms` }}
            small
            quiet={!stop.wish}
            rot={beat.stop % 2 ? 2 : -2}
            wish={{ text: stop.wish ?? "", islandName: beat.stop === 0 ? `${stop.name} (sender)` : stop.name, country: stop.country, countryCode: stop.countryCode, city: "", spirit: stop.spirit }}
          />
        )}
      </div>

      <p className={s.foot}>
        A gift for <b>{e.toName}</b> from {e.fromName}
        {n === 1 ? " · it waited at sea, then came home" : beat.stop === 0 ? " · setting out" : ` · stop ${Math.min(beat.stop, n - 1)} of ${n - 1}`}
      </p>
    </div>
  );
}
