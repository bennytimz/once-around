import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Journey, JourneyStop } from "../../shared/types.ts";
import { gsap } from "../lib/gsap.ts";
import { haptic, reducedMotion, sfx } from "../lib/sound.ts";
import { IslandArt, RIBBON, ArtDefs, BoatArt } from "./art.tsx";
import { WishTag } from "./WishTag.tsx";
import s from "./Unwrap.module.css";

interface Props {
  journey: Journey;
  /** Big-screen mode for the Family Ring finale. */
  theatre?: boolean;
  autoStart?: boolean;
  onFinished?: () => void;
  actions?: React.ReactNode;
}

type Phase = "closed" | "opening" | "journey" | "note" | "done";

/**
 * The homecoming. The ribbon unties, the paper tears along a jagged edge,
 * tissue lifts out of the box, then a lantern boat retraces the route while
 * each wish tag drops in, and finally the note inside is revealed.
 */
/** Flakes drifting down onto the lid: x, radius, delay, duration. */
const SNOW = Array.from({ length: 14 }, (_, i) => ({ x: -140 + ((i * 97) % 280), r: 1.6 + ((i * 7) % 5) * 0.45, d: -((i * 1.37) % 6), t: 5 + ((i * 3) % 4) }));

export function Unwrap({ journey: j, theatre, autoStart, onFinished, actions }: Props) {
  const [phase, setPhase] = useState<Phase>("closed");
  const stage = useRef<HTMLDivElement>(null);
  const boxSvg = useRef<SVGSVGElement>(null);
  const mapSvg = useRef<SVGSVGElement>(null);
  const routePath = useRef<SVGPathElement>(null);
  const boat = useRef<SVGGElement>(null);
  const tagsRef = useRef<HTMLDivElement>(null);
  const noteRef = useRef<HTMLDivElement>(null);
  const tl = useRef<gsap.core.Timeline | null>(null);
  const calm = useMemo(() => reducedMotion(), []);
  const speed = theatre ? 1.35 : 1;

  const stops: JourneyStop[] = useMemo(() => [j.harbour, ...j.stops], [j]);
  const wishes = stops.filter((st) => st.wish).length;
  const countries = j.countries.length;
  const rib = RIBBON[j.ribbon];
  const paper = j.ribbon === "red" ? "#2C5A4C" : "#7C2731";
  const paperDark = j.ribbon === "red" ? "#234a3e" : "#651e27";

  // Points for the route map.
  const mapW = 1000;
  const mapH = 230;
  const routeY = (x: number) => 125 + Math.sin(x / 95) * 46 + Math.sin(x / 41) * 10;
  const routeD = useMemo(() => {
    let d = "";
    for (let x = 50; x <= 950; x += 10) d += `${d ? " L" : "M"}${x} ${routeY(x).toFixed(1)}`;
    return d;
  }, []);
  // Evenly spaced by arc length along the route, computed without touching the DOM.
  const stopPts = useMemo(() => {
    const samples: { x: number; y: number; len: number }[] = [];
    let len = 0;
    let prev = { x: 50, y: routeY(50) };
    for (let x = 50; x <= 950; x += 2) {
      const pt = { x, y: routeY(x) };
      len += Math.hypot(pt.x - prev.x, pt.y - prev.y);
      samples.push({ ...pt, len });
      prev = pt;
    }
    const n = stops.length;
    return Array.from({ length: n + 1 }, (_, i) => {
      const target = (len * i) / n;
      return samples.find((sm) => sm.len >= target) ?? samples[samples.length - 1];
    });
  }, [stops.length]);

  const finish = useCallback(() => {
    setPhase("done");
    onFinished?.();
  }, [onFinished]);

  const start = useCallback(() => {
    if (phase !== "closed") return;
    setPhase("opening");
    haptic([15, 30, 15]);
  }, [phase]);

  useEffect(() => {
    if (autoStart && phase === "closed") {
      const t = setTimeout(start, 1400);
      return () => clearTimeout(t);
    }
  }, [autoStart, phase, start]);

  // Act I: the box opens.
  useEffect(() => {
    if (phase !== "opening") return;
    if (calm) {
      sfx.chime();
      setPhase("journey");
      return;
    }
    const q = gsap.utils.selector(boxSvg.current);
    const t = gsap.timeline({ defaults: { ease: "power2.out" }, onComplete: () => setPhase("journey") });
    tl.current = t;
    t.add(() => sfx.bell())
      .to(stage.current, { rotateX: 8, rotateY: -14, duration: 0.5, ease: "power1.inOut" })
      .to(q(".box"), { rotate: 3, duration: 0.08, yoyo: true, repeat: 5, ease: "none", transformOrigin: "50% 100%" }, 0)
      // Untie: loops collapse, tails fall away, bands slide off.
      .to(q(".loop-l"), { scale: 0.2, rotate: -70, x: -30, opacity: 0, duration: 0.55, transformOrigin: "100% 100%" }, 0.45)
      .to(q(".loop-r"), { scale: 0.2, rotate: 70, x: 30, opacity: 0, duration: 0.55, transformOrigin: "0% 100%" }, 0.5)
      .to(q(".knot"), { scale: 0, duration: 0.3 }, 0.8)
      .to(q(".tail"), { y: 160, rotate: (i: number) => (i ? 40 : -40), opacity: 0, duration: 0.8, ease: "power2.in" }, 0.75)
      .to(q(".band-v"), { drawSVG: "100% 100%", duration: 0.5, ease: "power2.in" }, 0.85)
      .to(q(".band-h"), { x: 340, opacity: 0, duration: 0.6, ease: "power2.in" }, 0.95)
      .to(q(".gift-tag"), { y: 200, rotate: 60, opacity: 0, duration: 0.8, ease: "power2.in" }, 0.9)
      // Tear the paper along its jagged seam.
      .add(() => {
        sfx.tear();
        haptic(40);
      }, 1.5)
      .to(q(".paper-l"), { x: -170, y: 90, rotate: -28, opacity: 0, duration: 1.0, ease: "power2.in", transformOrigin: "0% 100%" }, 1.5)
      .to(q(".paper-r"), { x: 170, y: 110, rotate: 24, opacity: 0, duration: 1.05, ease: "power2.in", transformOrigin: "100% 100%" }, 1.55)
      .to(q(".paper-lid"), { y: -60, rotate: -10, opacity: 0, duration: 0.7, ease: "power2.in" }, 1.6)
      .to(q(".snow"), { opacity: 0, duration: 0.4 }, 1.5)
      // The lid lifts; tissue rises; light spills out.
      .to(q(".lid"), { y: -150, x: 40, rotate: 16, opacity: 0, duration: 1.0, ease: "power3.out" }, 2.4)
      .fromTo(q(".light"), { scaleY: 0.1, opacity: 0 }, { scaleY: 1, opacity: 1, duration: 1.1, transformOrigin: "50% 100%", ease: "power3.out" }, 2.45)
      .to(q(".ray"), { rotate: "+=4", svgOrigin: "0 -30", duration: 1.6, yoyo: true, repeat: 1, ease: "sine.inOut" }, 2.6)
      .fromTo(
        q(".tissue"),
        { y: 20, opacity: 0 },
        {
          y: (i: number) => -120 - i * 40,
          x: (i: number) => (i - 1) * 90,
          rotate: (i: number) => (i - 1) * 22,
          opacity: 0.95,
          duration: 1.1,
          stagger: 0.12,
          ease: "power2.out",
        },
        2.55,
      )
      .to(q(".tissue"), { y: "-=120", opacity: 0, duration: 0.9, stagger: 0.08, ease: "power1.in" }, 3.55)
      .add(() => sfx.chime(), 2.6)
      .to(stage.current, { rotateX: 0, rotateY: 0, scale: 0.5, y: -20, opacity: 0, duration: 0.9, ease: "power2.inOut" }, 3.7);
    t.timeScale(1 / speed);
    return () => {
      t.kill();
    };
  }, [phase, calm, speed]);

  // Act II: the journey replays; each tag drops in as the boat passes its island.
  useEffect(() => {
    if (phase !== "journey") return;
    const tags = tagsRef.current ? Array.from(tagsRef.current.querySelectorAll<HTMLElement>("[data-tag]")) : [];
    if (calm) {
      gsap.set(tags, { opacity: 1 });
      setPhase("note");
      return;
    }
    const n = stops.length;
    const per = (n > 10 ? 0.75 : 1.0) * speed;
    const t = gsap.timeline({ onComplete: () => setPhase("note") });
    tl.current = t;
    t.from(mapSvg.current, { opacity: 0, y: 30, duration: 0.6 });
    t.from(gsap.utils.selector(mapSvg.current)(".unwrap-stop"), { scale: 0, opacity: 0, transformOrigin: "50% 100%", duration: 0.35, stagger: 0.05, ease: "back.out(2)" }, "<0.2");
    if (routePath.current && boat.current) {
      t.fromTo(routePath.current, { drawSVG: "0%" }, { drawSVG: "100%", duration: n * per, ease: "none" }, ">");
      t.to(
        boat.current,
        {
          duration: n * per,
          ease: "none",
          motionPath: { path: routePath.current, align: routePath.current, alignOrigin: [0.5, 0.9], autoRotate: false },
        },
        "<",
      );
    }
    tags.forEach((el, i) => {
      t.fromTo(
        el,
        { y: -90, opacity: 0, rotate: i % 2 ? 14 : -14 },
        { y: 0, opacity: 1, rotate: 0, duration: 1.1, ease: "elastic.out(1, 0.45)" },
        `<${i === 0 ? 0.15 : per}`,
      );
      t.add(() => {
        sfx.tag(i);
        if (theatre) el.scrollIntoView({ block: "nearest", behavior: "smooth" });
      }, "<");
    });
    return () => {
      t.kill();
    };
  }, [phase, calm, stops.length, speed, theatre]);

  // Act III: the note inside.
  useEffect(() => {
    if (phase !== "note") return;
    sfx.chime();
    haptic([30, 60, 30]);
    noteRef.current?.scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" });
    if (calm || !noteRef.current) {
      finish();
      return;
    }
    const q = gsap.utils.selector(noteRef.current);
    const t = gsap.timeline({ onComplete: finish });
    t.fromTo(noteRef.current, { y: 40, opacity: 0, rotateX: -60 }, { y: 0, opacity: 1, rotateX: 0, duration: 0.9, ease: "back.out(1.3)" })
      .from(q(".flap"), { rotateX: 180, transformOrigin: "50% 0%", duration: 0.8, ease: "power2.out" }, "-=0.4")
      .from(q(".note-text"), { opacity: 0, y: 12, duration: 0.8 }, "-=0.2")
      .fromTo(q(".fleck"), { y: -10, opacity: 0 }, { y: () => 80 + Math.random() * 120, x: () => (Math.random() - 0.5) * 200, opacity: 1, duration: 1.8, stagger: 0.03, ease: "power1.out" }, "-=0.8")
      .to(q(".fleck"), { opacity: 0, duration: 0.6 }, "-=0.4");
    t.timeScale(1 / speed);
    return () => {
      t.kill();
    };
  }, [phase, calm, finish, speed]);

  const skip = () => {
    tl.current?.progress(1);
  };

  const replay = () => {
    tl.current?.kill();
    gsap.set([stage.current], { clearProps: "all" });
    if (boxSvg.current) gsap.set(boxSvg.current.querySelectorAll("*"), { clearProps: "all" });
    setPhase("closed");
  };

  const showBox = phase === "closed" || phase === "opening";
  const showJourney = phase === "journey" || phase === "note" || phase === "done";
  const showNote = phase === "note" || phase === "done";

  return (
    <section className={`${s.root} ${theatre ? s.theatre : ""}`} aria-label={`A gift for ${j.toName}`}>
      {showBox && (
        <div className={s.boxArea}>
          <p className="eyebrow">From {j.fromName}</p>
          <h1 className={s.title}>A gift for {j.toName}</h1>
          <p className={s.lede}>
            It sailed through {stops.length} {stops.length === 1 ? "island" : "islands"}
            {countries > 1 ? ` in ${countries} countries` : ""}, gathering {wishes} {wishes === 1 ? "wish" : "wishes"} on the way to you.
          </p>
          <div className={s.perspective}>
            <div ref={stage} className={s.stage}>
              <button type="button" className={s.boxButton} onClick={start} disabled={phase !== "closed"} aria-label="Pull the ribbon to unwrap">
                <svg ref={boxSvg} viewBox="-220 -250 440 420" className={s.boxSvg} aria-hidden="true">
                  <defs>
                    {/* Patterned wrapping paper: snowflakes, stars and berries on a fine pinstripe. */}
                    <pattern id="wrapPat" width="64" height="64" patternUnits="userSpaceOnUse" patternTransform="rotate(-8)">
                      <rect width="64" height="64" fill={paper} />
                      <path d="M0 64 L64 0 M-16 16 L16 -16 M48 80 L80 48" stroke="#000" strokeOpacity=".07" strokeWidth="5" />
                      <g transform="translate(16 16)" stroke="#F5EDE0" strokeOpacity=".5" strokeWidth="1.5" strokeLinecap="round">
                        <path d="M0 -8 V8 M-7 -4 L7 4 M-7 4 L7 -4" />
                        <path d="M-2 -6 L0 -8 L2 -6 M-2 6 L0 8 L2 6" fill="none" />
                      </g>
                      <path d="M48 41 l2.2 4.6 5 .7 -3.6 3.5 .9 5 -4.5 -2.4 -4.5 2.4 .9 -5 -3.6 -3.5 5 -.7 Z" fill="#F4B860" fillOpacity=".55" />
                      <circle cx="46" cy="14" r="2.6" fill={rib} fillOpacity=".75" />
                      <circle cx="50" cy="17" r="2.2" fill={rib} fillOpacity=".6" />
                      <circle cx="15" cy="47" r="1.6" fill="#F5EDE0" fillOpacity=".4" />
                    </pattern>
                    {/* Papercut grain, clipped to whatever it is applied to. */}
                    <filter id="paperGrain" x="0" y="0" width="100%" height="100%">
                      <feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="4" result="n" />
                      <feColorMatrix in="n" values="0 0 0 0 1  0 0 0 0 .95  0 0 0 0 .85  0 0 0 .22 0" result="g" />
                      <feComposite in="g" in2="SourceAlpha" operator="in" />
                    </filter>
                    <linearGradient id="paperShade" x1="0" x2="1">
                      <stop offset="0" stopColor="#fff" stopOpacity=".1" />
                      <stop offset=".55" stopColor="#000" stopOpacity="0" />
                      <stop offset="1" stopColor="#000" stopOpacity=".28" />
                    </linearGradient>
                    <linearGradient id="lidShade" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0" stopColor="#fff" stopOpacity=".16" />
                      <stop offset="1" stopColor="#000" stopOpacity=".22" />
                    </linearGradient>
                    {/* Satin: dark edges, a bright sheen just off-centre. */}
                    <linearGradient id="satinV" gradientUnits="userSpaceOnUse" x1="-15" y1="0" x2="15" y2="0">
                      <stop offset="0" stopColor="#000" stopOpacity=".35" />
                      <stop offset=".3" stopColor="#fff" stopOpacity=".05" />
                      <stop offset=".42" stopColor="#fff" stopOpacity=".55" />
                      <stop offset=".55" stopColor="#fff" stopOpacity=".08" />
                      <stop offset="1" stopColor="#000" stopOpacity=".38" />
                    </linearGradient>
                    <linearGradient id="satinH" gradientUnits="userSpaceOnUse" x1="0" y1="46" x2="0" y2="70">
                      <stop offset="0" stopColor="#000" stopOpacity=".32" />
                      <stop offset=".35" stopColor="#fff" stopOpacity=".5" />
                      <stop offset=".55" stopColor="#fff" stopOpacity=".06" />
                      <stop offset="1" stopColor="#000" stopOpacity=".35" />
                    </linearGradient>
                    <linearGradient id="satinLoop" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0" stopColor="#fff" stopOpacity=".45" />
                      <stop offset=".45" stopColor="#fff" stopOpacity=".04" />
                      <stop offset="1" stopColor="#000" stopOpacity=".35" />
                    </linearGradient>
                    <filter id="softShadow" x="-50%" y="-200%" width="200%" height="500%">
                      <feGaussianBlur stdDeviation="10" />
                    </filter>
                    <linearGradient id="boxLight" x1="0" y1="1" x2="0" y2="0">
                      <stop offset="0" stopColor="#FFF1CC" stopOpacity=".95" />
                      <stop offset=".35" stopColor="#F4B860" stopOpacity=".45" />
                      <stop offset="1" stopColor="#F4B860" stopOpacity="0" />
                    </linearGradient>
                    <radialGradient id="boxHalo">
                      <stop offset="0" stopColor="#FFE7B0" stopOpacity=".7" />
                      <stop offset="1" stopColor="#F4B860" stopOpacity="0" />
                    </radialGradient>
                  </defs>
                  {/* Soft shadow on the ground, plus a tight contact shadow. */}
                  <ellipse cx="6" cy="152" rx="180" ry="22" fill="#000" opacity=".5" filter="url(#softShadow)" />
                  <ellipse cx="0" cy="142" rx="140" ry="7" fill="#000" opacity=".35" />
                  <g className="box">
                    {/* Inside: light and tissue */}
                    <g className="light" opacity="0">
                      <ellipse cx="0" cy="-30" rx="150" ry="40" fill="url(#boxHalo)" />
                      {[-62, -38, -14, 10, 34, 58].map((a, i) => (
                        <path
                          key={a}
                          d="M-18 -30 L18 -30 L54 -250 L-54 -250 Z"
                          fill="url(#boxLight)"
                          opacity={i % 2 ? 0.55 : 0.8}
                          transform={`rotate(${a * 0.55} 0 -30)`}
                          className="ray"
                        />
                      ))}
                    </g>
                    {[0, 1, 2].map((i) => (
                      <path
                        key={i}
                        className="tissue"
                        d="M-70 -40 Q-30 -70 0 -48 Q35 -78 72 -42 L60 10 Q0 -6 -58 12 Z"
                        fill={i === 1 ? "#FBE9EC" : "#FFF8EC"}
                        stroke="rgb(0 0 0 / .08)"
                        opacity="0"
                      />
                    ))}
                    {/* Kraft box beneath the paper */}
                    <rect x="-130" y="-30" width="260" height="170" fill="#B88B5C" />
                    <rect x="-130" y="-30" width="260" height="170" filter="url(#paperGrain)" />
                    <rect x="-130" y="-30" width="260" height="22" fill="#8F6A43" />
                    <rect x="60" y="-30" width="70" height="170" fill="#000" opacity=".08" />
                    <rect x="-24" y="-8" width="48" height="148" fill="#D8BE93" opacity=".55" />
                    <path d="M-120 128 H120" stroke="#8F6A43" strokeWidth="2" opacity=".6" />
                    <g className="lid">
                      <rect x="-145" y="-72" width="290" height="46" fill="#C49B6C" />
                      <rect x="-145" y="-34" width="290" height="8" fill="#9C7449" />
                    </g>
                    {/* Wrapping paper, torn along a jagged seam: pattern, grain and shading. */}
                    {(["l", "r"] as const).map((side) => (
                      <g key={side} className={side === "l" ? "paper-l" : "paper-r"}>
                        <path d={tornHalf(side)} fill="url(#wrapPat)" />
                        <path d={tornHalf(side)} filter="url(#paperGrain)" />
                        <path d={tornHalf(side)} fill="url(#paperShade)" />
                        <path d={tornHalf(side)} fill="none" stroke={paperDark} strokeWidth="2" />
                      </g>
                    ))}
                    <g className="paper-lid">
                      <rect x="-150" y="-76" width="300" height="52" fill="url(#wrapPat)" />
                      <rect x="-150" y="-76" width="300" height="52" filter="url(#paperGrain)" />
                      <rect x="-150" y="-76" width="300" height="52" fill="url(#lidShade)" />
                      <rect x="-150" y="-30" width="300" height="6" fill={paperDark} />
                      {/* Snow settled on the lid, with a cool shadow beneath its lip. */}
                      <path
                        d="M-150 -74 C-138 -86 -120 -80 -108 -86 C-92 -94 -78 -82 -60 -88 C-44 -94 -30 -84 -16 -86 C10 -90 26 -82 44 -88 C62 -95 80 -82 98 -87 C116 -92 132 -82 150 -84 L150 -70 C130 -66 116 -72 96 -68 C76 -64 60 -71 40 -68 C18 -65 2 -71 -20 -68 C-40 -65 -58 -72 -80 -68 C-100 -64 -120 -71 -150 -67 Z"
                        fill="#F3F7FA"
                      />
                      <path d="M-150 -67 C-120 -71 -100 -64 -80 -68 C-58 -72 -40 -65 -20 -68 C2 -71 18 -65 40 -68 C60 -71 76 -64 96 -68 C116 -72 130 -66 150 -70" stroke="#b9cbd6" strokeWidth="2" fill="none" />
                      <path d="M-118 -84 C-104 -89 -94 -86 -84 -88 M20 -87 C36 -90 48 -86 60 -89" stroke="#fff" strokeWidth="2" strokeLinecap="round" fill="none" />
                    </g>
                    {/* Satin ribbon: colour, then sheen. */}
                    <path className="band-v" d="M0 -76 V140" stroke={rib} strokeWidth="30" />
                    <path className="band-v" d="M0 -76 V140" stroke="url(#satinV)" strokeWidth="30" />
                    <path className="band-h" d="M-130 58 H130" stroke={rib} strokeWidth="24" />
                    <path className="band-h" d="M-130 58 H130" stroke="url(#satinH)" strokeWidth="24" />
                    <g className="tail">
                      <path d="M0 -76 C-20 -40 -40 -20 -60 10 L-46 16 C-28 -12 -12 -36 0 -70 Z" fill={rib} />
                      <path d="M-4 -66 C-20 -38 -34 -18 -52 8" stroke="#fff" strokeOpacity=".35" strokeWidth="2" fill="none" />
                    </g>
                    <g className="tail">
                      <path d="M0 -76 C20 -40 40 -20 60 10 L46 16 C28 -12 12 -36 0 -70 Z" fill={rib} />
                      <path d="M0 -76 C20 -40 40 -20 60 10 L46 16 C28 -12 12 -36 0 -70 Z" fill="#000" opacity=".15" />
                    </g>
                    <g className="loop-l">
                      <path d="M0 -78 C-70 -170 -130 -90 0 -78 Z" fill={rib} stroke="rgb(0 0 0 / .2)" strokeWidth="2" />
                      <path d="M0 -78 C-70 -170 -130 -90 0 -78 Z" fill="url(#satinLoop)" />
                      <path d="M-8 -84 C-40 -104 -64 -112 -84 -106" stroke="#000" strokeOpacity=".22" strokeWidth="3" fill="none" strokeLinecap="round" />
                      <path d="M-22 -96 C-40 -112 -60 -114 -72 -104" stroke="#fff" strokeOpacity=".5" strokeWidth="2.5" fill="none" strokeLinecap="round" />
                    </g>
                    <g className="loop-r">
                      <path d="M0 -78 C70 -170 130 -90 0 -78 Z" fill={rib} stroke="rgb(0 0 0 / .2)" strokeWidth="2" />
                      <path d="M0 -78 C70 -170 130 -90 0 -78 Z" fill="url(#satinLoop)" />
                      <path d="M8 -84 C40 -104 64 -112 84 -106" stroke="#000" strokeOpacity=".22" strokeWidth="3" fill="none" strokeLinecap="round" />
                      <path d="M22 -96 C40 -112 60 -114 72 -104" stroke="#fff" strokeOpacity=".4" strokeWidth="2.5" fill="none" strokeLinecap="round" />
                    </g>
                    <g className="knot">
                      <ellipse cx="0" cy="-78" rx="18" ry="14" fill={rib} stroke="rgb(0 0 0 / .25)" strokeWidth="2" />
                      <ellipse cx="-4" cy="-82" rx="8" ry="4" fill="#fff" opacity=".4" />
                    </g>
                    {/* Gift tag */}
                    <g className="gift-tag">
                      <path d="M12 -74 Q60 -40 112 -8" stroke="#F5EDE0" strokeWidth="2.5" fill="none" />
                      <g transform="translate(110,-24) rotate(14)">
                        <path d="M0 14 L18 0 H120 V56 H18 Z" fill="#F8F1E4" />
                        <path d="M0 14 L18 0 H120 V56 H18 Z" filter="url(#paperGrain)" />
                        <circle cx="16" cy="28" r="4" fill="#2A211C" opacity=".5" />
                        <text x="70" y="36" textAnchor="middle" fontFamily="var(--font-hand)" fontWeight="600" fontSize="24" fill="#2A211C">
                          {j.toName.length > 10 ? j.toName.slice(0, 9) + "…" : j.toName}
                        </text>
                      </g>
                    </g>
                    {/* Gentle snow, settling on the lid. */}
                    <g className="snow" aria-hidden="true">
                      {SNOW.map((f, i) => (
                        <circle key={i} cx={f.x} cy={-92} r={f.r} fill="#fff" className={s.flake} style={{ animationDelay: `${f.d}s`, animationDuration: `${f.t}s` }} />
                      ))}
                    </g>
                  </g>
                </svg>
              </button>
            </div>
          </div>
          {phase === "closed" ? (
            <button type="button" className={`btn btn-big ${j.ribbon === "red" ? "btn-ribbon" : "btn-gold"} ${s.pull}`} onClick={start}>
              Pull the ribbon
            </button>
          ) : (
            <button type="button" className={`btn btn-ghost btn-small ${s.skip}`} onClick={skip}>
              Skip
            </button>
          )}
        </div>
      )}

      {showJourney && (
        <div className={s.journey}>
          <header className={s.journeyHead}>
            <p className="eyebrow">The journey home</p>
            <h2>
              {stops.length} {stops.length === 1 ? "island" : "islands"}
              {countries > 1 ? `, ${countries} countries` : ""}, {wishes} {wishes === 1 ? "wish" : "wishes"}
            </h2>
            {phase === "journey" && !calm && (
              <button type="button" className={`btn btn-ghost btn-small ${s.skip}`} onClick={skip}>
                Skip to the end
              </button>
            )}
          </header>

          <svg ref={mapSvg} viewBox={`0 0 ${mapW} ${mapH}`} className={s.map} role="img" aria-label={`Route: ${stops.map((st) => st.name).join(", then ")}, then home to ${j.toName}.`}>
            <ArtDefs />
            <path d={routeD} fill="none" stroke="rgb(220 232 240 / .18)" strokeWidth="2" strokeDasharray="3 8" />
            <path ref={routePath} d={routeD} fill="none" stroke={rib} strokeWidth="4" strokeLinecap="round" />
            {stopPts.slice(0, stops.length).map((p, i) => (
              <g key={i} className="unwrap-stop" transform={`translate(${p.x},${p.y - 6})`}>
                <IslandArt id={stops[i].islandId} lit elf={stops[i].isElf} spirit={stops[i].spirit} scale={stops.length > 9 ? 0.34 : 0.45} />
                <text y="26" textAnchor="middle" className={s.mapLabel} fontSize={stops.length > 9 ? 14 : 17}>
                  {stops.length > 9 ? stops[i].countryCode || "·" : stops[i].name.slice(0, 12)}
                </text>
              </g>
            ))}
            {stopPts.length > 0 && (
              <g className="unwrap-stop" transform={`translate(${stopPts[stopPts.length - 1].x},${stopPts[stopPts.length - 1].y - 8})`}>
                <circle r="34" fill="url(#homeGlow)" />
                <path d="M-14 4 V-12 L0 -24 L14 -12 V4 Z" fill="#F4B860" />
                <text y="28" textAnchor="middle" className={s.mapLabel} fontSize="17">
                  {j.toName.slice(0, 12)}
                </text>
              </g>
            )}
            <g ref={boat} style={{ opacity: phase === "journey" ? 1 : 0 }}>
              <g transform="scale(.8)">
                <BoatArt ribbon={j.ribbon} />
              </g>
            </g>
          </svg>

          <div ref={tagsRef} className={s.tags}>
            {stops.map((st, i) => (
              <div key={st.islandId + i} data-tag className={s.tagSlot} style={{ opacity: calm ? 1 : 0 }}>
                {i === 0 && <span className={s.harbourLabel}>Wrapped by</span>}
                <WishTag
                  wish={{
                    text: st.wish?.text ?? "",
                    islandName: st.name,
                    country: st.country,
                    countryCode: st.countryCode,
                    city: st.city,
                    elf: st.isElf,
                    spirit: !!st.spirit,
                  }}
                  quiet={!st.wish}
                  rot={((i * 37) % 7) - 3}
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {showNote && (
        <div className={s.noteArea}>
          <div ref={noteRef} className={`paper ${s.note}`}>
            <div className={`flap ${s.flap}`} aria-hidden="true" />
            <p className="eyebrow" style={{ color: "var(--red-deep)" }}>
              Inside the box
            </p>
            {j.innerNote ? (
              <p className={`note-text hand ${s.noteText}`}>{j.innerNote}</p>
            ) : (
              <p className={`note-text hand ${s.noteText}`}>Every wish on these tags, from everyone who held it, for you.</p>
            )}
            <p className={s.noteFrom}>with love, {j.fromName}</p>
            {Array.from({ length: 18 }, (_, i) => (
              <span key={i} className={`fleck ${s.fleck}`} style={{ left: `${10 + ((i * 47) % 80)}%`, background: i % 3 ? "#D9A441" : i % 2 ? "#C8323C" : "#F5EDE0" }} aria-hidden="true" />
            ))}
          </div>
          {phase === "done" && (
            <div className={s.actions}>
              {actions}
              <button type="button" className="btn btn-ghost" onClick={replay}>
                Watch it again
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

/** One half of the wrapping paper, split down the middle with a jagged tear. */
function tornHalf(side: "l" | "r") {
  const pts: string[] = [];
  const top = -30;
  const bottom = 140;
  const steps = 12;
  for (let i = 0; i <= steps; i++) {
    const y = top + ((bottom - top) * i) / steps;
    const x = (i % 2 ? 9 : -7) + (i % 3 === 0 ? 4 : 0);
    pts.push(`${x} ${y.toFixed(1)}`);
  }
  if (side === "l") return `M-134 ${top} L${pts.join(" L")} L-134 ${bottom} Z`;
  return `M134 ${top} L${pts.join(" L")} L134 ${bottom} Z`;
}
