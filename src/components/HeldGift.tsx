import { useEffect, useRef, useState, type FormEvent } from "react";
import gsap from "gsap";
import type { GiftView } from "../../shared/types.ts";
import { LIMITS } from "../../shared/types.ts";
import { api } from "../lib/api.ts";
import { sfx, haptic, reducedMotion } from "../lib/sound.ts";
import { GiftGlyph } from "./art.tsx";
import { WishTag } from "./WishTag.tsx";
import s from "./HeldGift.module.css";

const SPARKS = [
  "May your year be full of warm kitchens.",
  "I hope someone saves you the best seat.",
  "Wishing you a winter of good news.",
  "May your journeys always lead home.",
  "Sending light from my window to yours.",
];

interface Props {
  gift: GiftView;
  serverNow: () => number;
  ringKind: "global" | "family";
}

/** A gift has reached your shore: read its tags, add yours, pass it on. */
export function HeldGift({ gift, serverNow, ringKind }: Props) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const card = useRef<HTMLFormElement>(null);
  const inputId = `wish-${gift.id}`;

  useEffect(() => {
    if (!reducedMotion()) gsap.fromTo(card.current, { y: 60, rotate: -2, opacity: 0 }, { y: 0, rotate: 0, opacity: 1, duration: 0.7, ease: "back.out(1.4)" });
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      await api.wish(gift.id, text.trim());
      sfx.sail();
      haptic(30);
      if (!reducedMotion() && card.current) {
        await gsap.to(card.current, { x: gift.ribbon === "red" ? 420 : -420, y: -40, rotate: gift.ribbon === "red" ? 8 : -8, opacity: 0, duration: 0.7, ease: "power2.in" });
      }
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  const stopNo = gift.stops;
  const journey = ringKind === "global" ? `Stop ${stopNo} of ${gift.stopsTarget}` : `Stop ${stopNo}, once around the table`;
  const earlier = gift.wishes ?? [];

  return (
    <form ref={card} className={`paper ${s.card}`} onSubmit={submit} aria-labelledby={`held-${gift.id}`}>
      <FrostTimer gift={gift} serverNow={serverNow} />
      <div className={s.head}>
        <svg viewBox="-30 -46 60 52" width="64" height="56" aria-hidden="true" className={s.glyph}>
          <GiftGlyph ribbon={gift.ribbon} size={1.3} />
        </svg>
        <div>
          <p className="eyebrow" style={{ color: "var(--red-deep)", margin: 0 }}>
            {journey}
          </p>
          <h3 id={`held-${gift.id}`} className={s.title}>
            A gift for {gift.toName} has reached your shore
          </h3>
          <p className={s.sub}>
            Wrapped by {gift.fromName}, sailing {gift.ribbon === "red" ? "clockwise on a red ribbon" : "counterclockwise on a gold ribbon"}. You can't
            keep it, but you can add a wish.
          </p>
        </div>
      </div>

      {earlier.length > 0 && (
        <div className={s.earlier} aria-label="Tags already on this gift">
          {earlier.map((w, i) => (
            <WishTag key={i} wish={w} small rot={i % 2 ? 2 : -2} />
          ))}
        </div>
      )}

      <div className={s.write}>
        <label htmlFor={inputId} className="label">
          Your wish for {gift.toName}
        </label>
        <div className={`tag ${s.tagInput}`}>
          <textarea
            id={inputId}
            className={s.textarea}
            maxLength={LIMITS.wish}
            rows={3}
            value={text}
            placeholder="Write something kind…"
            onChange={(e) => setText(e.target.value)}
            disabled={busy}
          />
          <span className={s.count} aria-hidden="true">
            {LIMITS.wish - text.length}
          </span>
        </div>
        <div className={s.sparks} aria-label="Need a spark?">
          {SPARKS.slice(0, 3).map((sp) => (
            <button key={sp} type="button" className={s.spark} onClick={() => setText(sp)} disabled={busy}>
              {sp}
            </button>
          ))}
        </div>
        {error && (
          <p className={s.error} role="alert">
            {error}
          </p>
        )}
        <button className={`btn ${gift.ribbon === "red" ? "btn-ribbon" : "btn-gold"} btn-big`} disabled={busy || !text.trim()}>
          {busy ? "Tying it on…" : "Tie on my wish & pass it on"}
        </button>
      </div>
    </form>
  );
}

/** The deadline as a strip of light that slowly frosts over. */
export function FrostTimer({ gift, serverNow }: { gift: GiftView; serverNow: () => number }) {
  const bar = useRef<HTMLDivElement>(null);
  const frost = useRef<HTMLDivElement>(null);
  const label = useRef<HTMLSpanElement>(null);
  const [sr, setSr] = useState("");
  useEffect(() => {
    let lastSr = "";
    const tick = () => {
      const now = serverNow();
      const total = gift.deadlineAt - gift.landedAt;
      const left = Math.max(0, gift.deadlineAt - now);
      const frac = Math.max(0, Math.min(1, left / total));
      if (bar.current) bar.current.style.transform = `scaleX(${frac})`;
      if (frost.current) frost.current.style.opacity = String(Math.min(0.95, (1 - frac) ** 1.4));
      const secs = Math.ceil(left / 1000);
      const txt = secs >= 120 ? `${Math.ceil(secs / 60)} min` : `${secs}s`;
      if (label.current && label.current.textContent !== txt) label.current.textContent = txt;
      const srTxt = secs > 60 ? `${Math.ceil(secs / 60)} minutes left` : secs > 10 ? `${Math.ceil(secs / 10) * 10} seconds left` : "A few seconds left";
      if (srTxt !== lastSr) {
        lastSr = srTxt;
        setSr(srTxt);
      }
    };
    tick();
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, [gift.deadlineAt, gift.landedAt, serverNow]);
  return (
    <>
      <div className={s.frostOverlay} ref={frost} aria-hidden="true" />
      <div className={s.timer}>
        <div className={s.track}>
          <div ref={bar} className={s.fill} />
        </div>
        <span ref={label} className={s.time} aria-hidden="true" />
        <span className="sr-only" aria-live="polite">
          {sr}
        </span>
      </div>
    </>
  );
}
