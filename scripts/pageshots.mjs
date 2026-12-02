// Screenshots of pages at a few viewport sizes, scrolled through.
// Usage: node scripts/pageshots.mjs <outDir> <baseUrl> <path> [path...]
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";

const [out, base, ...paths] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const sizes = (process.env.SIZES ?? "1440x900,375x812").split(",").map((s) => s.split("x").map(Number));
const browser = await chromium.launch();
for (const [w, h] of sizes) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  for (const p of paths) {
    await page.goto(base + p, { waitUntil: "networkidle" });
    await page.waitForTimeout(1500);
    const name = (p.replace(/\W+/g, "_") || "home") + `-${w}`;
    const total = await page.evaluate(() => document.documentElement.scrollHeight);
    const steps = Math.min(8, Math.ceil(total / h));
    for (let i = 0; i < steps; i++) {
      await page.evaluate((y) => window.scrollTo(0, y), i * h);
      await page.waitForTimeout(1300);
      await page.screenshot({ path: `${out}/${name}-${i}.png` });
    }
  }
  console.log(`${w}x${h} errors:`, errors.length ? errors : "none");
  await page.close();
}
await browser.close();
