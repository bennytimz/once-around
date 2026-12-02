// Once Around — the ring engine, running on Netlify Server.
//
// One long-lived Node process holds every ring in memory, runs a 1-second
// "tide" that moves gifts on when their timers run out, fans out live state
// over WebSockets, and writes through to Netlify Blobs so a cold start can
// pick up exactly where the sea left off.

import { onShutdown, onStart, upgradeWebSocket, type Config, type Context } from "@netlify/server";
import { EngineError, GLOBAL_RING_ID, RingEngine, cleanText, type Geo } from "../../server/engine.ts";
import { Hub, type Conn } from "../../server/hub.ts";
import { createSaver, loadArchivedGifts, loadGift, loadState, saveGift } from "../../server/store.ts";
import { PURGE_GLOBAL } from "../../server/purge.ts";
import { allow, isUnkind, sweepBuckets, type RuleName } from "../../server/guard.ts";
import { renderPage, setPagesBaseDir } from "../../server/pages.ts";
import { ogGiftImage, ogHomeImage, setOgBaseDir } from "../../server/og.ts";
import type { Gift } from "../../server/engine.ts";
import type { ClientMessage } from "../../shared/types.ts";

export const config: Config = {
  // The ring lives in this instance's memory, so keep the sea in one place.
  scale: { max: 1 },
  includedFiles: ["../../dist/index.html", "../../server/fonts/*", "../../node_modules/@resvg/resvg-wasm/index_bg.wasm"],
};

setPagesBaseDir(import.meta.dirname);
setOgBaseDir(import.meta.dirname);

// ---------- engine, hub, persistence ----------

let engine: RingEngine;
const hub = new Hub(() => engine);
const saver = createSaver(() => engine.serialize());
const archive = new Map<string, Gift>(); // recently read homecomings
let tideTimer: ReturnType<typeof setInterval> | null = null;
let ready: Promise<void> | null = null;

function boot(): Promise<void> {
  ready ??= (async () => {
    const state = await loadState().catch((err) => {
      console.error("[boot] could not load state", err);
      return null;
    });
    engine = new RingEngine(
      {
        onEvent: (ringId, ev) => hub.event(ringId, ev),
        onChange: (ringId) => {
          hub.changed(ringId);
          saver.schedule();
        },
        onArrive: (gift) => {
          archive.set(gift.slug, structuredClone(gift));
          saveGift(gift).catch((err) => console.error("[store] gift save failed", err));
        },
      },
      state ?? undefined,
    );
    // Catch up: drift anything whose deadline passed while the server slept.
    engine.tide();
    engine.prune();
    const purged = engine.purgeGlobal(PURGE_GLOBAL.islands, PURGE_GLOBAL.gifts);
    if (purged.islands || purged.gifts) console.log(`[boot] cleared test seeding: ${purged.islands} islands, ${purged.gifts} gifts`);
    // Echoes: rebuild the record of real Global Ring homecomings from the archive.
    const archived = await loadArchivedGifts().catch((err) => {
      console.error("[boot] could not read archived gifts", err);
      return [];
    });
    const added = engine.backfillEchoes([...Object.values(engine.state.gifts), ...archived]);
    if (added) console.log(`[boot] ${added} past journeys added to the echoes`);
    saver.schedule();
    const gifts = Object.keys(engine.state.gifts).length;
    console.log(`[boot] the sea is awake: ${Object.keys(engine.state.rings).length} rings, ${gifts} live gifts`);
    tideTimer = setInterval(tide, 1000);
  })();
  return ready;
}

let tideCount = 0;
const bootedAt = Date.now();
function tide() {
  try {
    engine.tide();
    if (++tideCount % 600 === 0) {
      engine.prune();
      sweepBuckets();
      if (archive.size > 300) archive.clear();
    }
  } catch (err) {
    console.error("[tide]", err);
  }
}

onStart(async () => {
  await boot();
});

onShutdown(async ({ drained }) => {
  if (tideTimer) clearInterval(tideTimer);
  hub.closeAll(1012, "The tide is turning. Reconnecting…");
  await saver.flush();
  await drained;
  await saver.flush();
});

// ---------- helpers ----------

const JSON_HEADERS = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" };

function json(data: unknown, status = 200, extra: Record<string, string> = {}) {
  return new Response(JSON.stringify(data), { status, headers: { ...JSON_HEADERS, ...extra } });
}

function fail(message: string, status = 400) {
  return json({ error: message }, status);
}

function geoOf(context: Context): Geo {
  const g = context.geo;
  return {
    country: g?.country?.name ?? "",
    countryCode: g?.country?.code ?? "",
    city: g?.city ?? "",
  };
}

async function body(req: Request): Promise<Record<string, unknown>> {
  const text = await req.text();
  if (text.length > 4096) throw new EngineError("That message is too big for the boat.", 413);
  try {
    const v = JSON.parse(text || "{}");
    return v && typeof v === "object" ? v : {};
  } catch {
    throw new EngineError("Malformed request.");
  }
}

function cidOf(b: Record<string, unknown>): string {
  const cid = b.cid;
  if (typeof cid !== "string" || !/^[a-f0-9]{32}$/.test(cid)) throw new EngineError("Missing island key.", 401);
  return cid;
}

function kind(...texts: unknown[]) {
  if (isUnkind(...texts)) throw new EngineError("Let's keep the tags kind. Try different words?", 422);
}

function limit(rule: RuleName, ip: string) {
  if (!allow(rule, ip)) throw new EngineError("The sea needs a moment. Try again shortly.", 429);
}

// ---------- WebSocket ----------

function openSocket(req: Request, url: URL, context: Context): Response {
  limit("ws", context.ip);
  const ringId = cleanText(url.searchParams.get("ring"), 40) || GLOBAL_RING_ID;
  if (!engine.state.rings[ringId]) return fail("That ring has drifted away.", 404);
  const rawCid = url.searchParams.get("cid");
  const cid = rawCid && /^[a-f0-9]{32}$/.test(rawCid) ? rawCid : null;

  const { socket, response } = upgradeWebSocket(req, { idleTimeout: 30 });
  const island = cid ? engine.islandFor(ringId, cid) : null;
  const conn: Conn = { socket, ringId, cid, islandId: island?.id ?? null };

  socket.onopen = () => {
    hub.join(conn);
    if (conn.islandId) engine.connect(conn.islandId);
    hub.sendSnapshot(conn);
  };
  socket.onmessage = (event) => {
    if (typeof event.data !== "string" || event.data.length > 512) return;
    let msg: ClientMessage;
    try {
      msg = JSON.parse(event.data);
    } catch {
      return;
    }
    if (msg.t === "ping") hub.send(conn, { t: "pong", now: Date.now() });
    else if (msg.t === "hello") {
      // The client joined the ring after opening the socket: attach their island.
      if (!conn.islandId && conn.cid) {
        const i = engine.islandFor(ringId, conn.cid);
        if (i) {
          conn.islandId = i.id;
          engine.connect(i.id);
        }
      }
      hub.sendSnapshot(conn);
    }
  };
  socket.onclose = () => {
    hub.leave(conn);
    if (conn.islandId) engine.disconnect(conn.islandId);
  };
  return response;
}

// ---------- REST API ----------

async function api(req: Request, url: URL, context: Context): Promise<Response> {
  const ip = context.ip || "unknown";
  limit("api", ip);
  const parts = url.pathname.split("/").filter(Boolean).slice(1); // drop "api"
  const method = req.method;

  // GET /api/hello — clock sync & health
  if (method === "GET" && parts[0] === "hello") {
    return json({ now: Date.now(), sockets: hub.size, uptimeS: Math.round((Date.now() - bootedAt) / 1000), tides: tideCount, geo: geoOf(context) });
  }

  // GET /api/sea — the Global Ring, for watch mode before the socket connects
  if (method === "GET" && parts[0] === "sea") {
    return json(engine.snapshot(GLOBAL_RING_ID, url.searchParams.get("cid")));
  }

  // POST /api/global/join
  if (method === "POST" && parts[0] === "global" && parts[1] === "join") {
    limit("join", ip);
    const b = await body(req);
    kind(b.name);
    const island = engine.joinGlobal(cidOf(b), b.name, geoOf(context));
    return json({ ringId: GLOBAL_RING_ID, islandId: island.id, country: island.country, city: island.city });
  }

  // POST /api/family — start a Family Ring
  if (method === "POST" && parts[0] === "family" && parts.length === 1) {
    limit("family", ip);
    const b = await body(req);
    kind(b.name);
    const { ring, island } = engine.createFamily(cidOf(b), b.name, geoOf(context));
    return json({ ringId: ring.id, code: ring.code, islandId: island.id });
  }

  if (parts[0] === "family" && parts[1]) {
    const code = cleanText(parts[1], 5).toUpperCase();
    // GET /api/family/:code
    if (method === "GET" && parts.length === 2) {
      const ring = engine.ringByCode(code);
      const cid = url.searchParams.get("cid");
      const you = cid ? engine.islandFor(ring.id, cid) : null;
      return json({ ringId: ring.id, code: ring.code, you: you?.id ?? null, host: you?.id === ring.hostIslandId });
    }
    if (method === "POST") {
      const b = await body(req);
      const cid = cidOf(b);
      // POST /api/family/:code/join
      if (parts[2] === "join") {
        limit("join", ip);
        kind(b.name);
        const { ring, island } = engine.joinFamily(code, cid, b.name, geoOf(context));
        return json({ ringId: ring.id, code: ring.code, islandId: island.id, host: island.id === ring.hostIslandId });
      }
      const ring = engine.ringByCode(code);
      // POST /api/family/:code/elves
      if (parts[2] === "elves") {
        engine.addElves(ring.id, cid);
        return json({ ok: true });
      }
      // POST /api/family/:code/finale {action}
      if (parts[2] === "finale") {
        const action = b.action;
        if (action !== "start" && action !== "next" && action !== "prev" && action !== "end") return fail("Unknown action.");
        const r = engine.finale(ring.id, cid, action);
        return json({ finale: r.finale, phase: r.phase });
      }
    }
  }

  // POST /api/gifts — launch
  if (method === "POST" && parts[0] === "gifts" && parts.length === 1) {
    limit("launch", ip);
    const b = await body(req);
    kind(b.wish, b.toName, b.note);
    const ringId = typeof b.ringId === "string" ? b.ringId : GLOBAL_RING_ID;
    const gift = engine.launch(ringId, cidOf(b), {
      ribbon: b.ribbon,
      toName: b.toName,
      toIslandId: b.toIslandId,
      wish: b.wish,
      note: b.note,
      deliver: b.deliver,
    });
    return json({ id: gift.id, slug: gift.slug, status: gift.status });
  }

  // POST /api/gifts/:id/wish
  if (method === "POST" && parts[0] === "gifts" && parts[2] === "wish") {
    limit("wish", ip);
    const b = await body(req);
    kind(b.text);
    const gift = engine.addWish(cleanText(parts[1], 24), cidOf(b), b.text);
    return json({ ok: true, status: gift.status });
  }

  // GET /api/gift/:slug — the journey, for the homecoming page
  if (method === "GET" && parts[0] === "gift" && parts[1]) {
    const gift = await findGift(parts[1]);
    if (!gift) return fail("We couldn't find that gift. It may still be wrapped somewhere.", 404);
    return json(engine.journey(gift));
  }

  return fail("Nothing sails here.", 404);
}

async function findGift(slug: string): Promise<Gift | null> {
  const clean = cleanText(slug, 16);
  const live = engine.giftBySlug(clean);
  if (live) return live;
  const cached = archive.get(clean);
  if (cached) return cached;
  const stored = await loadGift(clean).catch(() => null);
  if (stored) archive.set(clean, stored);
  return stored;
}

// ---------- the handler ----------

export default async function handler(req: Request, context: Context): Promise<Response> {
  await boot();
  const url = new URL(req.url);
  const path = url.pathname;
  try {
    if (path === "/ws") {
      if (req.headers.get("upgrade")?.toLowerCase() !== "websocket") return fail("Connect with a WebSocket.", 426);
      return openSocket(req, url, context);
    }
    if (path.startsWith("/api/")) return await api(req, url, context);
    if (path === "/og/home.png") {
      limit("og", context.ip);
      return await ogHomeImage();
    }
    const og = path.match(/^\/og\/gift\/([A-Za-z0-9_-]{4,16})\.png$/);
    if (og) {
      limit("og", context.ip);
      const gift = await findGift(og[1]);
      if (!gift) return new Response("Not found", { status: 404 });
      return await ogGiftImage(engine.journey(gift));
    }
    if (req.method === "GET" || req.method === "HEAD") {
      return await renderPage(url, req, async (slug) => {
        const g = await findGift(slug);
        return g ? engine.journey(g) : null;
      });
    }
    return fail("Nothing sails here.", 404);
  } catch (err) {
    if (err instanceof EngineError) return fail(err.message, err.status);
    console.error("[handler]", path, err);
    return fail("A wave knocked that over. Please try again.", 500);
  }
}
