import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import QRCode from "qrcode";
import type { GiftView, Journey, RingEvent } from "../../shared/types.ts";
import { api, ApiError } from "../lib/api.ts";
import { getName, setName } from "../lib/identity.ts";
import { Link, useTitle } from "../lib/router.tsx";
import { haptic, sfx } from "../lib/sound.ts";
import { useRing, useRingEvent } from "../lib/useRing.ts";
import { TopBar } from "../components/Chrome.tsx";
import { RingScene, type KulaBurst } from "../components/RingScene.tsx";
import { HeldGift } from "../components/HeldGift.tsx";
import { LaunchFlow } from "../components/LaunchFlow.tsx";
import { Unwrap } from "../components/Unwrap.tsx";
import { Loading, Modal, Toasts, useNow, useSea, useToasts } from "../components/ui.tsx";
import { GiftGlyph } from "../components/art.tsx";
import s from "./FamilyRoom.module.css";

interface Seat {
  ringId: string;
  you: string | null;
  host: boolean;
}

export default function FamilyRoom({ code }: { code: string }) {
  useTitle(`Family Ring ${code} · Once Around`);
  useSea({ horizon: 0.16, mood: "night", snow: true });
  const [seat, setSeat] = useState<Seat | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    api
      .family(code)
      .then((r) => setSeat({ ringId: r.ringId, you: r.you, host: r.host }))
      .catch((e: ApiError) => (e.status === 404 ? setMissing(true) : setTimeout(() => location.reload(), 3000)));
  }, [code]);

  if (missing)
    return (
      <>
        <TopBar />
        <main className="page" style={{ padding: "4rem 0", textAlign: "center" }}>
          <h1>No table called {code}</h1>
          <p className="muted">It may have finished, or a letter slipped. Tables stay open for a day and a half after their last gift.</p>
          <Link href="/family" className="btn btn-ribbon">
            Start or join a table
          </Link>
        </main>
      </>
    );
  if (!seat) return <Loading text="Finding your table…" />;
  return <Room code={code} seat={seat} onJoined={(you, host) => setSeat({ ...seat, you, host })} />;
}

function Room({ code, seat, onJoined }: { code: string; seat: Seat; onJoined: (you: string, host: boolean) => void }) {
  const ring = useRing(seat.ringId);
  const { snap, status, serverNow, hello } = ring;
  const now = useNow(400);
  const { toasts, push, dismiss } = useToasts();
  const [kulas, setKulas] = useState<KulaBurst[]>([]);
  const [launching, setLaunching] = useState(false);
  const [peek, setPeek] = useState<Journey | null>(null);
  const [feed, setFeed] = useState<{ id: number; text: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const you = snap?.you ?? seat.you;
  const isHost = !!snap && !!you && snap.ring.hostIslandId === you;

  const log = useCallback((text: string) => setFeed((f) => [{ id: Date.now() + Math.random(), text }, ...f].slice(0, 6)), []);

  const openJourney = useCallback(async (slug: string) => {
    try {
      setPeek(await api.journey(slug));
    } catch (e) {
      push({ text: (e as Error).message, tone: "quiet" });
    }
  }, [push]);

  useRingEvent(ring, (ev: RingEvent) => {
    const sn = snap;
    switch (ev.kind) {
      case "kula":
        setKulas((k) => [...k, { key: `${ev.redId}:${ev.goldId}`, islandId: ev.islandId }]);
        sfx.kula();
        haptic([20, 40, 20, 40, 60]);
        push({ text: <><b>A Kula moment</b> at {ev.islandName}'s island! A red and a gold gift met. +3 renown.</>, tone: "kula" });
        log(`Kula moment at ${ev.islandName}`);
        break;
      case "land":
        if (ev.islandId === you) {
          sfx.chime();
          haptic([40, 60, 40]);
        }
        break;
      case "wish":
        log(`${ev.islandName} tied on a wish for ${ev.toName}`);
        break;
      case "drift":
        log(`The gift drifted on past ${ev.islandName}`);
        break;
      case "launch":
        sfx.sail();
        log(`${ev.fromName} wrapped a gift for ${ev.toName}`);
        break;
      case "join":
        log(`${ev.islandName} ${ev.isElf ? "(an elf) " : ""}sat down at the table`);
        break;
      case "arrive":
        sfx.bell();
        log(`A gift for ${ev.toName} came home`);
        if (ev.toId && ev.toId === you) {
          sfx.chime();
          haptic([60, 80, 60]);
          push(
            {
              text: (
                <>
                  <b>A gift came home to you</b>, with {ev.wishCount} {ev.wishCount === 1 ? "wish" : "wishes"}.{" "}
                  {isHost ? "Unwrap it together, or peek now." : "Save it for the finale, or peek now."}
                </>
              ),
              tone: "warm",
              action: { label: "Unwrap", run: () => openJourney(ev.slug) },
            },
            12000,
          );
        }
        break;
      case "finale":
        if (sn && sn.ring.kind === "family") sfx.bell();
        break;
    }
  });

  if (!snap) return <Loading text={status === "reconnecting" ? "Reconnecting to the sea…" : "Setting the table…"} />;

  if (!you) return <JoinTable code={code} onJoined={(id, host) => { onJoined(id, host); hello(); }} status={status} />;

  const me = snap.islands.find((i) => i.id === you);
  const members = snap.islands.filter((i) => i.id !== you);
  void now; // re-render on a timer so gifts appear the moment they land
  const held = snap.gifts.filter((g) => g.status === "sailing" && g.holderId === you && serverNow() >= g.landedAt - 200);
  const incoming = snap.gifts.filter((g) => g.status === "sailing" && g.holderId === you && !held.includes(g));
  const mine = snap.gifts.filter((g) => g.fromId === you);
  const forMe = snap.gifts.filter((g) => g.toId === you && g.status !== "sailing");
  const arrivedCount = snap.gifts.filter((g) => g.status !== "sailing").length;
  const sailingCount = snap.gifts.filter((g) => g.status === "sailing").length;
  const humans = snap.islands.filter((i) => !i.isElf).length;

  const act = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await fn();
      sfx.tap();
    } catch (e) {
      push({ text: (e as Error).message, tone: "quiet" });
    } finally {
      setBusy(false);
    }
  };

  if (snap.ring.phase === "finale" && snap.ring.finale) {
    return (
      <Finale
        code={code}
        isHost={isHost}
        giftId={snap.ring.finale.order[snap.ring.finale.index]}
        index={snap.ring.finale.index}
        total={snap.ring.finale.order.length}
        gifts={snap.gifts}
        status={status}
      />
    );
  }

  return (
    <div className={`${s.room} ${isHost ? s.hostRoom : s.playerRoom}`}>
      <TopBar
        status={status}
        right={
          <span className={s.codeChip} aria-label={`Table code ${code.split("").join(" ")}`}>
            {code}
          </span>
        }
      />
      <div className={s.layout}>
        <section className={s.sceneArea} aria-label="The table">
          <RingScene
            snap={snap}
            serverNow={serverNow}
            kulas={kulas}
            onKulaDone={(k) => setKulas((v) => v.filter((x) => x.key !== k))}
            compact={!isHost}
            label={`The table: ${snap.islands.map((i) => i.name).join(", ")}.`}
          />
          <div className={s.legend} aria-hidden="true">
            <span className={s.legRed}>red sails clockwise</span>
            <span className={s.legGold}>gold sails counterclockwise</span>
          </div>
          {snap.islands.length < 2 && (
            <div className={s.empty}>
              <p className="display">The table is set.</p>
              <p className="muted">Scan the code to join, or practise with the elves.</p>
            </div>
          )}
        </section>

        <aside className={s.side}>
          {held.map((g) => (
            <HeldGift key={g.id + g.stops} gift={g} serverNow={serverNow} ringKind="family" />
          ))}
          {incoming.length > 0 && held.length === 0 && (
            <div className={`card-dark ${s.panel} ${s.incoming}`} role="status">
              <svg viewBox="-20 -32 40 36" width="36" height="32" aria-hidden="true">
                <GiftGlyph ribbon={incoming[0].ribbon} />
              </svg>
              A gift is sailing to you…
            </div>
          )}

          {isHost && <JoinCard code={code} />}

          <div className={`card-dark ${s.panel}`}>
            <h2 className={s.ph}>{me ? `${me.name}'s place` : "Your place"}</h2>
            <div className={s.actions}>
              <button type="button" className="btn btn-ribbon btn-big" onClick={() => setLaunching(true)} disabled={members.length === 0}>
                Wrap a gift
              </button>
              {isHost && !snap.ring.hasElves && (
                <button type="button" className="btn btn-pine" disabled={busy} onClick={() => act(() => api.elves(code))}>
                  Practice with the elves
                </button>
              )}
              {isHost && (
                <button
                  type="button"
                  className="btn btn-gold"
                  disabled={busy || arrivedCount === 0}
                  onClick={() => act(() => api.finale(code, "start"))}
                  title={arrivedCount === 0 ? "Once a gift comes home you can unwrap together" : undefined}
                >
                  Unwrap together{arrivedCount > 0 ? ` (${arrivedCount})` : ""}
                </button>
              )}
            </div>
            <p className={s.stat}>
              {humans} at the table{snap.ring.hasElves ? " + 4 elves" : ""} · {sailingCount} at sea · {arrivedCount} home
            </p>
            {mine.length > 0 && (
              <ul className={s.list} aria-label="Gifts you wrapped">
                {mine.map((g) => (
                  <li key={g.id}>
                    <svg viewBox="-20 -32 40 36" width="26" height="24" aria-hidden="true">
                      <GiftGlyph ribbon={g.ribbon} />
                    </svg>
                    For {g.toName}:{" "}
                    {g.status === "sailing" ? `at sea, ${g.wishCount} ${g.wishCount === 1 ? "tag" : "tags"}` : g.status === "arrived" ? "home!" : "waiting for Christmas"}
                  </li>
                ))}
              </ul>
            )}
            {forMe.length > 0 && (
              <div className={s.forMe}>
                <p className={s.ph2}>Came home to you</p>
                {forMe.map((g) => (
                  <button key={g.id} type="button" className="btn btn-small" onClick={() => openJourney(g.slug)}>
                    From {g.fromName} · {g.wishCount} wishes
                  </button>
                ))}
              </div>
            )}
          </div>

          {feed.length > 0 && (
            <ol className={s.feed} aria-label="What's happening">
              {feed.map((f) => (
                <li key={f.id}>{f.text}</li>
              ))}
            </ol>
          )}
          {!isHost && <HowToPlay />}
        </aside>
      </div>

      <Modal open={launching} onClose={() => setLaunching(false)} label="Wrap a gift">
        {launching && (
          <LaunchFlow
            ringId={snap.ring.id}
            ringKind="family"
            members={members}
            onCancel={() => setLaunching(false)}
            onLaunched={(r) => {
              setLaunching(false);
              push({ text: <>Your {r.ribbon} gift for <b>{r.toName}</b> has set sail.</>, tone: "warm" });
            }}
          />
        )}
      </Modal>
      <Modal open={!!peek} onClose={() => setPeek(null)} label="Unwrap your gift" wide>
        {peek && <Unwrap journey={peek} />}
      </Modal>
      <Toasts toasts={toasts} dismiss={dismiss} />
    </div>
  );
}

function JoinTable({ code, onJoined, status }: { code: string; onJoined: (id: string, host: boolean) => void; status: string }) {
  const [name, setN] = useState(getName());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      setName(name);
      const r = await api.joinFamily(code, name.trim());
      sfx.chime();
      onJoined(r.islandId, r.host);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };
  return (
    <>
      <TopBar status={status as never} />
      <main className="page" style={{ display: "grid", placeItems: "center", padding: "3rem 0" }}>
        <form className={`paper ${s.joinCard}`} onSubmit={submit}>
          <p className="eyebrow" style={{ color: "var(--red-deep)" }}>
            Table {code}
          </p>
          <h1 className={s.joinH}>Take a seat at the table</h1>
          <p className="on-paper-muted">Your little island lights up on the big screen. Gifts will sail to you; add a wish and pass them on.</p>
          <div className="field">
            <label htmlFor="seat-name">Your name</label>
            <input id="seat-name" className="input" value={name} maxLength={24} onChange={(e) => setN(e.target.value)} placeholder="Tobi" autoComplete="given-name" autoFocus />
          </div>
          {error && (
            <p role="alert" style={{ color: "var(--red-deep)", margin: 0, fontWeight: 600 }}>
              {error}
            </p>
          )}
          <button className="btn btn-ribbon btn-big" disabled={busy || !name.trim()}>
            {busy ? "Lighting your window…" : "Join the ring"}
          </button>
        </form>
      </main>
    </>
  );
}

function JoinCard({ code }: { code: string }) {
  const url = `${location.origin}/family/${code}`;
  const [qr, setQr] = useState<string | null>(null);
  useEffect(() => {
    QRCode.toString(url, { type: "svg", margin: 1, color: { dark: "#2A211C", light: "#F5EDE0" }, errorCorrectionLevel: "M" }).then(setQr);
  }, [url]);
  return (
    <div className={`paper ${s.joinCardSmall}`}>
      <div className={s.qr} aria-hidden="true" dangerouslySetInnerHTML={qr ? { __html: qr } : undefined} />
      <div>
        <p className="label">Scan to join, or go to</p>
        <p className={s.url}>{url.replace(/^https?:\/\//, "")}</p>
        <p className="label" style={{ marginTop: ".6rem" }}>
          Table code
        </p>
        <p className={s.bigCode}>{code}</p>
      </div>
    </div>
  );
}

function HowToPlay() {
  return (
    <details className={`card-dark ${s.panel} ${s.how}`}>
      <summary>How to play</summary>
      <ol>
        <li>Wrap a gift for someone at the table and write the first wish.</li>
        <li>Red gifts sail clockwise, gold ones counterclockwise.</li>
        <li>When a gift reaches you, add a wish within 45 seconds and pass it on. You can't keep it!</li>
        <li>Once it's been all the way around, it comes home. Then the host unwraps everything together.</li>
      </ol>
    </details>
  );
}

function Finale({ code, isHost, giftId, index, total, gifts, status }: { code: string; isHost: boolean; giftId: string; index: number; total: number; gifts: GiftView[]; status: string }) {
  const gift = gifts.find((g) => g.id === giftId);
  const [journey, setJourney] = useState<Journey | null>(null);
  const [busy, setBusy] = useState(false);
  useSea({ horizon: 0.62, mood: "night", snow: true });
  useEffect(() => {
    setJourney(null);
    if (gift) api.journey(gift.slug).then(setJourney).catch(() => setJourney(null));
  }, [gift?.slug]);
  const step = async (action: "next" | "prev" | "end") => {
    setBusy(true);
    try {
      await api.finale(code, action);
    } finally {
      setBusy(false);
    }
  };
  const controls = useMemo(
    () =>
      isHost ? (
        <div className={s.finaleControls}>
          <button type="button" className="btn btn-small btn-ghost" onClick={() => step("prev")} disabled={busy || index === 0}>
            Previous gift
          </button>
          <span className={s.finaleCount}>
            Gift {index + 1} of {total}
          </span>
          {index < total - 1 ? (
            <button type="button" className="btn btn-gold" onClick={() => step("next")} disabled={busy}>
              Next gift
            </button>
          ) : (
            <button type="button" className="btn btn-pine" onClick={() => step("end")} disabled={busy}>
              Back to the table
            </button>
          )}
        </div>
      ) : null,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isHost, busy, index, total],
  );

  return (
    <div className={s.finale}>
      <TopBar status={status as never} right={<span className={s.codeChip}>{code}</span>} />
      <main className={`page ${s.finaleMain}`}>
        {!isHost && (
          <div className={`paper ${s.lookUp}`} role="status">
            <p className="display" style={{ fontSize: "1.6rem" }}>
              Look up at the big screen!
            </p>
            <p className="on-paper-muted" style={{ margin: 0 }}>
              Unwrapping {gift ? `${gift.toName}'s gift from ${gift.fromName}` : "a gift"} ({index + 1} of {total}).
            </p>
          </div>
        )}
        {journey ? <Unwrap key={journey.id} journey={journey} theatre={isHost} autoStart={isHost} /> : <Loading text="Bringing the next gift to the table…" />}
        {isHost && controls}
      </main>
    </div>
  );
}
