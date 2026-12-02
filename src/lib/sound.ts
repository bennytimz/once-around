// Every sound in Once Around is synthesised here with the Web Audio API.
// Muted until the visitor's first tap (autoplay rules); one global toggle.

import { useSyncExternalStore } from "react";

const PREF_KEY = "oa.sound";
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let ambience: { stop: () => void } | null = null;
let muted = true;
let userChose = localStorage.getItem(PREF_KEY); // "on" | "off" | null
const listeners = new Set<() => void>();

const emit = () => listeners.forEach((l) => l());

export const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function ensure(): AudioContext | null {
  if (ctx) return ctx;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -18;
  comp.ratio.value = 3;
  master = ctx.createGain();
  master.gain.value = 0;
  master.connect(comp).connect(ctx.destination);
  return ctx;
}

function setMuted(m: boolean) {
  muted = m;
  const c = ensure();
  if (c && master) {
    if (!m && c.state === "suspended") void c.resume();
    master.gain.setTargetAtTime(m ? 0 : 0.9, c.currentTime, 0.15);
    if (!m && !ambience) ambience = startAmbience(c, master);
    if (m && ambience) {
      const a = ambience;
      ambience = null;
      setTimeout(() => a.stop(), 600);
    }
  }
  emit();
}

export function toggleSound() {
  userChose = muted ? "on" : "off";
  localStorage.setItem(PREF_KEY, userChose);
  setMuted(!muted);
}

/** Unmute on the first tap anywhere, unless the visitor turned sound off before. */
export function armFirstTap() {
  const once = () => {
    window.removeEventListener("pointerdown", once);
    window.removeEventListener("keydown", once);
    if (userChose !== "off") setMuted(false);
  };
  window.addEventListener("pointerdown", once, { once: true });
  window.addEventListener("keydown", once, { once: true });
}

export function useMuted() {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => muted,
  );
}

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

/** A music-box tine: sine fundamental, a bright inharmonic partial, quick decay. */
function tine(c: AudioContext, out: AudioNode, midi: number, at: number, vel = 0.25, len = 1.6) {
  const f = hz(midi);
  const g = c.createGain();
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(vel, at + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0008, at + len);
  g.connect(out);
  for (const [mult, amp] of [
    [1, 1],
    [2.0, 0.28],
    [4.07, 0.12],
    [6.3, 0.05],
  ] as const) {
    const o = c.createOscillator();
    const og = c.createGain();
    o.type = "sine";
    o.frequency.value = f * mult;
    og.gain.value = amp;
    o.connect(og).connect(g);
    o.start(at);
    o.stop(at + len + 0.05);
  }
}

let noiseBuf: AudioBuffer | null = null;
function noise(c: AudioContext) {
  if (noiseBuf) return noiseBuf;
  noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return noiseBuf;
}

function play(fn: (c: AudioContext, out: AudioNode, t: number) => void) {
  if (muted || !ctx || !master) return;
  fn(ctx, master, ctx.currentTime + 0.01);
}

export const sfx = {
  /** A gift reaches you: rising music-box arpeggio. */
  chime: () =>
    play((c, out, t) => {
      [72, 76, 79, 84, 88].forEach((m, i) => tine(c, out, m, t + i * 0.11, 0.22));
    }),
  /** A small press: one soft tine. */
  tap: () => play((c, out, t) => tine(c, out, 84, t, 0.07, 0.5)),
  /** A wish tag lands. */
  tag: (i = 0) => play((c, out, t) => tine(c, out, [76, 79, 81, 84, 86, 88][i % 6], t, 0.12, 1.1)),
  /** Sleigh bells: bandpassed noise bursts with metallic partials. */
  bell: () =>
    play((c, out, t) => {
      for (let k = 0; k < 7; k++) {
        const at = t + k * 0.075 + Math.random() * 0.03;
        const src = c.createBufferSource();
        src.buffer = noise(c);
        const bp = c.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.value = 6500 + Math.random() * 2500;
        bp.Q.value = 6;
        const g = c.createGain();
        g.gain.setValueAtTime(0.0001, at);
        g.gain.exponentialRampToValueAtTime(0.16, at + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, at + 0.16);
        src.connect(bp).connect(g).connect(out);
        src.start(at, Math.random());
        src.stop(at + 0.2);
        for (const f of [2370, 3380, 4710]) {
          const o = c.createOscillator();
          const og = c.createGain();
          o.frequency.value = f * (0.98 + Math.random() * 0.04);
          og.gain.setValueAtTime(0.025, at);
          og.gain.exponentialRampToValueAtTime(0.0001, at + 0.22);
          o.connect(og).connect(out);
          o.start(at);
          o.stop(at + 0.25);
        }
      }
    }),
  /** The Kula moment: two chords that meet. */
  kula: () =>
    play((c, out, t) => {
      [67, 71, 74].forEach((m) => tine(c, out, m, t, 0.13, 2.2));
      [72, 76, 79, 84].forEach((m) => tine(c, out, m, t + 0.42, 0.15, 2.6));
      sfx.bell();
    }),
  /** Paper tearing for the unwrap. */
  tear: () =>
    play((c, out, t) => {
      const src = c.createBufferSource();
      src.buffer = noise(c);
      const hp = c.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 1800;
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      for (let i = 0; i < 14; i++) g.gain.setValueAtTime(0.05 + Math.random() * 0.12, t + i * 0.028);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
      src.connect(hp).connect(g).connect(out);
      src.start(t);
      src.stop(t + 0.5);
    }),
  /** A short whoosh as a boat sets sail. */
  sail: () =>
    play((c, out, t) => {
      const src = c.createBufferSource();
      src.buffer = noise(c);
      const lp = c.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(300, t);
      lp.frequency.exponentialRampToValueAtTime(1400, t + 0.5);
      lp.frequency.exponentialRampToValueAtTime(250, t + 1.2);
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.18, t + 0.4);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.3);
      src.connect(lp).connect(g).connect(out);
      src.start(t);
      src.stop(t + 1.4);
    }),
};

// Silent Night (Franz Xaver Gruber, 1818 — public domain), as [midi, eighths].
const SILENT_NIGHT: [number, number][] = [
  [67, 3], [69, 1], [67, 2], [64, 6],
  [67, 3], [69, 1], [67, 2], [64, 6],
  [74, 4], [74, 2], [71, 6],
  [72, 4], [72, 2], [67, 6],
  [69, 4], [69, 2], [72, 3], [71, 1], [69, 2],
  [67, 3], [69, 1], [67, 2], [64, 6],
  [69, 4], [69, 2], [72, 3], [71, 1], [69, 2],
  [67, 3], [69, 1], [67, 2], [64, 6],
  [74, 4], [74, 2], [77, 3], [74, 1], [71, 2],
  [72, 6], [76, 6],
  [72, 3], [67, 1], [64, 2], [67, 3], [65, 1], [62, 2],
  [60, 12], [0, 12],
];

function startAmbience(c: AudioContext, out: AudioNode) {
  // Ocean hush: looping noise, low-passed, breathing slowly.
  const src = c.createBufferSource();
  src.buffer = noise(c);
  src.loop = true;
  const lp = c.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 420;
  const g = c.createGain();
  g.gain.value = 0.018;
  const lfo = c.createOscillator();
  const lfoGain = c.createGain();
  lfo.frequency.value = 0.09;
  lfoGain.gain.value = 0.012;
  lfo.connect(lfoGain).connect(g.gain);
  src.connect(lp).connect(g).connect(out);
  src.start();
  lfo.start();

  // A very quiet music box, looping.
  const music = c.createGain();
  music.gain.value = 0.16;
  music.connect(out);
  const eighth = 0.34;
  let next = c.currentTime + 1.2;
  let i = 0;
  let stopped = false;
  const schedule = () => {
    if (stopped) return;
    while (next < c.currentTime + 2.5) {
      const [m, len] = SILENT_NIGHT[i % SILENT_NIGHT.length];
      if (m) tine(c, music, m + 12, next, 0.05, 2.2);
      next += len * eighth;
      i++;
    }
  };
  const timer = setInterval(schedule, 400);
  schedule();
  return {
    stop() {
      stopped = true;
      clearInterval(timer);
      try {
        src.stop();
        lfo.stop();
      } catch {
        /* already stopped */
      }
      music.disconnect();
    },
  };
}

export function haptic(pattern: number | number[]) {
  if (reducedMotion()) return;
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* unsupported */
  }
}
