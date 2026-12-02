// Visual check: plays the solo Family Ring with elves and screenshots each beat.
// Usage: node scripts/shots.mjs <outDir> [baseUrl] [width] [height]
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";

const out = process.argv[2] ?? "shots";
const base = process.argv[3] ?? "http://localhost:8888";
const width = Number(process.argv[4] ?? 1440);
const height = Number(process.argv[5] ?? 900);
mkdirSync(out, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
const shot = (name) => page.screenshot({ path: `${out}/${name}.png` });
const t0 = Date.now();
const log = (m) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s] ${m}`);

await page.goto(base + "/family");
await page.getByLabel("Your name").first().fill("Judge");
await page.getByRole("button", { name: "Start the ring" }).click();
await page.waitForURL(/\/family\/[A-Z]{5}/);
await page.waitForTimeout(1500);
await shot("01-table");
log("table");
await page.getByRole("button", { name: "Practice with the elves" }).click();
await page.waitForTimeout(3200);
await shot("02-kula");
log("elves + kula");

// Wrap a gift for Elf Pip.
await page.getByRole("button", { name: "Wrap a gift" }).click();
await page.getByRole("radio", { name: /Gold ribbon/ }).click();
await page.getByRole("button", { name: /Elf Juniper/ }).click();
await shot("03-launch-1");
await page.getByRole("button", { name: "Next" }).click();
await page.getByLabel(/Your wish for/).fill("May your workshop always smell of cinnamon.");
await page.getByLabel(/Tuck something inside/).fill("A new pair of pointy shoes.");
await page.getByRole("button", { name: "Next" }).click();
await shot("03-launch-3");
await page.getByRole("button", { name: "Wrap it & set sail" }).click();
await page.waitForTimeout(1600);
await shot("04-wrapping");
log("launched");

// Pass on whatever reaches us.
const deadline = Date.now() + 70_000;
let wished = 0;
while (Date.now() < deadline) {
  const tie = page.getByRole("button", { name: "Tie on my wish & pass it on" });
  if (await tie.count()) {
    if (wished === 0) await shot("05-held");
    await page.getByLabel(/Your wish for/).first().fill("From the judge's island, with love.");
    await tie.first().click();
    wished++;
    log("wished");
    await page.waitForTimeout(1200);
  }
  const unwrap = page.getByRole("button", { name: /Unwrap together \((\d+)\)/ });
  if ((await unwrap.count()) && /\((3)\)/.test((await unwrap.textContent()) ?? "")) break;
  await page.waitForTimeout(700);
}
await shot("06-all-home");
log("all home");
await page.getByRole("button", { name: /Unwrap together/ }).click();
await page.waitForTimeout(2000);
await shot("07-finale-box");
for (const [t, n] of [
  [1500, "08-untie"],
  [1500, "09-tear"],
  [1800, "10-tissue"],
  [3000, "11-journey"],
  [6000, "12-tags"],
  [5000, "13-note"],
]) {
  await page.waitForTimeout(t);
  await shot(n);
}
log("finale");
console.log("errors:", errors.length ? errors : "none");
await browser.close();
