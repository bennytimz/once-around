// Crash-proof, resumable render: video-only segments of ~30 s rendered one at a
// time (concurrency 1, small video cache), one WAV soundtrack, then a lossless
// concat + mux. Re-run to resume; finished segments are skipped.
// Usage (from video/): node scripts/render.mjs <Composition> <out.mp4> [--only=3] [--redo=3]
import { execFileSync, spawnSync } from "node:child_process";
import fs, { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const [comp, outFile] = process.argv.slice(2);
const only = process.argv.find((a) => a.startsWith("--only="))?.split("=")[1];
const redo = process.argv.find((a) => a.startsWith("--redo="))?.split("=")[1];
const SEG = 900; // 30 s at 30 fps
const segDir = resolve("out/segments");
mkdirSync(segDir, { recursive: true });
const npx = process.platform === "win32" ? "npx.cmd" : "npx";
const log = (...a) => console.log(`[${new Date().toISOString().slice(11, 19)}]`, ...a);

const comps = execFileSync(npx, ["remotion", "compositions", "src/index.ts"], { shell: true }).toString();
const total = Number(comps.match(new RegExp(`${comp}\\s+\\d+\\s+\\d+x\\d+\\s+(\\d+)`))?.[1]);
if (!total) throw new Error(`composition ${comp} not found`);
const segs = Array.from({ length: Math.ceil(total / SEG) }, (_, i) => [i * SEG, Math.min(total, (i + 1) * SEG) - 1]);
log(comp, total, "frames in", segs.length, "segments");

const frames = (f) => {
  if (!existsSync(f)) return 0;
  try {
    return parseInt(execFileSync("ffprobe", ["-v", "error", "-count_packets", "-select_streams", "v:0", "-show_entries", "stream=nb_read_packets", "-of", "csv=p=0", f]).toString().trim(), 10) || 0;
  } catch {
    return 0;
  }
};
const common = ["--concurrency=1", "--offthreadvideo-cache-size-in-bytes=536870912", "--log=error"];

segs.forEach(([a, b], i) => {
  if (only !== undefined && Number(only) !== i) return;
  const f = `${segDir}/${comp}-${String(i).padStart(2, "0")}.mp4`;
  if (redo !== undefined && Number(redo) === i) rmSync(f, { force: true });
  if (frames(f) === b - a + 1) return log("segment", i, "done");
  for (let attempt = 1; attempt <= 2; attempt++) {
    log("rendering segment", i, `frames ${a}-${b}`, attempt > 1 ? "(retry)" : "");
    const r = spawnSync(npx, ["remotion", "render", "src/index.ts", comp, f, `--frames=${a}-${b}`, "--muted", "--codec=h264", "--crf=18", ...common], { stdio: "inherit", shell: true });
    const got = frames(f);
    if (r.status === 0 && got === b - a + 1) return log("segment", i, "ok");
    log("segment", i, "status", r.status, "frames", got, "expected", b - a + 1);
    if (existsSync(f)) fs.renameSync(f, f + ".bad");
  }
  throw new Error(`segment ${i} failed twice`);
});
if (only !== undefined) process.exit(0);

const wav = `${segDir}/${comp}-audio.wav`;
if (!existsSync(wav)) {
  log("rendering soundtrack");
  const r = spawnSync(npx, ["remotion", "render", "src/index.ts", comp, wav, "--codec=wav", ...common], { stdio: "inherit", shell: true });
  if (r.status !== 0) throw new Error("audio render failed");
}
const list = segs.map((_, i) => `file '${segDir.replace(/\\/g, "/")}/${comp}-${String(i).padStart(2, "0")}.mp4'`).join("\n");
writeFileSync(`${segDir}/${comp}-list.txt`, list + "\n");
execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-f", "concat", "-safe", "0", "-i", `${segDir}/${comp}-list.txt`, "-i", wav, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", outFile], { stdio: "inherit" });
log("wrote", outFile, frames(outFile), "frames of", total);
