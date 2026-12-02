import { useEffect, useId, useRef, useState } from "react";
import gsap from "gsap";
import type { Delivery, IslandView, Ribbon } from "../../shared/types.ts";
import { LIMITS } from "../../shared/types.ts";
import { api } from "../lib/api.ts";
import { haptic, reducedMotion, sfx } from "../lib/sound.ts";
import { RIBBON } from "./art.tsx";
import s from "./LaunchFlow.module.css";

interface Props {
  ringId: string;
  ringKind: "global" | "family";
  /** Family: everyone at the table except you. */
  members?: IslandView[];
  defaultToName?: string;
  onLaunched: (r: { slug: string; toName: string; ribbon: Ribbon }) => void;
  onCancel?: () => void;
}

function christmasAvailable(now = Date.now()) {
  const d = new Date(now);
  return d < new Date(d.getFullYear(), 11, 25);
}

export function LaunchFlow({ ringId, ringKind, members = [], defaultToName = "", onLaunched, onCancel }: Props) {
  const [step, setStep] = useState(0);
  const [ribbon, setRibbon] = useState<Ribbon>("red");
  const [toName, setToName] = useState(defaultToName);
  const [toId, setToId] = useState<string | null>(null);
  const [wish, setWish] = useState("");
  const [note, setNote] = useState("");
  const [deliver, setDeliver] = useState<Delivery>("asap");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [wrapping, setWrapping] = useState(false);
  const id = useId();
  const panel = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  const recipient = ringKind === "family" ? (members.find((m) => m.id === toId)?.name ?? "") : toName.trim();
  const canNext = [!!recipient, !!wish.trim(), true][step];

  useEffect(() => {
    heading.current?.focus();
    if (!reducedMotion() && panel.current) gsap.fromTo(panel.current, { x: 30, opacity: 0 }, { x: 0, opacity: 1, duration: 0.45, ease: "power2.out" });
  }, [step]);

  const go = (d: number) => {
    sfx.tap();
    setError(null);
    setStep((v) => Math.max(0, Math.min(2, v + d)));
  };

  const launch = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await api.launch({
        ringId,
        ribbon,
        toName: ringKind === "global" ? toName.trim() : undefined,
        toIslandId: ringKind === "family" ? (toId ?? undefined) : undefined,
        wish: wish.trim(),
        note: note.trim() || undefined,
        deliver,
      });
      setWrapping(true);
      haptic([20, 40, 20]);
      setTimeout(() => onLaunched({ slug: res.slug, toName: recipient, ribbon }), reducedMotion() ? 300 : 3000);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  if (wrapping) return <WrapAnimation ribbon={ribbon} toName={recipient} />;

  const steps = ["Ribbon", "First tag", "Delivery"];
  return (
    <div className={`paper ${s.flow}`}>
      <ol className={s.steps} aria-label="Wrapping steps">
        {steps.map((label, i) => (
          <li key={label} className={i === step ? s.on : i < step ? s.done : ""} aria-current={i === step ? "step" : undefined}>
            <span>{i + 1}</span> {label}
          </li>
        ))}
      </ol>

      <div ref={panel} className={s.panel}>
        {step === 0 && (
          <>
            <h2 ref={heading} tabIndex={-1} className={s.h}>
              Choose a ribbon
            </h2>
            <div className={s.ribbons} role="radiogroup" aria-label="Ribbon colour">
              {(["red", "gold"] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  role="radio"
                  aria-checked={ribbon === r}
                  className={`${s.ribbonCard} ${ribbon === r ? s.picked : ""}`}
                  onClick={() => {
                    setRibbon(r);
                    sfx.tap();
                  }}
                >
                  <RibbonPreview ribbon={r} />
                  <strong>{r === "red" ? "Red ribbon" : "Gold ribbon"}</strong>
                  <span>{r === "red" ? "Sails clockwise, like the red shell necklaces" : "Sails counterclockwise, like the white armbands"}</span>
                </button>
              ))}
            </div>
            {ringKind === "family" ? (
              <fieldset className={s.people}>
                <legend className="label">Who is it for?</legend>
                {members.length === 0 && <p className="on-paper-muted">Nobody else is at the table yet. Share the code, or practise with the elves.</p>}
                <div className={s.chips}>
                  {members.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      className={`${s.chip} ${toId === m.id ? s.chipOn : ""}`}
                      aria-pressed={toId === m.id}
                      onClick={() => {
                        setToId(m.id);
                        sfx.tap();
                      }}
                    >
                      {m.name}
                      {m.isElf && <small> · elf</small>}
                    </button>
                  ))}
                </div>
              </fieldset>
            ) : (
              <div className="field">
                <label htmlFor={`${id}-to`}>Who is it for?</label>
                <input
                  id={`${id}-to`}
                  className="input"
                  value={toName}
                  maxLength={LIMITS.toName}
                  placeholder="Grandma Ada, my sister, Sam…"
                  onChange={(e) => setToName(e.target.value)}
                  autoComplete="off"
                />
                <p className={s.hint}>They don't need to be here. You'll get a link to send them when it comes home.</p>
              </div>
            )}
          </>
        )}

        {step === 1 && (
          <>
            <h2 ref={heading} tabIndex={-1} className={s.h}>
              Write the first tag
            </h2>
            <label htmlFor={`${id}-wish`} className="label">
              Your wish for {recipient}
            </label>
            <div className={`tag ${s.tagInput}`}>
              <textarea
                id={`${id}-wish`}
                className={s.textarea}
                rows={3}
                maxLength={LIMITS.wish}
                value={wish}
                placeholder={`Dear ${recipient}…`}
                onChange={(e) => setWish(e.target.value)}
              />
              <span className={s.count}>{LIMITS.wish - wish.length}</span>
            </div>
            <div className="field">
              <label htmlFor={`${id}-note`}>Tuck something inside (optional)</label>
              <textarea
                id={`${id}-note`}
                className="input"
                rows={2}
                maxLength={LIMITS.note}
                value={note}
                placeholder="I'm taking you to dinner. Or a wishlist link."
                onChange={(e) => setNote(e.target.value)}
              />
              <p className={s.hint}>Hidden from everyone on the way. {recipient || "They"} will see it last, inside the box.</p>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <h2 ref={heading} tabIndex={-1} className={s.h}>
              When should it arrive?
            </h2>
            <div className={s.deliver} role="radiogroup" aria-label="Delivery">
              <button type="button" role="radio" aria-checked={deliver === "asap"} className={`${s.option} ${deliver === "asap" ? s.picked : ""}`} onClick={() => setDeliver("asap")}>
                <strong>As soon as its journey ends</strong>
                <span>{ringKind === "global" ? "After up to twelve stops around the world." : "Once around the table, then straight home."}</span>
              </button>
              {christmasAvailable() && (
                <button
                  type="button"
                  role="radio"
                  aria-checked={deliver === "christmas"}
                  className={`${s.option} ${deliver === "christmas" ? s.picked : ""}`}
                  onClick={() => setDeliver("christmas")}
                >
                  <strong>On Christmas morning</strong>
                  <span>It waits, wrapped, until 25 December where they are.</span>
                </button>
              )}
            </div>
            <div className={s.summary}>
              <RibbonPreview ribbon={ribbon} small />
              <p>
                A <b>{ribbon}</b> ribbon gift for <b>{recipient}</b>, with your wish on the first tag
                {note.trim() ? " and a little something inside" : ""}.
              </p>
            </div>
          </>
        )}
      </div>

      {error && (
        <p className={s.error} role="alert">
          {error}
        </p>
      )}
      <div className={s.nav}>
        {step > 0 ? (
          <button type="button" className="btn btn-small" onClick={() => go(-1)} disabled={busy}>
            Back
          </button>
        ) : onCancel ? (
          <button type="button" className="btn btn-small" onClick={onCancel}>
            Cancel
          </button>
        ) : (
          <span />
        )}
        {step < 2 ? (
          <button type="button" className="btn btn-pine" onClick={() => go(1)} disabled={!canNext}>
            Next
          </button>
        ) : (
          <button type="button" className={`btn btn-big ${ribbon === "red" ? "btn-ribbon" : "btn-gold"}`} onClick={launch} disabled={busy}>
            {busy ? "Wrapping…" : "Wrap it & set sail"}
          </button>
        )}
      </div>
    </div>
  );
}

function RibbonPreview({ ribbon, small }: { ribbon: Ribbon; small?: boolean }) {
  const rib = RIBBON[ribbon];
  const paper = ribbon === "red" ? "#2C5A4C" : "#7C2731";
  return (
    <svg viewBox="0 0 120 100" width={small ? 64 : 110} height={small ? 54 : 92} aria-hidden="true">
      <path
        d={ribbon === "red" ? "M20 88 A48 20 0 1 1 100 88" : "M100 88 A48 20 0 1 1 20 88"}
        fill="none"
        stroke={rib}
        strokeWidth="2.5"
        strokeDasharray="5 5"
        markerEnd={`url(#arrow-${ribbon})`}
      />
      <defs>
        <marker id={`arrow-${ribbon}`} viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M0 0 L10 5 L0 10 Z" fill={rib} />
        </marker>
      </defs>
      <rect x="35" y="34" width="50" height="40" fill={paper} />
      <rect x="31" y="26" width="58" height="11" fill={paper} />
      <rect x="55" y="26" width="10" height="48" fill={rib} />
      <rect x="35" y="49" width="50" height="8" fill={rib} />
      <path d="M60 26 C40 6 30 28 60 26 Z M60 26 C80 6 90 28 60 26 Z" fill={rib} />
    </svg>
  );
}

/** Paper folds over the box, the ribbon ties itself, and the boat sails off. */
function WrapAnimation({ ribbon, toName }: { ribbon: Ribbon; toName: string }) {
  const root = useRef<SVGSVGElement>(null);
  const rib = RIBBON[ribbon];
  const paper = ribbon === "red" ? "#2C5A4C" : "#7C2731";
  useEffect(() => {
    if (reducedMotion()) return;
    const q = gsap.utils.selector(root.current);
    const tl = gsap.timeline();
    tl.from(q(".kraft"), { scale: 0.6, opacity: 0, transformOrigin: "50% 100%", duration: 0.35, ease: "back.out(2)" })
      .from(q(".sheet-l"), { scaleX: 0, transformOrigin: "0% 50%", duration: 0.35, ease: "power2.out" })
      .from(q(".sheet-r"), { scaleX: 0, transformOrigin: "100% 50%", duration: 0.35, ease: "power2.out" }, "<0.1")
      .from(q(".lid"), { y: -60, opacity: 0, duration: 0.35, ease: "bounce.out" })
      .add(() => sfx.tap())
      .fromTo(q(".rib"), { drawSVG: "50% 50%" }, { drawSVG: "0% 100%", duration: 0.45, ease: "power1.inOut", stagger: 0.1 })
      .from(q(".bow"), { scale: 0, rotate: -40, transformOrigin: "50% 100%", duration: 0.5, ease: "elastic.out(1, 0.45)" })
      .add(() => sfx.bell())
      .from(q(".tagg"), { rotate: 50, opacity: 0, transformOrigin: "0% 0%", duration: 0.6, ease: "elastic.out(1, 0.4)" }, "<")
      .from(q(".boat"), { x: -300, duration: 0.6, ease: "power2.out" }, "+=0.1")
      .to(q(".gift"), { y: 40, duration: 0.3, ease: "power2.in" })
      .add(() => sfx.sail())
      .to(q(".gift, .boat"), { x: 520, y: "+=20", rotate: 4, duration: 1.0, ease: "power2.in" }, "+=0.15");
    return () => {
      tl.kill();
    };
  }, []);
  return (
    <div className={s.wrapStage} role="status" aria-live="polite">
      <svg ref={root} viewBox="-200 -150 400 260" className={s.wrapSvg} aria-hidden="true">
        <g className="boat">
          <path d="M-110 70 Q0 130 110 70 L90 70 Q0 105 -90 70 Z" fill="#5B3A29" />
          <path d="M-118 66 Q0 124 118 66" stroke="#7A5038" strokeWidth="8" fill="none" strokeLinecap="round" />
          <line x1="80" y1="70" x2="80" y2="-50" stroke="#3B2A20" strokeWidth="4" />
          <circle cx="80" cy="-56" r="34" fill="url(#lgw)" />
          <rect x="71" y="-68" width="18" height="24" rx="4" fill="#F4B860" />
        </g>
        <defs>
          <radialGradient id="lgw">
            <stop offset="0" stopColor="#F4B860" stopOpacity=".8" />
            <stop offset="1" stopColor="#F4B860" stopOpacity="0" />
          </radialGradient>
        </defs>
        <g className="gift">
          <rect className="kraft" x="-60" y="-30" width="120" height="90" fill="#C49B6C" />
          <rect className="sheet-l" x="-60" y="-30" width="60" height="90" fill={paper} />
          <rect className="sheet-r" x="0" y="-30" width="60" height="90" fill={paper} />
          <rect className="lid" x="-68" y="-50" width="136" height="24" fill={paper} stroke="rgb(0 0 0 / .2)" />
          <path className="rib" d="M0 -50 V60" stroke={rib} strokeWidth="18" />
          <path className="rib" d="M-60 15 H60" stroke={rib} strokeWidth="14" />
          <g className="bow">
            <path d="M0 -50 C-50 -100 -66 -46 0 -50 Z M0 -50 C50 -100 66 -46 0 -50 Z" fill={rib} stroke="rgb(0 0 0 / .2)" />
            <circle cx="0" cy="-50" r="9" fill={rib} />
          </g>
          <g className="tagg">
            <line x1="8" y1="-46" x2="70" y2="-6" stroke="#F5EDE0" strokeWidth="2" />
            <path d="M64 -10 l64 8 l-6 34 l-64 -8 z" fill="#F5EDE0" />
            <text x="94" y="14" textAnchor="middle" fontFamily="var(--font-hand)" fontWeight="600" fontSize="16" fill="#2A211C" transform="rotate(7 94 10)">
              {toName.length > 9 ? toName.slice(0, 8) + "…" : toName}
            </text>
          </g>
        </g>
      </svg>
      <p className={s.wrapText}>Wrapped and away. Every island it passes will add a wish.</p>
    </div>
  );
}
