// Records demo footage from the live app with the Chrome DevTools screencast
// (sharper than Playwright's built-in recorder), then rebuilds 30fps H.264.
// Usage: node video/scripts/record.mjs <landing|family|sea|how|gift> [baseUrl]
// Writes video/public/footage/<name>.mp4 and merges marks into marks.json.
import { chromium } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const scene = process.argv[2];
const base = process.argv[3] ?? "https://once-around.netlify.app";
const FOOT = "video/public/footage";
const MARKS = `${FOOT}/marks.json`;
mkdirSync(FOOT, { recursive: true });
const marks = existsSync(MARKS) ? JSON.parse(readFileSync(MARKS, "utf8")) : {};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(`[${new Date().toISOString().slice(11, 19)}]`, ...a);

async function recorder(page, name, w, h) {
  const dir = resolve(`video/tmp/rec/${name}`);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const cdp = await page.context().newCDPSession(page);
  const frames = [];
  const own = {};
  cdp.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
    const f = `${dir}/${String(frames.length).padStart(6, "0")}.jpg`;
    writeFileSync(f, Buffer.from(data, "base64"));
    frames.push({ f, t: metadata.timestamp });
    cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
  });
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 90, maxWidth: w, maxHeight: h, everyNthFrame: 1 });
  return {
    mark(label) {
      own[label] = Date.now() / 1000;
      log(name, "mark", label);
    },
    async stop() {
      await cdp.send("Page.stopScreencast").catch(() => {});
      await sleep(300);
      if (!frames.length) throw new Error(`${name}: no frames`);
      const t0 = frames[0].t;
      marks[name] = Object.fromEntries(Object.entries(own).map(([k, v]) => [k, +(v - t0).toFixed(2)]));
      marks[name].duration = +(frames.at(-1).t - t0).toFixed(2);
      const list = frames.map((fr, i) => `file '${fr.f.replace(/\\/g, "/")}'\nduration ${Math.max(1 / 60, (frames[i + 1]?.t ?? fr.t + 1 / 30) - fr.t).toFixed(4)}`).join("\n");
      writeFileSync(`${dir}/list.txt`, list + `\nfile '${frames.at(-1).f.replace(/\\/g, "/")}'\n`);
      execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-f", "concat", "-safe", "0", "-i", `${dir}/list.txt`, "-vf", `fps=30,scale=${w}:${h}:flags=lanczos,format=yuv420p`, "-c:v", "libx264", "-crf", "18", "-preset", "veryfast", "-movflags", "+faststart", `${FOOT}/${name}.mp4`], { stdio: "inherit" });
      rmSync(dir, { recursive: true, force: true });
      writeFileSync(MARKS, JSON.stringify(marks, null, 2));
      log(name, "→", `${FOOT}/${name}.mp4`, marks[name].duration, "s,", frames.length, "frames");
    },
  };
}

const browser = await chromium.launch();
const tvContext = () => browser.newContext({ viewport: { width: 1920, height: 1080 } });
const phoneContext = () => browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

async function smoothScroll(page, total, seconds) {
  const steps = Math.round(seconds * 30);
  for (let i = 0; i < steps; i++) {
    await page.mouse.wheel(0, total / steps);
    await sleep(1000 / 30);
  }
}

/** Plays a person at the table: whenever they hold a gift, tie on a wish after a pause. */
function autoPlay(page, who, wishes, firstDelay = 3500, laterDelay = 3500) {
  let stop = false;
  let n = 0;
  const loop = (async () => {
    while (!stop) {
      const tieName = "Tie on my wish & pass it on";
      const form = page.locator("form").filter({ has: page.getByRole("button", { name: tieName }) }).first();
      if (await form.isVisible().catch(() => false)) {
        await sleep(n === 0 ? firstDelay : laterDelay);
        if (stop) break;
        if (!(await form.isVisible().catch(() => false))) continue;
        await form.scrollIntoViewIfNeeded().catch(() => {});
        await form.getByLabel(/Your wish for/).pressSequentially(wishes[n % wishes.length], { delay: 45 }).catch(() => {});
        await sleep(400);
        await form.getByRole("button", { name: tieName }).click({ timeout: 4000 }).catch((e) => log(who, "tie failed", e.message.split("\n")[0]));
        log(who, "tied a wish");
        n++;
        await sleep(1200);
        await page.evaluate(() => window.scrollTo({ top: 0, behavior: "smooth" })).catch(() => {});
      }
      await sleep(400);
    }
  })();
  return () => {
    stop = true;
    return loop;
  };
}

async function wrapGift(page, ribbon, to, wish, note) {
  await page.getByRole("button", { name: "Wrap a gift" }).click();
  await sleep(900);
  await page.getByRole("radio", { name: ribbon === "red" ? /Red ribbon/ : /Gold ribbon/ }).click();
  await sleep(600);
  await page.getByRole("button", { name: new RegExp(`^${to}`) }).click();
  await sleep(700);
  await page.getByRole("button", { name: "Next" }).click();
  await sleep(700);
  await page.getByLabel(new RegExp(`Your wish for ${to}`)).pressSequentially(wish, { delay: 45 });
  await sleep(400);
  if (note) await page.getByLabel(/Tuck something inside/).pressSequentially(note, { delay: 40 });
  await sleep(700);
  await page.getByRole("button", { name: "Next" }).click();
  await sleep(1400);
  await page.getByRole("button", { name: "Wrap it & set sail" }).click();
}

if (scene === "landing" || scene === "how") {
  const page = await (await tvContext()).newPage();
  await page.goto(base + (scene === "landing" ? "/" : "/how-it-works"), { waitUntil: "networkidle" });
  await sleep(2500);
  const rec = await recorder(page, scene, 1920, 1080);
  await sleep(scene === "landing" ? 5000 : 3000);
  rec.mark("scroll");
  const total = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  await smoothScroll(page, total, scene === "landing" ? 34 : 18);
  await sleep(2500);
  await rec.stop();
}

if (scene === "family") {
  const tv = await (await tvContext()).newPage();
  const dad = await (await phoneContext()).newPage();
  const tobi = await (await phoneContext()).newPage();
  const ada = await (await phoneContext()).newPage();

  await tv.goto(base + "/family", { waitUntil: "networkidle" });
  await tv.getByLabel("Your name").first().fill("Mum");
  await tv.getByRole("button", { name: "Start the ring" }).click();
  await tv.waitForURL(/\/family\/[A-Z]{5}$/);
  await tv.getByRole("button", { name: "Wrap a gift" }).waitFor({ timeout: 20_000 });
  const code = tv.url().split("/").pop();
  for (const p of [dad, tobi, ada]) await p.goto(`${base}/family/${code}`, { waitUntil: "domcontentloaded" });
  for (const p of [dad, tobi, ada]) await p.getByLabel("Your name").waitFor({ timeout: 20_000 });
  await sleep(1500);

  const recTv = await recorder(tv, "family-tv", 1920, 1080);
  const recDad = await recorder(dad, "family-dad", 780, 1688);
  const recAda = await recorder(ada, "family-ada", 780, 1688);
  await sleep(2500);
  recTv.mark("joins");
  for (const [p, name] of [[dad, "Dad"], [tobi, "Tobi"], [ada, "Ada"]]) {
    await p.getByLabel("Your name").pressSequentially(name, { delay: 90 });
    await sleep(300);
    await p.getByRole("button", { name: "Join the ring" }).click();
    await sleep(2200);
  }
  await sleep(1500);
  recTv.mark("elves");
  await tv.getByRole("button", { name: "Practice with the elves" }).click();

  const stops = [
    autoPlay(tv, "Mum", ["May your year be full of warm kitchens.", "With love, from Mum."], 3500),
    autoPlay(tobi, "Tobi", ["Merry Christmas! No spoilers.", "Hope Santa reads your list."], 4000),
    autoPlay(ada, "Ada", ["Best family ever. Fact.", "Save me a mince pie!"], 33_000, 4000),
    autoPlay(dad, "Dad", ["Proud of every one of you.", "Christmas jumpers on!"], 3500),
  ];
  await sleep(3000);
  recDad.mark("wrap");
  recTv.mark("dadWraps");
  const dadWrap = wrapGift(dad, "red", "Ada", "Merry Christmas, Ada. Love, Dad.", "Ice skating, just us two, on Boxing Day.");
  await sleep(2500);
  const tobiWrap = wrapGift(tobi, "gold", "Mum", "To the best mum in the world.", "I did the washing up. All of it.");
  await Promise.all([dadWrap, tobiWrap]);
  recDad.mark("sailed");
  recTv.mark("sailed");
  await sleep(3000);
  const adaWrap = wrapGift(ada, "gold", "Dad", "Thank you for every school run.", null).catch((e) => log("ada wrap", e.message));
  await adaWrap;

  // Wait for everything to come home.
  const status = tv.locator("text=/\\d+ at sea/").first();
  const t0 = Date.now();
  while (Date.now() - t0 < 240_000) {
    const s = (await status.textContent().catch(() => "")) ?? "";
    const atSea = Number(s.match(/(\d+) at sea/)?.[1] ?? 1);
    const home = Number(s.match(/(\d+) home/)?.[1] ?? 0);
    if (atSea === 0 && home >= 5) break;
    await sleep(1000);
  }
  log("all home");
  recTv.mark("allHome");
  await Promise.all(stops.map((s) => s()));
  await sleep(2500);
  await tv.getByRole("button", { name: /Unwrap together/ }).click();
  recTv.mark("finale");
  recDad.mark("finale");
  for (let i = 0; i < 3; i++) {
    await sleep(23_000);
    recTv.mark(`finaleNext${i + 1}`);
    const next = tv.getByRole("button", { name: "Next gift" });
    if (await next.isVisible().catch(() => false)) await next.click();
    else break;
  }
  await sleep(4000);
  // Find the gift links (for the homecoming page) from a live snapshot.
  const slugs = await (async () => {
    const cid = await tv.evaluate(() => localStorage.getItem("oa.cid"));
    const fam = await (await fetch(`${base}/api/family/${code}?cid=${cid}`)).json();
    const ws = new WebSocket(base.replace(/^http/, "ws") + `/ws?ring=${fam.ringId}&cid=${cid}`);
    const snap = await new Promise((res, rej) => {
      const t = setTimeout(() => rej(new Error("no snapshot")), 10_000);
      ws.onmessage = (m) => {
        const msg = JSON.parse(m.data);
        if (msg.t === "snap") {
          clearTimeout(t);
          res(msg.snap);
        }
      };
    });
    ws.close();
    return snap.gifts.filter((g) => g.status === "arrived").map((g) => ({ slug: g.slug, to: g.toName, from: g.fromName }));
  })().catch((e) => {
    log("gift lookup failed", e.message);
    return [];
  });
  log("gifts", JSON.stringify(slugs));
  marks.familyGifts = slugs;
  await Promise.all([recTv.stop(), recDad.stop(), recAda.stop()]);
}

if (scene === "gift") {
  const slug = process.argv[4] ?? marks.familyGifts?.find((g) => g.to === "Ada")?.slug;
  if (!slug) throw new Error("no gift slug");
  const page = await (await phoneContext()).newPage();
  await page.goto(`${base}/g/${slug}`, { waitUntil: "networkidle" });
  await sleep(2000);
  const rec = await recorder(page, "gift", 780, 1688);
  await sleep(2500);
  rec.mark("pull");
  await page.getByRole("button", { name: "Pull the ribbon", exact: true }).click();
  await sleep(26_000);
  await rec.stop();
}

if (scene === "giftdesk") {
  // The same homecoming on a big screen: read-only, nothing is written.
  const slug = process.argv[4] ?? marks.familyGifts?.find((g) => g.to === "Ada")?.slug;
  if (!slug) throw new Error("no gift slug");
  const page = await (await tvContext()).newPage();
  await page.goto(`${base}/g/${slug}`, { waitUntil: "networkidle" });
  await sleep(2000);
  const rec = await recorder(page, "giftdesk", 1920, 1080);
  await sleep(2500);
  rec.mark("pull");
  await page.getByRole("button", { name: "Pull the ribbon", exact: true }).click();
  await sleep(24_000);
  await rec.stop();
}

if (scene === "sea") {
  // Honest test islands, clearly named, on the real Global Ring.
  const tv = await (await tvContext()).newPage();
  const bots = [];
  for (const name of ["Test sailor 1", "Test sailor 2", "Test sailor 3"]) {
    const p = await (await phoneContext()).newPage();
    await p.goto(base + "/sea", { waitUntil: "domcontentloaded" });
    await p.getByLabel("Your name").fill(name);
    await p.getByRole("button", { name: "Light my island" }).click();
    bots.push([p, name]);
    await sleep(800);
  }
  await tv.goto(base + "/sea", { waitUntil: "networkidle" });
  await sleep(2000);
  const rec = await recorder(tv, "sea", 1920, 1080);
  await sleep(2500);
  await tv.getByLabel("Your name").pressSequentially("Ayomide (test)", { delay: 70 });
  await tv.getByRole("button", { name: "Light my island" }).click();
  rec.mark("lit");
  const stops = bots.map(([p, name]) => autoPlay(p, name, [`A wish from ${name}.`, "Safe travels, little gift."], 2500, 2500));
  await sleep(3500);
  rec.mark("launch");
  await tv.goto(base + "/launch", { waitUntil: "networkidle" });
  await sleep(1500);
  await tv.getByRole("radio", { name: /Gold ribbon/ }).click();
  await sleep(500);
  await tv.getByLabel("Who is it for?").pressSequentially("Grandma Ada", { delay: 60 });
  await sleep(500);
  await tv.getByRole("button", { name: "Next" }).click();
  await sleep(600);
  await tv.getByLabel(/Your wish for Grandma Ada/).pressSequentially("Twelve stops, then home to you.", { delay: 45 });
  await sleep(500);
  await tv.getByRole("button", { name: "Next" }).click();
  await sleep(1500);
  rec.mark("christmas");
  await sleep(1500);
  await tv.getByRole("button", { name: "Wrap it & set sail" }).click();
  await sleep(6000);
  rec.mark("toSea");
  await tv.goto(base + "/sea", { waitUntil: "networkidle" });
  await sleep(26_000);
  await Promise.all(stops.map((s) => s()));
  await rec.stop();
}

if (scene === "sealive") {
  // The living Global Ring, watched as a visitor: no island lit, nothing written.
  const tv = await (await tvContext()).newPage();
  await tv.goto(base + "/sea", { waitUntil: "networkidle" });
  await sleep(4000);
  const rec = await recorder(tv, "sealive", 1920, 1080);
  rec.mark("start");
  await sleep(48_000);
  await rec.stop();
}

await browser.close();
