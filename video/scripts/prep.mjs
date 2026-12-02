// Prepares Remotion inputs: loudness-normalised VO (-16 LUFS), captions.json from
// the edge-tts SRTs, fonts and the primitive diagram in video/public.
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { LINES } from "./lines.mjs";

const vo = "video/public/vo";
const ts = (s) => {
  const [h, m, rest] = s.split(":");
  return Number(h) * 3600 + Number(m) * 60 + Number(rest.replace(",", "."));
};
const captions = {};
for (const [id] of LINES) {
  execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-i", `${vo}/${id}.mp3`, "-af", "loudnorm=I=-16:TP=-1.5:LRA=7", "-ar", "48000", "-c:a", "aac", "-b:a", "192k", `${vo}/${id}.m4a`]);
  const srt = readFileSync(`${vo}/${id}.srt`, "utf8").replace(/\r/g, "").trim().split(/\n\n+/);
  captions[id] = srt.map((block) => {
    const [, time, ...text] = block.split("\n");
    const [a, b] = time.split(" --> ");
    return { start: ts(a), end: ts(b), text: text.join(" ") };
  });
}
writeFileSync(`${vo}/captions.json`, JSON.stringify(captions, null, 1));
mkdirSync("video/public/fonts", { recursive: true });
for (const f of ["fr600", "fr400i", "is500", "cv600"]) copyFileSync(`server/fonts/${f}.ttf`, `video/public/fonts/${f}.ttf`);
copyFileSync("submission/primitive.png", "video/public/primitive.png");
console.log("prepared", LINES.length, "lines");
