import { useState, type FormEvent } from "react";
import type { RingEvent, TickerWish } from "../../shared/types.ts";
import { api } from "../lib/api.ts";
import { getName, setName } from "../lib/identity.ts";
import { Link, useTitle } from "../lib/router.tsx";
import { haptic, sfx } from "../lib/sound.ts";
import { useRing, useRingEvent } from "../lib/useRing.ts";
import { TopBar } from "../components/Chrome.tsx";
import { RingScene, type KulaBurst } from "../components/RingScene.tsx";
import { HeldGift } from "../components/HeldGift.tsx";
import { Loading, Toasts, useNow, useSea, useToasts } from "../components/ui.tsx";
import { countryStamp } from "../components/WishTag.tsx";
import { Echoes } from "../components/Echoes.tsx";
import s from "./Sea.module.css";

export default function Sea() {
  useTitle("The Global Ring · Once Around");
  useSea({ horizon: 0.12, mood: "night", snow: true });
  const ring = useRing("global");
  const { snap, status, serverNow, hello } = ring;
  const now = useNow(500);
  const { toasts, push, dismiss } = useToasts();
  const [kulas, setKulas] = useState<KulaBurst[]>([]);
  const [live, setLive] = useState<TickerWish[]>([]);

  useRingEvent(ring, (ev: RingEvent) => {
    if (ev.kind === "wish" && ev.text) {
      setLive((v) => [{ islandName: ev.islandName, country: ev.country, countryCode: ev.countryCode, text: ev.text!, toName: ev.toName, ribbon: ev.ribbon, at: Date.now(), spirit: ev.spirit }, ...v].slice(0, 14));
    }
    if (ev.kind === "kula") {
      setKulas((k) => [...k, { key: `${ev.redId}:${ev.goldId}`, islandId: ev.islandId }]);
      sfx.kula();
      push({ text: <><b>A Kula moment</b> at {ev.islandName}'s island. A red and a gold gift met. +3 renown.</>, tone: "kula" });
    }
    if (ev.kind === "land" && ev.islandId === snap?.you) {
      sfx.chime();
      haptic([40, 60, 40]);
    }
    if (ev.kind === "arrive") {
      sfx.bell();
      push({
        text: ev.crew ? (
          <>
            A Night Sailors' gift for <b>{ev.toName}</b> came home with {ev.wishCount} wishes.
          </>
        ) : (
          <>
            A gift for <b>{ev.toName}</b> came home with {ev.wishCount} wishes{ev.countries > 1 ? ` from ${ev.countries} countries` : ""}.
          </>
        ),
        tone: "warm",
      });
    }
    if (ev.kind === "launch") sfx.sail();
  });

  if (!snap) return <Loading text={status === "reconnecting" ? "Reconnecting to the sea…" : "Rowing out to the Global Ring…"} />;

  void now;
  const you = snap.you;
  const held = you ? snap.gifts.filter((g) => g.status === "sailing" && g.holderId === you && serverNow() >= g.landedAt - 200) : [];
  const incoming = you ? snap.gifts.filter((g) => g.status === "sailing" && g.holderId === you && !held.includes(g)) : [];
  const mine = you ? snap.gifts.filter((g) => g.fromId === you) : [];
  const ticker = mergeTicker(live, snap.ticker);
  const st = snap.stats;
  const empty = snap.gifts.length === 0;
  // Nobody sailing: replay real journeys that already came home, clearly labelled as the past.
  const echoes = st.giftsAtSea === 0 ? (snap.echoes ?? []) : [];

  return (
    <div className={s.root}>
      <TopBar status={status} />
      <section className={s.banner} aria-label="The sea tonight">
        <p className={s.stats}>
          <span>
            <b>{st.islandsLit}</b> {st.islandsLit === 1 ? "island" : "islands"} lit
          </span>
          <span>
            <b>{st.giftsAtSea}</b> {st.giftsAtSea === 1 ? "gift" : "gifts"} at sea
          </span>
          <span>
            <b>{st.countries}</b> {st.countries === 1 ? "country" : "countries"}
          </span>
          <span>
            <b>{st.giftsHome}</b> home so far
          </span>
          {st.sailors > 0 && (
            <span>
              <b>{st.sailors}</b> Night Sailors
            </span>
          )}
        </p>
        {echoes.length > 0 && (
          <p className={s.echoNote}>
            No one is sailing right now. Here are journeys that already made it home. <Link href="/launch">Launch one</Link> to wake the sea.
          </p>
        )}
      </section>

      <div className={s.layout}>
        <section className={s.scene} aria-label="The Global Ring">
          <RingScene snap={snap} serverNow={serverNow} kulas={kulas} onKulaDone={(k) => setKulas((v) => v.filter((x) => x.key !== k))} />
          {echoes.length > 0 && <Echoes echoes={echoes} now={serverNow()} />}
          {empty && echoes.length === 0 && (
            <div className={s.calm}>
              <p className="display">The sea is calm tonight…</p>
              <p className="muted">Light your island and launch the first gift.</p>
            </div>
          )}
        </section>

        <aside className={s.side}>
          {held.map((g) => (
            <HeldGift key={g.id + g.stops} gift={g} serverNow={serverNow} ringKind="global" />
          ))}
          {incoming.length > 0 && held.length === 0 && (
            <div className={`card-dark ${s.panel}`} role="status">
              A gift is sailing to your island…
            </div>
          )}

          {you ? (
            <div className={`card-dark ${s.panel}`}>
              <h2 className={s.ph}>Your island is lit</h2>
              <p className="muted" style={{ fontSize: ".95rem" }}>
                Keep this page open. When a gift sails to you, you'll have ten minutes to tie on a wish before it drifts on.
              </p>
              <Link href="/launch" className="btn btn-ribbon btn-big">
                Wrap a gift for someone
              </Link>
              {mine.length > 0 && (
                <ul className={s.mine}>
                  {mine.map((g) => (
                    <li key={g.id}>
                      <Link href={`/g/${g.slug}`}>For {g.toName}</Link>:{" "}
                      {g.status === "sailing" ? (g.holderId ? `stop ${g.stops} of ${g.stopsTarget}` : "waiting at sea for the next lit island") : "home!"}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : (
            <LightIsland onJoined={hello} />
          )}

          {st.sailors > 0 && (
            <div className={`card-dark ${s.panel} ${s.sailors}`}>
              <h2 className={s.ph}>About the Night Sailors</h2>
              <p className="muted" style={{ margin: 0, fontSize: ".95rem" }}>
                {st.sailors} winter spirits live on this sea: Frost Lantern, the Ferryman of Snow, Old Tide, Ember of the North and their friends. They are
                part of the game, not people, and every island, wish and gift of theirs wears a <b>spirit</b> stamp. They launch, carry and bless gifts so
                the sea never sleeps, and always step aside for you: a gift about to reach a sailor goes to a real islander lit just beyond it.
              </p>
            </div>
          )}

          <div className={`card-dark ${s.panel}`}>
            <h2 className={s.ph}>Lantern keepers</h2>
            {snap.leaders.length === 0 ? (
              <p className="muted" style={{ margin: 0 }}>
                Renown comes from giving, not keeping. +1 for each of your wishes that reaches home, +3 for a Kula moment, +5 when a gift you launched arrives.
              </p>
            ) : (
              <ol className={s.leaders}>
                {snap.leaders.map((l, i) => (
                  <li key={i}>
                    <span className={s.rank}>{i + 1}</span>
                    <span className={s.lname}>{l.name}</span>
                    <span className={s.lcountry}>{l.country}</span>
                    <b>{l.renown}</b>
                  </li>
                ))}
              </ol>
            )}
          </div>

          <details className={`card-dark ${s.panel}`}>
            <summary className={s.summary}>How the Global Ring works</summary>
            <ul className={s.rules}>
              <li>Each gift makes twelve stops around the world, like the Twelve Days of Christmas.</li>
              <li>Red ribbons sail clockwise, gold counterclockwise.</li>
              <li>Each holder has ten minutes to add a wish. Islands that are dark are skipped.</li>
              <li>A gift that has made eight stops and finds no new island lit comes home with what it has. One that hasn't waits at sea, for up to twelve hours.</li>
              <li>The Night Sailors are spirits of the sea, not players. Their own gifts take shorter crossings, and they never count as islands lit or as countries.</li>
            </ul>
          </details>
        </aside>
      </div>

      <div className={s.ticker} aria-label="Latest wishes">
        {ticker.length === 0 ? (
          <p className={s.tickerEmpty}>Wishes appear here as they're tied on.</p>
        ) : (
          <div className={s.track} style={{ animationDuration: `${Math.max(30, ticker.length * 9)}s` }}>
            {[...ticker, ...ticker].map((w, i) => (
              <span key={i} className={s.tick} aria-hidden={i >= ticker.length}>
                <span className="stamp" style={{ color: w.ribbon === "red" ? "#e0606a" : "var(--gold)" }}>
                  {countryStamp(w.countryCode, false, w.spirit)}
                </span>
                <span className="hand">“{w.text}”</span>
                <span className={s.tickBy}>
                  {w.islandName} → {w.toName}
                </span>
              </span>
            ))}
          </div>
        )}
      </div>
      <Toasts toasts={toasts} dismiss={dismiss} />
    </div>
  );
}

function mergeTicker(live: TickerWish[], server: TickerWish[]) {
  const seen = new Set<string>();
  return [...live, ...server].filter((w) => {
    const k = w.islandName + w.text;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

function LightIsland({ onJoined }: { onJoined: () => void }) {
  const [name, setN] = useState(getName());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      setName(name);
      await api.joinGlobal(name.trim());
      sfx.chime();
      onJoined();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <form className={`paper ${s.light}`} onSubmit={submit}>
      <h2 className={s.lightH}>Light your island</h2>
      <p className="on-paper-muted" style={{ margin: 0 }}>
        Join the ring to carry gifts and add wishes. No account: we label your island with the country your connection comes from.
      </p>
      <div className="field">
        <label htmlFor="island-name">Your name</label>
        <input id="island-name" className="input" value={name} maxLength={24} onChange={(e) => setN(e.target.value)} placeholder="First name is fine" autoComplete="given-name" />
      </div>
      {error && (
        <p role="alert" style={{ margin: 0, color: "var(--red-deep)", fontWeight: 600 }}>
          {error}
        </p>
      )}
      <button className="btn btn-ribbon" disabled={busy || !name.trim()}>
        {busy ? "Lighting the lantern…" : "Light my island"}
      </button>
    </form>
  );
}
