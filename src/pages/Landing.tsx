import { useContext, useEffect, useRef } from "react";
import { Link, useTitle } from "../lib/router.tsx";
import { reducedMotion } from "../lib/sound.ts";
import { Footer, TopBar } from "../components/Chrome.tsx";
import { SeaContext } from "../components/ui.tsx";
import { ArtDefs, IslandArt, GiftGlyph } from "../components/art.tsx";
import s from "./Landing.module.css";

/**
 * The story, in a short scroll: 1915 at dusk -> the ring -> never kept ->
 * night falls and the windows light -> "This Christmas, we brought it back."
 */
export default function Landing() {
  useTitle("Once Around — a gift that sails the world before it reaches you");
  const setSea = useContext(SeaContext);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setSea({ horizon: 0.64, mood: "dusk", snow: false });
    const calm = reducedMotion();
    let teardown: (() => void) | undefined;
    let cancelled = false;
    // GSAP (and its plugins) arrive after first paint, off the critical path.
    const start = ({ gsap, ScrollTrigger }: typeof import("../lib/gsap.ts")) => {
      if (cancelled) return;
      const reveal = (el: Element) => {
        if (calm) return;
        gsap.utils.toArray<HTMLElement>("[data-reveal]", el).forEach((r) => {
          gsap.from(r, { y: 40, opacity: 0, duration: 1, ease: "power2.out", scrollTrigger: { trigger: r, start: "top 85%" } });
        });
      };
      // Each chapter builds its animations only as it nears the viewport, so a
      // phone that never scrolls never pays for scenes it hasn't reached.
      const scenes: Record<string, (el: Element) => void> = {
        hero: () => {
          if (calm) return;
          // The canoe crosses the bay, forever.
          gsap.fromTo(".canoe", { x: "-30vw" }, { x: "110vw", duration: 38, ease: "none", repeat: -1 });
          gsap.to(".canoe-bob", { y: -5, rotate: -2, duration: 2.2, yoyo: true, repeat: -1, ease: "sine.inOut" });
        },
        story: (el) => {
          reveal(el);
          if (calm) return;
          // Shell valuables circle the ring in opposite directions.
          gsap.utils.toArray<SVGGElement>(".necklace", el).forEach((n, i) => {
            gsap
              .to(n, { motionPath: { path: "#kula-outer", align: "#kula-outer", alignOrigin: [0.5, 0.5] }, duration: 16, repeat: -1, ease: "none" })
              .progress(i / 3);
          });
          gsap.utils.toArray<SVGGElement>(".armband", el).forEach((n, i) => {
            gsap
              .to(n, {
                motionPath: { path: "#kula-inner", align: "#kula-inner", alignOrigin: [0.5, 0.5], start: 1, end: 0 },
                duration: 18,
                repeat: -1,
                ease: "none",
              })
              .progress(i / 3 + 1 / 6);
          });
        },
        names: (el) => {
          reveal(el);
          if (calm) return;
          gsap.from(gsap.utils.toArray(".name-tag", el), {
            opacity: 0,
            y: -24,
            rotate: (i: number) => (i % 2 ? 12 : -12),
            stagger: 0.25,
            duration: 0.9,
            ease: "back.out(2)",
            scrollTrigger: { trigger: el, start: "top 70%" },
          });
        },
        night: (el) => {
          // Night falls as you scroll into the present.
          ScrollTrigger.create({
            trigger: el,
            start: "top 70%",
            onEnter: () => setSea({ mood: "night", snow: true, horizon: 0.58 }),
            onLeaveBack: () => setSea({ mood: "dusk", snow: false, horizon: 0.64 }),
          });
          reveal(el);
          if (calm) return;
          const lights = { trigger: el, start: "top 55%" };
          // Windows light one by one.
          gsap.fromTo(".village .window", { fill: "#1b2733" }, { fill: "#F4B860", stagger: 0.18, duration: 0.4, scrollTrigger: lights });
          gsap.fromTo(".village .window-glow", { opacity: 0 }, { opacity: 1, stagger: 0.18, duration: 0.6, scrollTrigger: lights });
          // The title draws itself in ribbon.
          const title = { trigger: "#title", start: "top 75%" };
          gsap.fromTo(".ribbon-draw", { drawSVG: "0%" }, { drawSVG: "100%", duration: 2.2, ease: "power2.inOut", stagger: 0.2, scrollTrigger: title });
          gsap.from(".title-word", { opacity: 0, y: 30, stagger: 0.15, duration: 1, ease: "power3.out", scrollTrigger: title });
        },
        how: (el) => reveal(el),
      };
      const ctx = gsap.context(() => {}, root);
      const io = new IntersectionObserver(
        (entries) => {
          for (const e of entries) {
            if (!e.isIntersecting) continue;
            io.unobserve(e.target);
            const name = (e.target as HTMLElement).dataset.scene!;
            const build = () => ctx.add(() => scenes[name]?.(e.target));
            if ("requestIdleCallback" in window) window.requestIdleCallback(build, { timeout: 600 });
            else build();
          }
        },
        { rootMargin: "0px 0px 20% 0px" },
      );
      root.current?.querySelectorAll("[data-scene]").forEach((el) => io.observe(el));
      teardown = () => {
        io.disconnect();
        ctx.revert();
      };
    };
    const load = () => import("../lib/gsap.ts").then(start);
    const idle = "requestIdleCallback" in window;
    const idleId = idle ? window.requestIdleCallback(load, { timeout: 2000 }) : window.setTimeout(load, 300);
    return () => {
      cancelled = true;
      if (idle) window.cancelIdleCallback(idleId);
      else clearTimeout(idleId);
      teardown?.();
      setSea({ mood: "night", snow: true });
    };
  }, [setSea]);

  return (
    <div ref={root} className={s.root}>
      <TopBar />
      <main>
        {/* I. 1915 */}
        <section className={s.hero} aria-labelledby="hero-h" data-scene="hero">
          <div className={s.dusk} aria-hidden="true">
            <DuskIslands />
            <div className={`canoe ${s.canoe}`}>
              <div className="canoe-bob">
                <Canoe />
              </div>
            </div>
          </div>
          <div className={s.heroText}>
            <p className="eyebrow">The Trobriand Islands, 1915</p>
            <h1 id="hero-h" className={s.heroH}>
              People sailed hundreds of miles to give away a necklace.
            </h1>
            <p className={s.heroLede}>
              A gift that sails the world before it reaches you. <span className={s.nowrap}>Inspired by the Kula Ring.</span>
            </p>
            <div className={s.heroCtas}>
              <Link href="/family" className="btn btn-ribbon btn-big">
                Start a Family Ring
              </Link>
              <a href="#story" className={`btn btn-ghost ${s.scrollCue}`}>
                Hear the story
                <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                  <path d="M2 5 L7 10 L12 5" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" />
                </svg>
              </a>
            </div>
          </div>
        </section>

        {/* II. The ring */}
        <section id="story" className={s.chapter} aria-labelledby="ring-h" data-scene="story">
          <div className={s.split}>
            <div data-reveal className={s.copy}>
              <p className="eyebrow">The Kula</p>
              <h2 id="ring-h">A ring of islands, and two currents of gifts</h2>
              <p>
                In 1915 the anthropologist Bronisław Malinowski arrived in the Trobriand Islands, off the coast of what is now Papua New Guinea. He watched
                islanders across the Massim archipelago paddle canoes over open sea to hand a partner a shell valuable.
              </p>
              <p>
                <span className={s.red}>Red shell necklaces</span> travelled clockwise around the ring of islands.{" "}
                <span className={s.white}>White shell armbands</span> travelled the other way.
              </p>
            </div>
            <figure data-reveal className={s.ringFig}>
              <KulaRing />
              <figcaption className="sr-only">A ring of islands. Necklaces move clockwise; armbands move counterclockwise.</figcaption>
            </figure>
          </div>
        </section>

        {/* III. Never kept */}
        <section id="names" className={`${s.chapter} ${s.center}`} aria-labelledby="kept-h" data-scene="names">
          <h2 id="kept-h" data-reveal className={s.big}>
            Never kept. <em>Always passed on.</em>
          </h2>
          <p data-reveal className={s.narrow}>
            No one held a valuable for long. Most of the people it passed through would never meet one another, yet each piece carried the names and stories of
            the people who had held it. The oldest and most renowned pieces were famous across the archipelago.
          </p>
          <div className={s.names} aria-hidden="true">
            {["Kiriwina", "Kitava", "Gawa", "Muyuw", "Dobu", "Tubetube"].map((n, i) => (
              <span key={n} className={`name-tag tag ${s.nameTag}`} style={{ ["--tag-rot" as string]: `${i % 2 ? 3 : -3}deg` }}>
                <span className="tag-text">{n}</span>
              </span>
            ))}
          </div>
          <p data-reveal className={s.saying}>
            “Once in the Kula, always in the Kula.”
          </p>
        </section>

        {/* IV. Night falls */}
        <section id="night" className={`${s.chapter} ${s.center}`} aria-labelledby="title-h" data-scene="night">
          <svg className={`village ${s.village}`} viewBox="0 0 1000 220" aria-hidden="true">
            <ArtDefs />
            {[90, 250, 420, 580, 750, 910].map((x, i) => (
              <g key={x} transform={`translate(${x},${140 + (i % 2) * 30})`}>
                <IslandArt id={`village-${i}`} lit scale={0.9} />
              </g>
            ))}
          </svg>
          <p data-reveal className="eyebrow">
            This Christmas
          </p>
          <div id="title" className={s.titleWrap}>
            <svg className={s.ribbonSvg} viewBox="0 0 800 260" aria-hidden="true">
              <path
                className="ribbon-draw"
                d="M20 200 C140 40 260 250 400 120 S660 20 780 160"
                stroke="#C8323C"
                strokeWidth="10"
                fill="none"
                strokeLinecap="round"
              />
              <path
                className="ribbon-draw"
                d="M30 220 C160 90 280 270 410 150 S650 60 770 190"
                stroke="#D9A441"
                strokeWidth="6"
                fill="none"
                strokeLinecap="round"
              />
            </svg>
            <h2 id="title-h" className={s.title}>
              <span className="title-word">we brought</span> <span className="title-word">it back.</span>
            </h2>
          </div>
          <p data-reveal className={s.narrow}>
            <b>Once Around</b> sends your gift the long way round. It passes through a ring of people first, and each one ties on a wish before passing it on.
            When it finally reaches the one you love, they unwrap the whole journey.
          </p>
        </section>

        {/* V. How it goes */}
        <section className={s.chapter} aria-labelledby="how-h" data-scene="how">
          <h2 id="how-h" data-reveal className="sr-only">
            How it works
          </h2>
          <ol className={s.steps}>
            {[
              ["Wrap", "Pick a red or gold ribbon, write who it's for, and tie on the first wish. Tuck a secret inside if you like."],
              ["Pass it on", "It sails to the next island. Each holder adds a wish, but nobody can keep it. Wait too long and it drifts on by itself."],
              ["Unwrap the journey", "When it comes home, the ribbon unties, the paper tears, and every wish falls out, from everyone it passed through."],
            ].map(([h, p], i) => (
              <li key={h} data-reveal className={s.step}>
                <svg viewBox="-24 -34 48 40" width="54" height="46" aria-hidden="true">
                  <GiftGlyph ribbon={i === 1 ? "gold" : "red"} />
                </svg>
                <h3>{h}</h3>
                <p>{p}</p>
              </li>
            ))}
          </ol>
          <div data-reveal className={s.choices}>
            <Link href="/family" className={`paper ${s.choice} ${s.primary}`}>
              <span className="eyebrow" style={{ color: "var(--red-deep)" }}>
                After dinner, around the table
              </span>
              <span className={s.choiceH}>Start a Family Ring</span>
              <span className={s.choiceP}>
                One screen, everyone's phones. Gifts circle the table in both directions, then you unwrap them together. Alone? Practise with the elves.
              </span>
              <span className="btn btn-ribbon">Start a ring</span>
            </Link>
            <Link href="/sea" className={`paper ${s.choice}`}>
              <span className="eyebrow" style={{ color: "var(--pine-3)" }}>
                Twelve strangers, twelve wishes
              </span>
              <span className={s.choiceH}>Sail the Global Ring</span>
              <span className={s.choiceP}>Send a gift around the world. It makes twelve stops at lit islands before it reaches the one you love.</span>
              <span className="btn btn-pine">Watch the sea</span>
            </Link>
          </div>
          <p data-reveal className={s.respect}>
            Once Around is inspired by the Kula, not a recreation of it. <Link href="/kula">Read about the real Kula Ring</Link> and the communities of Milne
            Bay who still practise it today.
          </p>
        </section>
      </main>
      <Footer />
    </div>
  );
}

function DuskIslands() {
  return (
    <svg className={s.duskSvg} viewBox="0 0 1600 400" preserveAspectRatio="xMidYMax slice">
      <path d="M0 330 Q140 250 300 300 T620 280 Q760 230 900 300 T1250 270 Q1420 220 1600 300 V400 H0 Z" fill="#3c4f57" opacity=".55" />
      <path d="M-40 360 Q100 260 260 330 Q330 300 420 340 L420 400 H-40 Z" fill="#26393f" />
      <path d="M1120 350 Q1220 250 1330 300 Q1420 240 1520 320 Q1580 330 1640 350 V400 H1120 Z" fill="#26393f" />
      {/* palms */}
      {[
        [170, 300],
        [215, 310],
        [1330, 290],
        [1380, 300],
      ].map(([x, y], i) => (
        <g key={i} transform={`translate(${x},${y})`} fill="#1a2a2e">
          <path d="M0 0 Q4 -40 -2 -80 L2 -80 Q8 -40 4 0 Z" />
          <path d="M0 -80 Q-30 -95 -52 -78 Q-28 -88 0 -78 Z M0 -80 Q30 -98 54 -80 Q28 -88 0 -78 Z M0 -80 Q-14 -110 -36 -116 Q-10 -100 0 -78 Z M0 -80 Q16 -112 40 -114 Q12 -98 0 -78 Z" />
        </g>
      ))}
      <path d="M380 372 Q520 340 640 368 L640 400 H380 Z" fill="#1d3036" />
    </svg>
  );
}

function Canoe() {
  // A generic outrigger canoe silhouette under a simple triangular sail.
  return (
    <svg width="220" height="140" viewBox="0 0 220 140" aria-hidden="true">
      <path d="M100 8 L104 104 L40 96 Z" fill="#E8C9A0" opacity=".92" />
      <path d="M104 14 L108 104" stroke="#2b2420" strokeWidth="3" />
      <path d="M10 104 Q110 124 210 104 L196 116 Q110 132 24 116 Z" fill="#2b2420" />
      <path d="M40 124 H180" stroke="#2b2420" strokeWidth="3" />
      <path d="M60 110 V126 M160 110 V126" stroke="#2b2420" strokeWidth="2.5" />
      <path d="M30 132 Q110 138 190 132" stroke="#2b2420" strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}

function KulaRing() {
  return (
    <svg viewBox="0 0 520 440" className={s.ringSvg}>
      <ArtDefs />
      <defs>
        <path id="kula-outer" d="M260 50 A210 170 0 1 1 259.9 50 Z" />
        <path id="kula-inner" d="M260 90 A170 130 0 1 1 259.9 90 Z" />
      </defs>
      <use href="#kula-outer" fill="none" stroke="#C8323C" strokeWidth="2" strokeDasharray="8 10" opacity=".7" />
      <use href="#kula-inner" fill="none" stroke="#F5EDE0" strokeWidth="2" strokeDasharray="2 10" opacity=".55" />
      {Array.from({ length: 8 }, (_, i) => {
        const a = -Math.PI / 2 + (i / 8) * Math.PI * 2;
        return (
          <g key={i} transform={`translate(${260 + Math.cos(a) * 190},${220 + Math.sin(a) * 150})`}>
            <IslandArt id={`kula-${i}`} lit={false} scale={0.42} />
          </g>
        );
      })}
      {[0, 1, 2].map((i) => (
        <g key={`n${i}`} className="necklace">
          <circle r="11" fill="none" stroke="#C8323C" strokeWidth="5" strokeDasharray="3 2" />
        </g>
      ))}
      {[0, 1, 2].map((i) => (
        <g key={`a${i}`} className="armband">
          <ellipse rx="9" ry="6" fill="none" stroke="#F5EDE0" strokeWidth="5" />
        </g>
      ))}
      <text x="260" y="225" textAnchor="middle" className={s.ringLabel}>
        clockwise · counterclockwise
      </text>
    </svg>
  );
}
