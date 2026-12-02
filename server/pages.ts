// Serves the single-page app for app routes, with per-page Open Graph tags so
// gift links unfurl beautifully on X, WhatsApp and iMessage.

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Journey } from "../shared/types.ts";

let cached: string | null = null;
let baseDir: string | null = null;

export function setPagesBaseDir(dir: string) {
  baseDir = dir;
}

const isDev = () => process.env.NETLIFY_DEV === "true";

async function template(origin: string): Promise<string> {
  if (cached && !isDev()) return cached;
  const candidates = [
    ...(baseDir ? [join(baseDir, "../../dist/index.html")] : []),
    join(process.cwd(), "dist/index.html"),
  ];
  for (const file of candidates) {
    try {
      const html = await readFile(file, "utf8");
      if (!isDev()) cached = html;
      return html;
    } catch {
      /* try the next location */
    }
  }
  // Never fetch our own origin in dev: there, every path routes back to this server.
  if (isDev()) throw new Error("dist/index.html is missing: run `npm run build` first, or use `npm run dev` (Vite on :5173).");
  const res = await fetch(new URL("/index.html", origin));
  if (!res.ok) throw new Error(`could not load index.html (${res.status})`);
  cached = await res.text();
  return cached;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

interface Meta {
  title: string;
  description: string;
  image: string;
  status?: number;
}

const HOME: Meta = {
  title: "Once Around — a gift that sails the world before it reaches you",
  description:
    "Send a gift the long way round. It passes through a ring of people, each adding a wish, before it reaches the one you love. Inspired by the Kula Ring.",
  image: "/og/home.png",
};

const ROUTES: [RegExp, Partial<Meta>][] = [
  [/^\/$/, {}],
  [/^\/sea\/?$/, { title: "The Global Ring · Once Around", description: "Watch gifts sail between lit islands around the world, and add your wish as they pass." }],
  [/^\/family\/[A-Za-z]{5}\/?$/, { title: "Join our Family Ring · Once Around", description: "Scan, join, and pass the gifts around the table. Every wish travels with the gift." }],
  [/^\/family\/?$/, { title: "Start a Family Ring · Once Around" }],
  [/^\/launch\/?$/, { title: "Wrap a gift · Once Around" }],
  [/^\/kula\/?$/, { title: "About the Kula Ring · Once Around", description: "The real exchange tradition of the Massim islands of Papua New Guinea that inspired Once Around." }],
  [/^\/how-it-works\/?$/, { title: "How it works · Once Around", description: "A ring engine on Netlify Server: live presence, a tide loop, and WebSocket fan-out." }],
];

export async function renderPage(url: URL, req: Request, journeyFor: (slug: string) => Promise<Journey | null>): Promise<Response> {
  let meta: Meta = { ...HOME };
  const gift = url.pathname.match(/^\/g\/([A-Za-z0-9_-]{4,16})\/?$/);
  if (gift) {
    const j = await journeyFor(gift[1]);
    if (j) {
      const stops = j.stops.length;
      const countries = j.countries.length;
      meta = {
        title: `A gift for ${j.toName} · Once Around`,
        description:
          j.status === "sailing"
            ? `A gift for ${j.toName} is still at sea: ${stops} ${stops === 1 ? "stop" : "stops"} so far. Watch it sail home.`
            : `It sailed through ${stops + 1} islands${countries > 1 ? ` in ${countries} countries` : ""}, gathering wishes, before it reached ${j.toName}.`,
        image: `/og/gift/${j.slug}.png`,
      };
    } else {
      meta = { ...HOME, title: "A gift lost at sea · Once Around", status: 404 };
    }
  } else {
    const hit = ROUTES.find(([re]) => re.test(url.pathname));
    if (hit) meta = { ...HOME, ...hit[1] };
    else meta = { ...HOME, title: "Lost at sea · Once Around", status: 404 };
  }

  const origin = url.origin;
  const tags = [
    `<title>${esc(meta.title)}</title>`,
    `<meta name="description" content="${esc(meta.description)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="Once Around" />`,
    `<meta property="og:title" content="${esc(meta.title)}" />`,
    `<meta property="og:description" content="${esc(meta.description)}" />`,
    `<meta property="og:url" content="${esc(origin + url.pathname)}" />`,
    `<meta property="og:image" content="${esc(origin + meta.image)}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${esc(meta.title)}" />`,
    `<meta name="twitter:description" content="${esc(meta.description)}" />`,
    `<meta name="twitter:image" content="${esc(origin + meta.image)}" />`,
  ].join("\n    ");

  const html = (await template(origin)).replace(/<title>[\s\S]*?<\/title>/, "").replace("<!--meta-->", tags);
  return new Response(req.method === "HEAD" ? null : html, {
    status: meta.status ?? 200,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "public, max-age=0, must-revalidate",
    },
  });
}
