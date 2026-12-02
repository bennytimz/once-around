// Open Graph images, drawn as SVG and rendered to PNG with resvg (WASM).

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { createRequire } from "node:module";
import { initWasm, Resvg } from "@resvg/resvg-wasm";
import type { Journey } from "../shared/types.ts";

let baseDir = process.cwd();
export function setOgBaseDir(dir: string) {
  baseDir = dir;
}

let ready: Promise<Uint8Array[]> | null = null;

async function firstReadable(paths: string[]): Promise<Buffer> {
  for (const p of paths) {
    try {
      return await readFile(p);
    } catch {
      /* try next */
    }
  }
  throw new Error("missing asset: " + paths[0]);
}

function init(): Promise<Uint8Array[]> {
  ready ??= (async () => {
    const wasmCandidates = [
      join(baseDir, "../../node_modules/@resvg/resvg-wasm/index_bg.wasm"),
      join(process.cwd(), "node_modules/@resvg/resvg-wasm/index_bg.wasm"),
    ];
    try {
      wasmCandidates.push(createRequire(import.meta.url).resolve("@resvg/resvg-wasm/index_bg.wasm"));
    } catch {
      /* bundled: rely on includedFiles */
    }
    await initWasm(await firstReadable(wasmCandidates));
    const fontDirs = [join(baseDir, "../../server/fonts"), join(process.cwd(), "server/fonts")];
    const fonts = await Promise.all(
      ["fr600.ttf", "fr400i.ttf", "is500.ttf", "cv600.ttf"].map((f) => firstReadable(fontDirs.map((d) => join(d, f)))),
    );
    return fonts.map((b) => new Uint8Array(b));
  })();
  ready.catch(() => (ready = null));
  return ready;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const C = {
  sea0: "#081422",
  sea1: "#0E2338",
  sea2: "#143252",
  pine: "#1F3D36",
  amber: "#F4B860",
  red: "#C8323C",
  gold: "#D9A441",
  cream: "#F5EDE0",
  frost: "#DCE8F0",
};

function seaBackdrop(seed = 1): string {
  // Deterministic snow.
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const snow = Array.from({ length: 70 }, () => {
    const x = (rnd() * 1200).toFixed(0);
    const y = (rnd() * 470).toFixed(0);
    const r = (0.8 + rnd() * 2.2).toFixed(1);
    const o = (0.35 + rnd() * 0.5).toFixed(2);
    return `<circle cx="${x}" cy="${y}" r="${r}" fill="${C.frost}" opacity="${o}"/>`;
  }).join("");
  const wave = (y: number, amp: number, len: number, phase: number, fill: string, op = 1) => {
    let d = `M0 ${y}`;
    for (let x = 0; x <= 1200; x += 20) d += ` L${x} ${(y + Math.sin(x / len + phase) * amp).toFixed(1)}`;
    d += " L1200 630 L0 630 Z";
    return `<path d="${d}" fill="${fill}" opacity="${op}"/>`;
  };
  return `
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${C.sea0}"/>
      <stop offset="0.7" stop-color="${C.sea1}"/>
      <stop offset="1" stop-color="${C.sea2}"/>
    </linearGradient>
    <radialGradient id="moonGlow" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="${C.cream}" stop-opacity="0.35"/>
      <stop offset="1" stop-color="${C.cream}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="lantern" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="${C.amber}" stop-opacity="0.75"/>
      <stop offset="1" stop-color="${C.amber}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#sky)"/>
  <circle cx="1040" cy="118" r="120" fill="url(#moonGlow)"/>
  <circle cx="1040" cy="118" r="46" fill="${C.cream}"/>
  <circle cx="1058" cy="106" r="40" fill="${C.sea0}" opacity="0.18"/>
  ${snow}
  ${wave(470, 10, 70, 0.4, "#123049")}
  ${wave(505, 12, 90, 1.7, "#173A57")}
  ${wave(545, 9, 60, 2.9, "#1D4566")}
  ${wave(585, 7, 80, 0.2, "#22507A", 0.9)}
  <rect x="1020" y="470" width="40" height="150" fill="${C.cream}" opacity="0.06"/>`;
}

function giftBox(cx: number, cy: number, ribbon: "red" | "gold", scale = 1): string {
  const rib = ribbon === "red" ? C.red : C.gold;
  const paper = ribbon === "red" ? "#2E5C4E" : "#7E2630";
  const w = 150 * scale;
  const h = 120 * scale;
  const x = cx - w / 2;
  const y = cy - h;
  return `
  <g>
    <circle cx="${cx}" cy="${cy - h / 2}" r="${170 * scale}" fill="url(#lantern)" opacity="0.55"/>
    <!-- boat -->
    <path d="M${cx - 150 * scale} ${cy + 8 * scale} Q${cx} ${cy + 80 * scale} ${cx + 150 * scale} ${cy + 8 * scale} L${cx + 128 * scale} ${cy + 8 * scale} Q${cx} ${cy + 46 * scale} ${cx - 128 * scale} ${cy + 8 * scale} Z" fill="#5B3A29"/>
    <path d="M${cx - 160 * scale} ${cy + 4 * scale} Q${cx} ${cy + 70 * scale} ${cx + 160 * scale} ${cy + 4 * scale}" stroke="#7A5038" stroke-width="${10 * scale}" fill="none" stroke-linecap="round"/>
    <!-- lantern on a pole -->
    <line x1="${cx + 120 * scale}" y1="${cy + 10 * scale}" x2="${cx + 120 * scale}" y2="${cy - 150 * scale}" stroke="#3B2A20" stroke-width="${5 * scale}"/>
    <circle cx="${cx + 120 * scale}" cy="${cy - 150 * scale}" r="${44 * scale}" fill="url(#lantern)"/>
    <rect x="${cx + 108 * scale}" y="${cy - 166 * scale}" width="${24 * scale}" height="${30 * scale}" rx="${5 * scale}" fill="${C.amber}"/>
    <!-- box -->
    <rect x="${x + 6 * scale}" y="${y + 10 * scale}" width="${w}" height="${h}" fill="#000" opacity="0.25"/>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${paper}"/>
    <rect x="${x - 8 * scale}" y="${y - 22 * scale}" width="${w + 16 * scale}" height="${30 * scale}" fill="${paper}" stroke="#00000033"/>
    <rect x="${cx - 12 * scale}" y="${y - 22 * scale}" width="${24 * scale}" height="${h + 22 * scale}" fill="${rib}"/>
    <rect x="${x}" y="${y + h / 2 - 10 * scale}" width="${w}" height="${20 * scale}" fill="${rib}"/>
    <path d="M${cx} ${y - 22 * scale} C${cx - 70 * scale} ${y - 90 * scale}, ${cx - 90 * scale} ${y - 10 * scale}, ${cx} ${y - 22 * scale} Z" fill="${rib}"/>
    <path d="M${cx} ${y - 22 * scale} C${cx + 70 * scale} ${y - 90 * scale}, ${cx + 90 * scale} ${y - 10 * scale}, ${cx} ${y - 22 * scale} Z" fill="${rib}"/>
    <circle cx="${cx}" cy="${y - 22 * scale}" r="${11 * scale}" fill="${rib}" stroke="#00000033"/>
    <!-- gift tag -->
    <line x1="${cx + 8 * scale}" y1="${y - 16 * scale}" x2="${x + w + 30 * scale}" y2="${y + 30 * scale}" stroke="${C.cream}" stroke-width="${2 * scale}"/>
    <path d="M${x + w + 20 * scale} ${y + 22 * scale} l${60 * scale} ${10 * scale} l${-8 * scale} ${40 * scale} l${-60 * scale} ${-10 * scale} z" fill="${C.cream}"/>
  </g>`;
}

function wordmark(x: number, y: number) {
  return `<text x="${x}" y="${y}" font-family="Fraunces" font-weight="600" font-size="30" fill="${C.cream}" letter-spacing="1">Once Around</text>`;
}

function fitTitle(text: string, max: number, base: number): number {
  return text.length <= max ? base : Math.max(48, Math.round((base * max) / text.length));
}

async function render(svg: string, cacheSeconds: number): Promise<Response> {
  const fontBuffers = await init();
  const png = new Resvg(svg, {
    font: { fontBuffers, defaultFontFamily: "Instrument Sans", loadSystemFonts: false },
    fitTo: { mode: "width", value: 1200 },
  })
    .render()
    .asPng();
  return new Response(new Uint8Array(png), {
    headers: {
      "content-type": "image/png",
      "cache-control": `public, max-age=${cacheSeconds}`,
      "Netlify-CDN-Cache-Control": `public, max-age=${cacheSeconds}, durable`,
    },
  });
}

const imageCache = new Map<string, Response>();

export async function ogGiftImage(j: Journey): Promise<Response> {
  const key = `${j.slug}:${j.status}:${j.stops.length}`;
  const hit = imageCache.get(key);
  if (hit) return hit.clone();
  const islands = j.stops.length + 1;
  const countries = j.countries.length;
  const title = `A gift for ${j.toName}`;
  const size = fitTitle(title, 16, 78);
  const line =
    j.status === "sailing"
      ? `Still at sea · ${j.stops.length} ${j.stops.length === 1 ? "stop" : "stops"} so far`
      : `Sailed through ${islands} islands${countries > 1 ? ` · ${countries} countries` : ""}`;
  const sub = j.status === "sailing" ? "Every holder adds a wish before passing it on." : `Gathering a wish at every stop on the way home.`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  ${seaBackdrop(j.slug.split("").reduce((a, c) => a + c.charCodeAt(0), 7))}
  ${giftBox(300, 440, j.ribbon, 1.25)}
  <text x="560" y="200" font-family="Instrument Sans" font-weight="500" font-size="26" fill="${C.amber}" letter-spacing="4">FROM ${esc(j.fromName.toUpperCase())}</text>
  <text x="560" y="${210 + size}" font-family="Fraunces" font-weight="600" font-size="${size}" fill="${C.cream}">${esc(title)}</text>
  <text x="560" y="${260 + size + 20}" font-family="Instrument Sans" font-weight="500" font-size="34" fill="${C.frost}">${esc(line)}</text>
  <text x="560" y="${310 + size + 24}" font-family="Caveat" font-weight="600" font-size="40" fill="${C.amber}">${esc(sub)}</text>
  ${wordmark(560, 585)}
</svg>`;
  const res = await render(svg, j.status === "sailing" ? 300 : 86400);
  if (imageCache.size > 200) imageCache.clear();
  imageCache.set(key, res.clone());
  return res;
}

let homeCache: Response | null = null;

export async function ogHomeImage(): Promise<Response> {
  if (homeCache) return homeCache.clone();
  // A ring of small islands with red and gold currents.
  const cx = 860;
  const cy = 330;
  const rx = 250;
  const ry = 170;
  const n = 9;
  const pts = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry] as const;
  });
  const islands = pts
    .map(
      ([x, y], i) => `
    <ellipse cx="${x}" cy="${y + 14}" rx="46" ry="12" fill="#0A1A2A" opacity="0.6"/>
    <path d="M${x - 46} ${y + 12} Q${x - 30} ${y - 22} ${x} ${y - 26} Q${x + 34} ${y - 24} ${x + 46} ${y + 12} Z" fill="${i % 2 ? C.pine : "#2A5045"}"/>
    <rect x="${x - 10}" y="${y - 30}" width="20" height="18" fill="${C.cream}"/>
    <path d="M${x - 14} ${y - 29} L${x} ${y - 42} L${x + 14} ${y - 29} Z" fill="${C.red}"/>
    <rect x="${x - 4}" y="${y - 25}" width="8" height="8" fill="${C.amber}"/>
    <circle cx="${x}" cy="${y - 21}" r="16" fill="url(#lantern)"/>`,
    )
    .join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  ${seaBackdrop(42)}
  <ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="none" stroke="${C.red}" stroke-width="5" stroke-dasharray="18 14" opacity="0.9"/>
  <ellipse cx="${cx}" cy="${cy}" rx="${rx - 18}" ry="${ry - 14}" fill="none" stroke="${C.gold}" stroke-width="5" stroke-dasharray="6 14" opacity="0.9"/>
  ${islands}
  ${giftBox(cx, cy + 40, "red", 0.55)}
  <text x="80" y="230" font-family="Fraunces" font-weight="600" font-size="104" fill="${C.cream}">Once</text>
  <text x="80" y="340" font-family="Fraunces" font-weight="600" font-size="104" fill="${C.cream}">Around</text>
  <text x="84" y="410" font-family="Instrument Sans" font-weight="500" font-size="30" fill="${C.frost}">A gift that sails the world</text>
  <text x="84" y="450" font-family="Instrument Sans" font-weight="500" font-size="30" fill="${C.frost}">before it reaches you.</text>
  <text x="84" y="520" font-family="Caveat" font-weight="600" font-size="38" fill="${C.amber}">Inspired by the Kula Ring</text>
</svg>`;
  homeCache = await render(svg, 86400);
  return homeCache.clone();
}
