// End-to-end smoke test against a running server: a Family Ring with elves.
// Usage: node scripts/smoke.mjs [baseUrl]
import { randomBytes } from "node:crypto";

const base = process.argv[2] ?? "http://localhost:8888";
const cid = randomBytes(16).toString("hex");
const post = async (path, body) => {
  const r = await fetch(base + path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json();
  if (!r.ok) throw new Error(`${path}: ${r.status} ${j.error}`);
  return j;
};

const fam = await post("/api/family", { cid, name: "Smoke Test Host" });
console.log("family", fam.code);
const ws = new WebSocket(base.replace(/^http/, "ws") + `/ws?ring=${fam.ringId}&cid=${cid}`);
let snap = null;
const seen = [];
ws.onmessage = async (m) => {
  const msg = JSON.parse(m.data);
  if (msg.t === "snap") snap = msg.snap;
  if (msg.t === "ev") {
    seen.push(msg.ev.kind);
    console.log("ev", msg.ev.kind, msg.ev.islandName ?? msg.ev.toName ?? "");
  }
};
await new Promise((r) => (ws.onopen = r));
await post(`/api/family/${fam.code}/elves`, { cid });

const start = Date.now();
let wished = new Set();
let mine = null;
while (Date.now() - start < 70_000) {
  await new Promise((r) => setTimeout(r, 500));
  if (!snap) continue;
  for (const g of snap.gifts) {
    if (g.status === "sailing" && g.holderId === snap.you && Date.now() > 0 && !wished.has(g.id + g.stops)) {
      if (snap.now >= g.landedAt) {
        wished.add(g.id + g.stops);
        await post(`/api/gifts/${g.id}/wish`, { cid, text: "A wish from the smoke test" }).catch((e) => console.log(e.message));
      }
    }
    if (g.toId === snap.you && g.status === "arrived") mine = g.slug;
  }
  if (mine && snap.gifts.every((g) => g.status !== "sailing")) break;
}
console.log("home gift", mine, "after", ((Date.now() - start) / 1000).toFixed(1), "s");
const j = await (await fetch(`${base}/api/gift/${mine}`)).json();
console.log("journey:", j.harbour.name, "->", j.stops.map((s) => `${s.name}${s.wish ? "✎" : "·"}`).join(" -> "), "| note:", j.innerNote);
console.log("kula seen:", seen.includes("kula"));
const page = await (await fetch(`${base}/g/${mine}`)).text();
console.log("og:", page.match(/og:title" content="([^"]+)/)?.[1]);
ws.close();
process.exit(mine && seen.includes("kula") ? 0 : 1);
