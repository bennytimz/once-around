import { useEffect, useState } from "react";
import type { Journey } from "../../shared/types.ts";
import { api, ApiError } from "../lib/api.ts";
import { Link, navigate, useTitle } from "../lib/router.tsx";
import { sfx } from "../lib/sound.ts";
import { Footer, TopBar } from "../components/Chrome.tsx";
import { Unwrap } from "../components/Unwrap.tsx";
import { Loading, useSea } from "../components/ui.tsx";
import { GiftGlyph, BoatArt, ArtDefs } from "../components/art.tsx";
import { countryStamp } from "../components/WishTag.tsx";
import s from "./GiftPage.module.css";

/** Local midnight on 25 December, in the viewer's own time zone. */
function localChristmas(revealAfter: number) {
  return new Date(new Date(revealAfter).getUTCFullYear(), 11, 25, 0, 0, 0).getTime();
}

export default function GiftPage({ slug }: { slug: string }) {
  const [j, setJ] = useState<Journey | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  useSea({ horizon: 0.6, mood: "night", snow: true });
  useTitle(j ? `A gift for ${j.toName} · Once Around` : "A gift · Once Around");

  useEffect(() => {
    let alive = true;
    api
      .journey(slug)
      .then((r) => alive && setJ(r))
      .catch((e: ApiError) => alive && setError(e.status === 404 ? "lost" : e.message));
    return () => {
      alive = false;
    };
  }, [slug, tick]);

  // While it's at sea, check back now and then.
  useEffect(() => {
    if (!j || j.status !== "sailing") return;
    const t = setInterval(() => setTick((v) => v + 1), 15_000);
    return () => clearInterval(t);
  }, [j]);

  const waitingLocal = j && j.deliver === "christmas" && j.revealAfter !== null && Date.now() < localChristmas(j.revealAfter);

  return (
    <>
      <TopBar />
      <main className={`page ${s.main}`}>
        {error === "lost" ? (
          <section className={s.center}>
            <h1>This gift is lost at sea</h1>
            <p className="muted">We couldn't find it. Check the link, or wrap a new one.</p>
            <Link className="btn btn-ribbon" href="/launch">
              Wrap a gift
            </Link>
          </section>
        ) : error ? (
          <section className={s.center}>
            <h1>A wave knocked that over</h1>
            <p className="muted">{error}</p>
            <button className="btn" onClick={() => setTick((v) => v + 1)}>
              Try again
            </button>
          </section>
        ) : !j ? (
          <Loading text="Fetching the gift from the harbour…" />
        ) : j.status === "sailing" ? (
          <AtSea j={j} />
        ) : waitingLocal || j.sealed ? (
          <ChristmasBox j={j} onOpen={() => setTick((v) => v + 1)} />
        ) : (
          <Unwrap
            journey={j}
            actions={
              <>
                <button
                  type="button"
                  className="btn btn-ribbon"
                  onClick={() => navigate(`/launch?to=${encodeURIComponent(j.fromName)}`)}
                >
                  Send one back to {j.fromName}
                </button>
                <ShareButton title={`A gift for ${j.toName}`} />
              </>
            }
          />
        )}
      </main>
      <Footer />
    </>
  );
}

function AtSea({ j }: { j: Journey }) {
  const visited = [j.harbour, ...j.stops];
  const target = j.ringKind === "global" ? j.stopsTarget : null;
  return (
    <section className={s.center}>
      <p className="eyebrow">Still at sea</p>
      <h1>A gift for {j.toName}</h1>
      <svg viewBox="-60 -70 120 90" className={s.boat} aria-hidden="true">
        <ArtDefs />
        <BoatArt ribbon={j.ribbon} />
      </svg>
      <p className={s.lede}>
        {target ? `Stop ${j.stops.length} of ${target}.` : `Sailing around the table.`} Every island it passes ties on a wish. When it comes home, this page
        becomes the unwrapping.
      </p>
      <ol className={s.route} aria-label="Islands so far">
        {visited.map((st, i) => (
          <li key={st.islandId + i}>
            <span className="stamp" style={{ color: "var(--amber)" }}>
              {countryStamp(st.countryCode, st.isElf, !!st.spirit)}
            </span>{" "}
            {st.name}
          </li>
        ))}
        {target &&
          Array.from({ length: Math.max(0, target - j.stops.length) }, (_, i) => (
            <li key={"todo" + i} className={s.todo} aria-hidden="true">
              ·
            </li>
          ))}
      </ol>
      <ShareButton title={`A gift for ${j.toName} is sailing home`} label={`Copy the link for ${j.toName}`} />
      <Link href="/sea" className="btn btn-ghost">
        Watch the Global Ring
      </Link>
    </section>
  );
}

function ChristmasBox({ j, onOpen }: { j: Journey; onOpen: () => void }) {
  const at = localChristmas(j.revealAfter ?? Date.now());
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => {
      const n = Date.now();
      setNow(n);
      if (n >= at) {
        clearInterval(t);
        sfx.bell();
        onOpen();
      }
    }, 1000);
    return () => clearInterval(t);
  }, [at, onOpen]);
  const left = Math.max(0, at - now);
  const parts = [
    [Math.floor(left / 86_400_000), "days"],
    [Math.floor(left / 3_600_000) % 24, "hours"],
    [Math.floor(left / 60_000) % 60, "minutes"],
    [Math.floor(left / 1000) % 60, "seconds"],
  ] as const;
  return (
    <section className={s.center}>
      <p className="eyebrow">Home, and waiting</p>
      <h1>A gift for {j.toName}</h1>
      <svg viewBox="-40 -48 80 56" className={s.xmasBox} aria-hidden="true">
        <GiftGlyph ribbon={j.ribbon} size={1.5} />
      </svg>
      <p className={s.lede}>
        It sailed through {j.stops.length + 1} islands to get here. {j.fromName} asked for it to stay wrapped until Christmas morning.
      </p>
      <div className={s.countdown} role="timer" aria-label={`${parts[0][0]} days, ${parts[1][0]} hours and ${parts[2][0]} minutes until Christmas morning`}>
        {parts.map(([v, label]) => (
          <div key={label} className={`paper ${s.unit}`}>
            <span className={s.num}>{String(v).padStart(2, "0")}</span>
            <span className={s.unitLabel}>{label}</span>
          </div>
        ))}
      </div>
      <ShareButton title={`A gift for ${j.toName}`} />
    </section>
  );
}

function ShareButton({ title, label = "Share this gift" }: { title: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const url = location.href;
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) {
        await navigator.share({ title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      sfx.tap();
      setTimeout(() => setCopied(false), 2400);
    } catch {
      /* dismissed */
    }
  };
  return (
    <button type="button" className="btn btn-gold" onClick={share}>
      {copied ? "Link copied" : label}
    </button>
  );
}
