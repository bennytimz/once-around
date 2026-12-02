// Generates the voiceover with edge-tts: one MP3 + SRT per line, and durations.json.
// Usage: node video/scripts/tts.mjs [voice] [rate]    (default en-US-AvaNeural, -5%)
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { LINES } from "./lines.mjs";

const voice = process.argv[2] ?? "en-US-AvaNeural";
const rate = process.argv[3] ?? "-5%";
const out = "video/public/vo";
const durations = {};
for (const [id, text] of LINES) {
  execFileSync("edge-tts", ["--voice", voice, `--rate=${rate}`, "--text", text, "--write-media", `${out}/${id}.mp3`, "--write-subtitles", `${out}/${id}.srt`], { stdio: "inherit" });
  const d = execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", `${out}/${id}.mp3`]).toString().trim();
  durations[id] = Number(d);
  console.log(id, d);
}
writeFileSync(`${out}/durations.json`, JSON.stringify({ voice, rate, durations }, null, 2));
console.log("total", Object.values(durations).reduce((a, b) => a + b, 0).toFixed(1), "s");
