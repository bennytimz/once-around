import { Link } from "../lib/router.tsx";
import { toggleSound, useMuted } from "../lib/sound.ts";
import type { SeaStatus } from "../lib/useRing.ts";
import s from "./Chrome.module.css";

export function Logo({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <path d="M4 46 Q16 38 32 46 T60 46 V60 H4 Z" fill="#1F4B73" />
      <path d="M4 46 Q16 38 32 46 T60 46" fill="none" stroke="#DCE8F0" strokeOpacity=".5" strokeWidth="2" />
      <rect x="18" y="22" width="28" height="22" fill="#2C5A4C" />
      <rect x="16" y="17" width="32" height="7" fill="#2C5A4C" />
      <rect x="29" y="17" width="6" height="27" fill="#C8323C" />
      <rect x="18" y="30" width="28" height="5" fill="#C8323C" />
      <path d="M32 17 C20 4 14 18 32 17 Z M32 17 C44 4 50 18 32 17 Z" fill="#C8323C" />
    </svg>
  );
}

export function TopBar({ status, right }: { status?: SeaStatus; right?: React.ReactNode }) {
  return (
    <header className={s.bar}>
      <Link href="/" className={s.brand} aria-label="Once Around, home">
        <Logo />
        <span className={s.word}>Once Around</span>
      </Link>
      <div className={s.right}>
        {status && status !== "live" && <SeaStatusPill status={status} />}
        {right}
        <SoundToggle />
      </div>
    </header>
  );
}

export function SeaStatusPill({ status }: { status: SeaStatus }) {
  return (
    <span className={s.pill} role="status" aria-live="polite">
      <span className={s.dot} aria-hidden="true" />
      {status === "connecting" ? "Setting sail…" : "Reconnecting to the sea…"}
    </span>
  );
}

export function SoundToggle() {
  const muted = useMuted();
  return (
    <button type="button" className={s.sound} onClick={toggleSound} aria-pressed={!muted} aria-label={muted ? "Turn sound on" : "Turn sound off"}>
      <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 3 C8 3 6 6 6 10 V14 L4 17 H20 L18 14 V10 C18 6 16 3 12 3 Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
        <circle cx="12" cy="20" r="1.8" fill="currentColor" />
        {muted && <path d="M3 3 L21 21" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />}
      </svg>
    </button>
  );
}

export function Footer() {
  return (
    <footer className={s.footer}>
      <nav aria-label="About" className={s.footNav}>
        <Link href="/kula">About the Kula Ring</Link>
        <Link href="/how-it-works">How it works</Link>
        <a href="https://github.com/Bennytimz/once-around" rel="noopener">
          Source
        </a>
      </nav>
      <p className={s.credit}>
        Inspired by the Kula Ring of the Massim islands, Papua New Guinea. Made by Ayomide Oluwadare on Netlify Server.
      </p>
    </footer>
  );
}
