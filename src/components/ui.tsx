import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { reducedMotion } from "../lib/sound.ts";
import type { SeaMood } from "./SeaCanvas.tsx";
import s from "./ui.module.css";

/** Accessible modal on the native <dialog> element: focus is trapped and Esc closes. */
export function Modal({ open, onClose, label, children, wide }: { open: boolean; onClose: () => void; label: string; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    if (open && !d.open) {
      d.showModal();
      if (!reducedMotion())
        d.animate([{ transform: "translateY(40px)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 400, easing: "cubic-bezier(.34,1.56,.64,1)" });
    } else if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      className={`${s.dialog} ${wide ? s.wide : ""}`}
      aria-label={label}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      {open && (
        <div className={s.dialogInner}>
          <button type="button" className={s.close} onClick={onClose} aria-label="Close">
            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
              <path d="M3 3 L15 15 M15 3 L3 15" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
            </svg>
          </button>
          {children}
        </div>
      )}
    </dialog>
  );
}

/** Re-render every `ms` milliseconds (for timers and landings). */
export function useNow(ms = 500) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

/** A paper toast, stacked bottom-left. */
export interface Toast {
  id: number;
  text: ReactNode;
  tone?: "warm" | "kula" | "quiet";
  action?: { label: string; run: () => void };
}

export function useToasts() {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const idRef = useRef(1);
  const push = (t: Omit<Toast, "id">, ttl = 6000) => {
    const id = idRef.current++;
    setToasts((v) => [...v.slice(-3), { ...t, id }]);
    if (ttl > 0) setTimeout(() => setToasts((v) => v.filter((x) => x.id !== id)), ttl);
  };
  const dismiss = (id: number) => setToasts((v) => v.filter((x) => x.id !== id));
  return { toasts, push, dismiss };
}

export function Toasts({ toasts, dismiss }: { toasts: Toast[]; dismiss: (id: number) => void }) {
  return (
    <div className={s.toasts} role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`paper ${s.toast} ${t.tone ? s[t.tone] : ""}`}>
          <div>{t.text}</div>
          <div className={s.toastActions}>
            {t.action && (
              <button
                type="button"
                className="btn btn-ribbon btn-small"
                onClick={() => {
                  t.action!.run();
                  dismiss(t.id);
                }}
              >
                {t.action.label}
              </button>
            )}
            <button type="button" className={s.toastX} onClick={() => dismiss(t.id)} aria-label="Dismiss">
              ×
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

// ---------- the shared sea ----------

export interface SeaSettings {
  horizon: number;
  mood: SeaMood;
  snow: boolean;
}

export const SeaContext = createContext<(s: Partial<SeaSettings>) => void>(() => {});

/** Pages call this to set the backdrop: one canvas lives for the whole app. */
export function useSea(settings: Partial<SeaSettings>) {
  const set = useContext(SeaContext);
  const key = JSON.stringify(settings);
  useEffect(() => {
    set(JSON.parse(key));
  }, [key, set]);
}

export function Loading({ text = "The sea is calm tonight…" }: { text?: string }) {
  return (
    <div className={s.loading} role="status">
      <svg width="64" height="40" viewBox="-34 -46 68 60" aria-hidden="true" className={s.loadingBoat}>
        <path d="M-30 0 Q0 18 30 0 L24 0 Q0 9 -24 0 Z" fill="#5B3A29" />
        <rect x="-12" y="-18" width="24" height="18" fill="#2C5A4C" />
        <rect x="-3" y="-18" width="6" height="18" fill="#C8323C" />
        <line x1="18" y1="0" x2="18" y2="-30" stroke="#3B2A20" strokeWidth="1.6" />
        <rect x="14.5" y="-37" width="7" height="9" rx="1.5" fill="#F4B860" />
      </svg>
      <p>{text}</p>
    </div>
  );
}
