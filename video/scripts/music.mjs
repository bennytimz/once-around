// Synthesises a music-box "Silent Night" (Franz Xaver Gruber, 1818, public
// domain) to video/public/music/silent-night-raw.wav. Our own performance, so
// there is no recording copyright to worry about.
// Usage: node video/scripts/music.mjs [seconds]
import { writeFileSync } from "node:fs";

const seconds = Number(process.argv[2] ?? 160);
const SR = 44100;
const eighth = 60 / (46 * 3); // dotted quarter = 46 bpm
const N = (n) => {
  const m = n.match(/^([A-G])(#?)(\d)$/);
  const semis = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] ? 1 : 0) + (Number(m[3]) + 1) * 12;
  return 440 * 2 ** ((semis - 69) / 12);
};
// [note, eighths]
const melody = [
  ["G4", 3], ["A4", 1], ["G4", 2], ["E4", 6],
  ["G4", 3], ["A4", 1], ["G4", 2], ["E4", 6],
  ["D5", 4], ["D5", 2], ["B4", 6],
  ["C5", 4], ["C5", 2], ["G4", 6],
  ["A4", 4], ["A4", 2], ["C5", 3], ["B4", 1], ["A4", 2],
  ["G4", 3], ["A4", 1], ["G4", 2], ["E4", 6],
  ["A4", 4], ["A4", 2], ["C5", 3], ["B4", 1], ["A4", 2],
  ["G4", 3], ["A4", 1], ["G4", 2], ["E4", 6],
  ["D5", 4], ["D5", 2], ["F5", 3], ["D5", 1], ["B4", 2],
  ["C5", 6], ["E5", 6],
  ["C5", 3], ["G4", 1], ["E4", 2], ["G4", 3], ["F4", 1], ["D4", 2],
  ["C4", 12],
];
// One chord per half-bar (6 eighths).
const chords = ["C", "C", "C", "C", "G", "C", "F", "C", "F", "C", "G", "C", "C", "C", "C", "C", "G", "G", "C", "C", "C", "G", "C", "C"];
const chordNotes = { C: ["C3", "G3", "E4"], F: ["F2", "C3", "A3"], G: ["G2", "D3", "B3"] };
const verseEighths = melody.reduce((a, [, d]) => a + d, 0); // 144
const verse = verseEighths * eighth;

const buf = new Float32Array(Math.ceil(seconds * SR));
const pluck = (t0, f, amp, decay) => {
  const start = Math.floor(t0 * SR);
  const len = Math.min(buf.length - start, Math.floor(decay * 5 * SR));
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const env = Math.min(1, t / 0.004) * Math.exp(-t / decay);
    const s = Math.sin(2 * Math.PI * f * t) + 0.38 * Math.sin(2 * Math.PI * 2 * f * t) * Math.exp(-t / (decay * 0.5)) + 0.12 * Math.sin(2 * Math.PI * 3 * f * t) * Math.exp(-t / (decay * 0.3)) + 0.06 * Math.sin(2 * Math.PI * 4.2 * f * t) * Math.exp(-t / 0.12);
    buf[start + i] += amp * env * s;
  }
};
for (let v = 0; v * verse < seconds; v++) {
  let t = v * verse + 0.6;
  for (const [n, d] of melody) {
    pluck(t, N(n), 0.32, 1.1);
    t += d * eighth;
  }
  chords.forEach((c, i) => {
    const at = v * verse + 0.6 + i * 6 * eighth;
    chordNotes[c].forEach((n, k) => pluck(at + k * eighth, N(n), 0.12, 1.6));
  });
}
// Fade out the last 4 seconds.
for (let i = 0; i < 4 * SR; i++) buf[buf.length - 1 - i] *= i / (4 * SR);
let peak = 0;
for (const s of buf) peak = Math.max(peak, Math.abs(s));
const pcm = Buffer.alloc(44 + buf.length * 2);
pcm.write("RIFF", 0);
pcm.writeUInt32LE(36 + buf.length * 2, 4);
pcm.write("WAVEfmt ", 8);
pcm.writeUInt32LE(16, 16);
pcm.writeUInt16LE(1, 20);
pcm.writeUInt16LE(1, 22);
pcm.writeUInt32LE(SR, 24);
pcm.writeUInt32LE(SR * 2, 28);
pcm.writeUInt16LE(2, 32);
pcm.writeUInt16LE(16, 34);
pcm.write("data", 36);
pcm.writeUInt32LE(buf.length * 2, 40);
buf.forEach((s, i) => pcm.writeInt16LE(Math.round((s / peak) * 0.9 * 32767), 44 + i * 2));
writeFileSync("video/public/music/silent-night-raw.wav", pcm);
console.log("verse", verse.toFixed(1), "s; wrote", seconds, "s");
