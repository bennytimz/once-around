// Renders submission/primitive.png: how Once Around uses Netlify Server,
// with an inset of real live state captured from the running server.
// Usage: node scripts/primitive.mjs [baseUrl]
import { randomBytes } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { initWasm, Resvg } from "@resvg/resvg-wasm";

const base = process.argv[2] ?? "https://once-around.netlify.app";
const cid = randomBytes(16).toString("hex");
const post = async (path, body) => {
  const r = await fetch(base + path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json();
  if (!r.ok) throw new Error(`${path}: ${r.status} ${j.error}`);
  return j;
};

// 1. Capture real state: a practice table with the elves, a few seconds in.
const fam = await post("/api/family", { cid, name: "Diagram host" });
const ws = new WebSocket(base.replace(/^http/, "ws") + `/ws?ring=${fam.ringId}&cid=${cid}`);
let snap = null;
const events = [];
ws.onmessage = (m) => {
  const msg = JSON.parse(m.data);
  if (msg.t === "snap") snap = msg.snap;
  if (msg.t === "ev") events.push(msg.ev.kind);
};
await new Promise((r) => (ws.onopen = r));
await post(`/api/family/${fam.code}/elves`, { cid });
const t0 = Date.now();
while (Date.now() - t0 < 20_000 && !(events.includes("kula") && snap?.gifts.some((g) => g.status === "sailing" && g.landedAt > snap.now))) {
  await new Promise((r) => setTimeout(r, 250));
}
const hello = await (await fetch(base + "/api/hello")).json();
ws.close();
const captured = new Date().toISOString().replace("T", " ").slice(0, 16) + " UTC";
console.log("captured", fam.code, events.join(","), snap.gifts.length, "gifts");

// 2. Draw.
const C = { night: "#0B1A2B", deep: "#07121f", sea: "#123150", cream: "#F5EDE0", kraft: "#ECDCBC", ink: "#2A211C", ink2: "#5A4A3E", red: "#C8323C", gold: "#D9A441", amber: "#F4B860", pine: "#1F3D36", frost: "#DCE8F0" };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const T = (x, y, s, { f = "Instrument Sans", w = 500, size = 22, fill = C.cream, anchor = "start", ls = 0, style = "normal" } = {}) =>
  `<text x="${x}" y="${y}" font-family="${f}" font-weight="${w}" font-style="${style}" font-size="${size}" fill="${fill}" text-anchor="${anchor}" letter-spacing="${ls}">${esc(s)}</text>`;
const card = (x, y, w, h, fill, stroke = "none") => `<rect x="${x + 6}" y="${y + 8}" width="${w}" height="${h}" rx="6" fill="#000" opacity=".28"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`;
const arrow = (x1, y1, x2, y2, both = true) =>
  `<path d="M${x1} ${y1} L${x2} ${y2}" stroke="${C.amber}" stroke-width="3" fill="none" marker-end="url(#ah)" ${both ? 'marker-start="url(#as)"' : ""}/>`;

const clients = [
  ["TV · host screen", "the table, QR code to join", 210],
  ["Phones", "controllers: wish, pass, unwrap", 400],
  ["Any browser", "/sea · /g/:slug gift links", 590],
];
const engine = [
  ["Ring engine", "rings · islands · gifts · renown, in memory"],
  ["Tide loop · every 1 s", "land · drift on deadline · elves · Kula moments"],
  ["Presence", "an island is lit while its socket is open"],
  ["Geo + REST + OG", "getContext().geo labels islands · OG images"],
];

// Inset: the captured ring.
const ix = 1140, iy = 450, iw = 410, ih = 450;
const cx = ix + iw / 2, cy = iy + 196, rx = 150, ry = 84;
const islands = [...snap.islands].sort((a, b) => a.seat - b.seat);
const pos = new Map(islands.map((isl, i) => {
  const a = -Math.PI / 2 + (i / islands.length) * Math.PI * 2;
  return [isl.id, [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]];
}));
const giftDots = snap.gifts.map((g) => {
  let p = g.holderId && pos.get(g.holderId);
  if (g.status === "sailing" && g.prevHolderId && g.holderId && snap.now < g.landedAt) {
    const a = pos.get(g.prevHolderId), b = pos.get(g.holderId);
    const k = Math.max(0, Math.min(1, (snap.now - g.sailedAt) / (g.landedAt - g.sailedAt)));
    p = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  }
  if (!p) return "";
  const col = g.ribbon === "red" ? C.red : C.gold;
  return `<g transform="translate(${p[0] + (g.ribbon === "red" ? -9 : 9)},${p[1] - 20})"><rect x="-9" y="-9" width="18" height="18" fill="${C.pine}" stroke="${C.cream}" stroke-width="1.5"/><rect x="-2.5" y="-9" width="5" height="18" fill="${col}"/><rect x="-9" y="-2.5" width="18" height="5" fill="${col}"/></g>`;
}).join("");
const sailing = snap.gifts.filter((g) => g.status === "sailing").length;
const home = snap.gifts.filter((g) => g.status === "arrived").length;
const kulas = events.filter((e) => e === "kula").length;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1000" viewBox="0 0 1600 1000">
<defs>
  <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.deep}"/><stop offset=".7" stop-color="${C.night}"/><stop offset="1" stop-color="${C.sea}"/></linearGradient>
  <marker id="ah" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0 L10 5 L0 10 Z" fill="${C.amber}"/></marker>
  <marker id="as" viewBox="0 0 10 10" refX="2" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M10 0 L0 5 L10 10 Z" fill="${C.amber}"/></marker>
</defs>
<rect width="1600" height="1000" fill="url(#sky)"/>
${[0, 1, 2].map((i) => `<path d="M0 ${930 + i * 22} Q200 ${910 + i * 22} 400 ${930 + i * 22} T800 ${930 + i * 22} T1200 ${930 + i * 22} T1600 ${930 + i * 22} V1000 H0 Z" fill="${["#0f2b45", "#163a5a", "#1f4b73"][i]}"/>`).join("")}
${Array.from({ length: 40 }, (_, i) => `<circle cx="${(i * 397) % 1600}" cy="${(i * 211) % 150 + 12}" r="${(i % 3) * 0.6 + 0.8}" fill="${C.frost}" opacity=".5"/>`).join("")}
<circle cx="1500" cy="70" r="26" fill="${C.cream}"/><circle cx="1509" cy="64" r="22" fill="${C.deep}" opacity=".18"/>

${T(70, 92, "How Once Around uses Netlify Server", { f: "Fraunces", w: 600, size: 52 })}
${T(72, 134, "One long-lived Node.js process is the whole game: it holds every ring, keeps time for every gift, and talks to every screen.", { size: 22, fill: C.frost })}

${clients.map(([h, sub, y]) => `${card(70, y - 62, 330, 124, C.cream)}${T(235, y - 12, h, { f: "Fraunces", w: 600, size: 30, fill: C.ink, anchor: "middle" })}${T(235, y + 24, sub, { size: 19, fill: C.ink2, anchor: "middle" })}`).join("")}
${arrow(404, 210, 512, 330)}${arrow(404, 400, 512, 400)}${arrow(404, 590, 512, 470)}
${T(458, 386, "WebSockets", { f: "Caveat", w: 600, size: 30, fill: C.amber, anchor: "middle" })}
${T(458, 520, "+ HTTPS", { f: "Caveat", w: 600, size: 26, fill: C.amber, anchor: "middle" })}

${card(520, 180, 560, 600, C.pine, "#14291f")}
${T(800, 232, "Netlify Server", { f: "Fraunces", w: 600, size: 40, anchor: "middle" })}
${T(800, 266, "upgradeWebSocket() · onStart · onShutdown · getContext()", { size: 19, fill: C.frost, anchor: "middle" })}
${engine.map(([h, sub], i) => `${card(552, 296 + i * 118, 496, 96, C.cream)}${T(800, 336 + i * 118, h, { w: 600, size: 26, fill: C.ink, anchor: "middle" })}${T(800, 370 + i * 118, sub, { size: 19, fill: C.ink2, anchor: "middle" })}`).join("")}

${card(1190, 200, 320, 200, C.amber)}
${T(1350, 256, "Netlify Blobs", { f: "Fraunces", w: 600, size: 34, fill: C.ink, anchor: "middle" })}
${T(1350, 296, "the whole sea, written through", { size: 19, fill: C.ink, anchor: "middle" })}
${T(1350, 324, "every homecoming archived", { size: 19, fill: C.ink, anchor: "middle" })}
${T(1350, 362, "catch-up after scale-to-zero", { f: "Caveat", w: 600, size: 26, fill: C.red, anchor: "middle" })}
${arrow(1084, 300, 1186, 300)}
${T(1135, 286, "1 s debounce", { f: "Caveat", w: 600, size: 22, fill: C.amber, anchor: "middle" })}

${card(ix, iy, iw, ih, C.kraft)}
<circle cx="${ix + 24}" cy="${iy + 26}" r="7" fill="${C.night}"/>
${T(ix + 42, iy + 34, "LIVE FROM PRODUCTION", { w: 600, size: 17, fill: C.red, ls: 3 })}
${T(ix + 42, iy + 60, `captured ${captured}`, { size: 16, fill: C.ink2 })}
<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="none" stroke="${C.red}" stroke-width="2" stroke-dasharray="6 7" opacity=".7"/>
<ellipse cx="${cx}" cy="${cy}" rx="${rx - 18}" ry="${ry - 14}" fill="none" stroke="${C.gold}" stroke-width="2" stroke-dasharray="2 7" opacity=".8"/>
${islands.map((isl) => { const [x, y] = pos.get(isl.id); return `<ellipse cx="${x}" cy="${y + 6}" rx="22" ry="7" fill="#000" opacity=".2"/><path d="M${x - 20} ${y + 6} Q${x} ${y - 16} ${x + 20} ${y + 6} Z" fill="${C.pine}"/><rect x="${x - 4}" y="${y - 6}" width="8" height="7" fill="${isl.online ? C.amber : "#55616b"}"/>${T(x, y + 26, isl.name.replace(/^Elf /, ""), { size: 14, fill: C.ink, anchor: "middle", w: 600 })}`; }).join("")}
${giftDots}
${T(ix + 22, iy + 330, `Table ${fam.code} · ${islands.length} islands (${islands.filter((i) => i.isElf).length} elves)`, { size: 18, fill: C.ink, w: 600 })}
${T(ix + 22, iy + 358, `${sailing} gifts sailing · ${home} home · ${kulas} Kula moment${kulas === 1 ? "" : "s"}`, { size: 18, fill: C.ink })}
${T(ix + 22, iy + 386, `tide turned ${hello.tides.toLocaleString("en")} times · up ${Math.round(hello.uptimeS / 60)} min`, { size: 18, fill: C.ink })}
${T(ix + 22, iy + 414, `${hello.sockets} open socket${hello.sockets === 1 ? "" : "s"} · geo: ${hello.geo.city || "?"}, ${hello.geo.country || "?"}`, { size: 18, fill: C.ink2 })}

${T(70, 832, "Deadlines are absolute timestamps, so a sleeping server wakes, loads the sea from Blobs", { size: 21, fill: C.frost })}
${T(70, 862, "and runs one tide to catch up. Clients reconnect with backoff and re-sync a full snapshot;", { size: 21, fill: C.frost })}
${T(70, 892, "a restart closes sockets with code 1012 and everyone comes straight back.", { size: 21, fill: C.frost })}
${T(1550, 962, "once-around.netlify.app", { f: "Caveat", w: 600, size: 30, fill: C.amber, anchor: "end" })}
</svg>`;

await initWasm(readFileSync("node_modules/@resvg/resvg-wasm/index_bg.wasm"));
const fontBuffers = ["fr600", "fr400i", "is500", "cv600"].map((f) => readFileSync(`server/fonts/${f}.ttf`));
const png = new Resvg(svg, { font: { fontBuffers, defaultFontFamily: "Instrument Sans", loadSystemFonts: false } }).render().asPng();
mkdirSync("submission", { recursive: true });
writeFileSync("submission/primitive.png", png);
console.log("wrote submission/primitive.png", Math.round(png.length / 1024), "KB");
process.exit(0);
