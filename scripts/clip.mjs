// Records submission/primitive-clip.mp4: a TV host screen and a phone, live,
// updating together through Netlify Server WebSockets.
// Usage: node scripts/clip.mjs [baseUrl]
import { chromium } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";

const base = process.argv[2] ?? "https://once-around.netlify.app";
const tmp = join("video", "tmp", "clip");
rmSync(tmp, { recursive: true, force: true });
mkdirSync(tmp, { recursive: true });
mkdirSync("submission", { recursive: true });

const browser = await chromium.launch();
const t0 = Date.now();
const tvCtx = await browser.newContext({ viewport: { width: 1280, height: 844 }, recordVideo: { dir: join(tmp, "tv"), size: { width: 1280, height: 844 } } });
const phoneCtx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  recordVideo: { dir: join(tmp, "phone"), size: { width: 390, height: 844 } },
});
const tv = await tvCtx.newPage();
const phone = await phoneCtx.newPage();
const tvStart = Date.now();

await tv.goto(base + "/family");
await tv.getByLabel("Your name").first().fill("Mum");
await tv.getByRole("button", { name: "Start the ring" }).click();
await tv.waitForURL(/\/family\/[A-Z]{5}$/);
await tv.getByRole("button", { name: "Wrap a gift" }).waitFor({ timeout: 20_000 });
const code = tv.url().split("/").pop();
await phone.goto(`${base}/family/${code}`);
await phone.getByLabel("Your name").waitFor({ timeout: 20_000 });
await tv.waitForTimeout(800);
// The clip starts here: the table is waiting, the phone is about to join.
const clipStart = (Date.now() - tvStart) / 1000;
const clipStartAt = Date.now();
await phone.getByLabel("Your name").fill("Tobi");
await phone.waitForTimeout(500);
await phone.getByRole("button", { name: "Join the ring" }).click();
await tv.waitForTimeout(2500);
await tv.getByRole("button", { name: "Practice with the elves" }).click();
await phone.waitForTimeout(3000);

// Tobi wraps a red gift for Mum on the phone; it sails across the TV.
const beat = (ms = 450) => phone.waitForTimeout(ms);
await phone.getByRole("button", { name: "Wrap a gift" }).click();
await beat(700);
await phone.getByRole("radio", { name: /Red ribbon/ }).click();
await beat();
await phone.getByRole("button", { name: /^Mum/ }).click();
await beat();
await phone.getByRole("button", { name: "Next" }).click();
await beat();
await phone.getByLabel(/Your wish for Mum/).pressSequentially("Thank you for every Christmas.", { delay: 30 });
await beat();
await phone.getByRole("button", { name: "Next" }).click();
await beat(600);
await phone.getByRole("button", { name: "Wrap it & set sail" }).click();

const wishes = ["Merry Christmas from the phone!", "Passing it on with love."];
const end = clipStartAt + 30_000;
let w = 0;
while (Date.now() < end - 1500) {
  for (const page of [phone, tv]) {
    const form = page.locator("form").filter({ has: page.getByRole("button", { name: "Tie on my wish & pass it on" }) }).first();
    const tie = form.getByRole("button", { name: "Tie on my wish & pass it on" });
    if (await tie.isVisible().catch(() => false)) {
      await tie.scrollIntoViewIfNeeded().catch(() => {});
      await page.waitForTimeout(600);
      await form.getByLabel(/Your wish for/).pressSequentially(wishes[w++ % wishes.length], { delay: 30 });
      await page.waitForTimeout(300);
      await tie.click({ timeout: 4000 }).catch((e) => console.log("tie failed:", e.message.split(/\r?\n/).slice(0, 8).join(" | ")));
      await page.waitForTimeout(800);
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: "smooth" }));
    }
  }
  await tv.waitForTimeout(300);
}
while (Date.now() < end) await tv.waitForTimeout(200);
const clipEnd = (Date.now() - tvStart) / 1000;
const tvVideo = await tv.video().path();
const phoneVideo = await phone.video().path();
await tvCtx.close();
await phoneCtx.close();
await browser.close();
console.log("recorded in", ((Date.now() - t0) / 1000).toFixed(0), "s; clip", clipStart.toFixed(1), "->", clipEnd.toFixed(1));

// Compose: TV on the left, phone on the right, labelled, 1920x1080.
const font = "server/fonts/is500.ttf";
const title = "server/fonts/fr600.ttf";
const dur = Math.min(30, clipEnd - clipStart).toFixed(2);
const filter = [
  `color=c=0x0B1A2B:s=1920x1080:r=30:d=${dur}[bg]`,
  `[0:v]trim=start=${clipStart.toFixed(2)}:duration=${dur},setpts=PTS-STARTPTS,fps=30,scale=1380:910[tv]`,
  `[1:v]trim=start=${clipStart.toFixed(2)}:duration=${dur},setpts=PTS-STARTPTS,fps=30,scale=420:910[ph]`,
  `[bg][tv]overlay=40:120[a]`,
  `[a][ph]overlay=1460:120[b]`,
  `[b]drawtext=fontfile=${title}:text='Two browsers, one Netlify Server':fontcolor=0xF5EDE0:fontsize=44:x=40:y=40,` +
    `drawtext=fontfile=${font}:text='TV · the table':fontcolor=0xF4B860:fontsize=26:x=40:y=1046,` +
    `drawtext=fontfile=${font}:text='Phone · Tobi':fontcolor=0xF4B860:fontsize=26:x=1460:y=1046,` +
    `drawtext=fontfile=${font}:text='live over WebSockets · once-around.netlify.app':fontcolor=0xDCE8F0:fontsize=24:x=w-tw-40:y=54[v]`,
].join(";");
execFileSync(
  "ffmpeg",
  ["-loglevel", "error", "-y", "-i", tvVideo, "-i", phoneVideo, "-filter_complex", filter, "-map", "[v]", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20", "-preset", "medium", "-movflags", "+faststart", "submission/primitive-clip.mp4"],
  { stdio: "inherit" },
);
console.log("wrote submission/primitive-clip.mp4 (", dur, "s )");
