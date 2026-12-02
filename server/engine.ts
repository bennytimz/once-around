// The ring engine: pure game state and rules. No I/O. The Netlify Server entry
// owns sockets, persistence and the tide loop, and calls into this.

import { createHash, randomBytes } from "node:crypto";
import type {
  Delivery,
  Echo,
  EchoStop,
  FamilyPhase,
  GiftStatus,
  GiftView,
  IslandView,
  Journey,
  JourneyStop,
  LeaderEntry,
  Ribbon,
  RingEvent,
  RingInfo,
  RingKind,
  RingSnapshot,
  Wish,
} from "../shared/types.ts";
import { LIMITS } from "../shared/types.ts";
import { ELF_NAMES, ELF_WISHES } from "./elves.ts";
import { SAILORS, SAILOR_GEO, SAILOR_RECIPIENTS, SAILOR_WISHES } from "./sailors.ts";

export const GLOBAL_RING_ID = "global";

export const TIMING = {
  global: { holdMs: 10 * 60_000, sailMs: 6_000, stops: 12, graceMs: 10_000, minStopsHome: 8 },
  family: { holdMs: 45_000, sailMs: 2_600, graceMs: 90_000 },
  becalmedMaxMs: 12 * 3600_000,
  elfMinMs: 2_600,
  elfMaxMs: 5_200,
  // Night Sailors: how long they hold a gift, how many gifts they keep at sea, how long their crossings are.
  sailorMinMs: 5_000,
  sailorMaxMs: 11_000,
  crew: { min: 3, max: 5, gapMinMs: 20_000, gapMaxMs: 45_000, stopsMin: 5, stopsMax: 8, keepMs: 20_000 },
  arrivedKeepMs: 30 * 60_000, // global arrived gifts stay in live state this long
  familyTtlMs: 36 * 3600_000,
  islandTtlMs: 30 * 24 * 3600_000,
} as const;

export const FAMILY_MAX_MEMBERS = 16;
export const MAX_LIVE_LAUNCHES = 3;

export interface Geo {
  country: string;
  countryCode: string;
  city: string;
}

export interface Island {
  id: string;
  ringId: string;
  cidHash: string;
  name: string;
  country: string;
  countryCode: string;
  city: string;
  isElf: boolean;
  /** Night Sailor glyph: a spirit of the Global Ring, never a person. Sailors are also isElf (helpers). */
  spirit?: string;
  joinedAt: number;
  lastSeen: number;
  offlineSince: number | null;
  renown: number;
}

export interface Ring {
  id: string;
  kind: RingKind;
  code: string | null;
  hostIslandId: string | null;
  islandIds: string[];
  phase: FamilyPhase;
  finale: { order: string[]; index: number } | null;
  hasElves: boolean;
  createdAt: number;
  lastActive: number;
  giftsHome: number;
}

export interface Gift {
  id: string;
  slug: string;
  ringId: string;
  ribbon: Ribbon;
  fromId: string;
  fromName: string;
  toId: string | null;
  toName: string;
  innerNote: string;
  deliver: Delivery;
  deliverAt: number | null;
  wishes: Wish[];
  route: string[];
  holderId: string | null;
  prevHolderId: string | null;
  sailedAt: number;
  landedAt: number;
  landed: boolean;
  deadlineAt: number;
  stopsTarget: number;
  status: GiftStatus;
  createdAt: number;
  arrivedAt: number | null;
  becalmedSince: number | null;
  elfActAt: number | null;
  kulaKeys: string[];
  /** Launched by a Night Sailor: theatre for the sea, never saved. */
  crew?: boolean;
  /** Snapshot of every island on the route, so the journey survives ring pruning. */
  stopsInfo?: Record<string, { name: string; country: string; countryCode: string; city: string; isElf: boolean; spirit?: string }>;
}

export interface EngineState {
  version: 1;
  rings: Record<string, Ring>;
  islands: Record<string, Island>;
  gifts: Record<string, Gift>;
  /** Global Ring homecomings, newest first (see Echo). */
  echoes?: Echo[];
}

export const MAX_ECHOES = 12;

/** Islands we lit ourselves for testing and recording are named so; their journeys never become echoes. */
export const isTestName = (name: string) => /\(test\)\s*$/i.test(name) || /^test sailor\b/i.test(name);

export class EngineError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export interface EngineHooks {
  now?: () => number;
  rand?: () => number;
  onEvent?: (ringId: string, ev: RingEvent) => void;
  onChange?: (ringId: string) => void;
  onArrive?: (gift: Gift, journey: Journey) => void;
}

const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ";

export function hashCid(cid: string): string {
  return createHash("sha256").update("once-around:" + cid).digest("hex").slice(0, 32);
}

function newId(bytes = 9): string {
  return randomBytes(bytes).toString("base64url");
}

/** 25 Dec 00:00 in the earliest time zone (UTC+14) = 24 Dec 10:00 UTC. */
export function christmasRevealAt(now: number): number | null {
  const d = new Date(now);
  const reveal = Date.UTC(d.getUTCFullYear(), 11, 24, 10, 0, 0);
  // Only meaningful until Christmas is over in the latest time zone (UTC-12).
  const over = Date.UTC(d.getUTCFullYear(), 11, 26, 12, 0, 0);
  if (now >= over) return null;
  return reveal;
}

export function cleanText(s: unknown, max: number): string {
  if (typeof s !== "string") return "";
  return s
    .normalize("NFC")
    .replace(/[\u0000-\u001f\u007f​-‏‪-‮⁦-⁩]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

export class RingEngine {
  state: EngineState;
  private now: () => number;
  private rand: () => number;
  private hooks: EngineHooks;
  private members = new Map<string, string>(); // ringId|cidHash -> islandId
  private codes = new Map<string, string>(); // family code -> ringId
  private slugs = new Map<string, string>(); // slug -> giftId
  private connections = new Map<string, number>(); // islandId -> open sockets
  private presentCache = new Map<string, boolean>();
  private crewOn = false;
  private nextCrewAt = 0;
  private wishDeck: string[] = [];
  private toDeck: string[] = [];

  constructor(hooks: EngineHooks = {}, state?: EngineState) {
    this.hooks = hooks;
    this.now = hooks.now ?? Date.now;
    this.rand = hooks.rand ?? Math.random;
    this.state = state ?? { version: 1, rings: {}, islands: {}, gifts: {} };
    this.reindex();
    this.ensureGlobalRing();
  }

  // ---------- indexing & lookups ----------

  private reindex() {
    this.members.clear();
    this.codes.clear();
    this.slugs.clear();
    for (const i of Object.values(this.state.islands)) {
      if (!i.isElf) this.members.set(`${i.ringId}|${i.cidHash}`, i.id);
    }
    for (const r of Object.values(this.state.rings)) if (r.code) this.codes.set(r.code, r.id);
    for (const g of Object.values(this.state.gifts)) this.slugs.set(g.slug, g.id);
  }

  ensureGlobalRing(): Ring {
    let ring = this.state.rings[GLOBAL_RING_ID];
    if (!ring) {
      ring = {
        id: GLOBAL_RING_ID,
        kind: "global",
        code: null,
        hostIslandId: null,
        islandIds: [],
        phase: "gathering",
        finale: null,
        hasElves: false,
        createdAt: this.now(),
        lastActive: this.now(),
        giftsHome: 0,
      };
      this.state.rings[GLOBAL_RING_ID] = ring;
    }
    return ring;
  }

  ring(ringId: string): Ring {
    const r = this.state.rings[ringId];
    if (!r) throw new EngineError("That ring has drifted away.", 404);
    return r;
  }

  ringByCode(code: string): Ring {
    const id = this.codes.get(code.toUpperCase());
    if (!id) throw new EngineError("No table with that code. Check the letters?", 404);
    return this.ring(id);
  }

  islandFor(ringId: string, cid: string): Island | null {
    const id = this.members.get(`${ringId}|${hashCid(cid)}`);
    return id ? (this.state.islands[id] ?? null) : null;
  }

  requireIsland(ringId: string, cid: string): Island {
    const i = this.islandFor(ringId, cid);
    if (!i) throw new EngineError("Join the ring first.", 403);
    return i;
  }

  giftBySlug(slug: string): Gift | null {
    const id = this.slugs.get(slug);
    return id ? (this.state.gifts[id] ?? null) : null;
  }

  private timing(ring: Ring) {
    return ring.kind === "global" ? TIMING.global : TIMING.family;
  }

  // ---------- presence ----------

  isPresent(island: Island, now = this.now()): boolean {
    if (island.isElf) return true;
    if ((this.connections.get(island.id) ?? 0) > 0) return true;
    const ring = this.state.rings[island.ringId];
    if (!ring) return false;
    if (ring.kind === "family") return now - island.lastSeen < TIMING.family.graceMs;
    return island.offlineSince !== null && now - island.offlineSince < TIMING.global.graceMs;
  }

  connect(islandId: string) {
    const island = this.state.islands[islandId];
    if (!island) return;
    this.connections.set(islandId, (this.connections.get(islandId) ?? 0) + 1);
    island.lastSeen = this.now();
    island.offlineSince = null;
    this.touchPresence(island);
  }

  disconnect(islandId: string) {
    const island = this.state.islands[islandId];
    const n = (this.connections.get(islandId) ?? 1) - 1;
    if (n <= 0) this.connections.delete(islandId);
    else this.connections.set(islandId, n);
    if (island && n <= 0) {
      island.lastSeen = this.now();
      island.offlineSince = this.now();
    }
  }

  private touchPresence(island: Island) {
    const p = this.isPresent(island);
    if (this.presentCache.get(island.id) !== p) {
      this.presentCache.set(island.id, p);
      this.changed(island.ringId);
    }
  }

  // ---------- rings & islands ----------

  private makeIsland(ring: Ring, cid: string | null, name: string, geo: Geo, isElf = false, opts: { id?: string; spirit?: string } = {}): Island {
    const now = this.now();
    const island: Island = {
      id: opts.id ?? newId(),
      ringId: ring.id,
      cidHash: cid ? hashCid(cid) : "elf:" + newId(6),
      name,
      country: cleanText(geo.country, 40) || "Somewhere at sea",
      countryCode: cleanText(geo.countryCode, 3).toUpperCase(),
      city: cleanText(geo.city, 40),
      isElf,
      joinedAt: now,
      lastSeen: now,
      offlineSince: null,
      renown: 0,
      ...(opts.spirit ? { spirit: opts.spirit } : {}),
    };
    this.state.islands[island.id] = island;
    ring.islandIds.push(island.id);
    if (!isElf) this.members.set(`${ring.id}|${island.cidHash}`, island.id);
    ring.lastActive = now;
    this.emit(ring.id, { kind: "join", islandName: name, country: island.country, isElf });
    this.changed(ring.id);
    return island;
  }

  private validName(name: unknown): string {
    const n = cleanText(name, LIMITS.name);
    if (!n) throw new EngineError("Every island needs a name.");
    return n;
  }

  joinGlobal(cid: string, name: unknown, geo: Geo): Island {
    const ring = this.ensureGlobalRing();
    const existing = this.islandFor(ring.id, cid);
    const n = this.validName(name);
    if (existing) {
      existing.name = n;
      if (geo.country) {
        existing.country = cleanText(geo.country, 40);
        existing.countryCode = cleanText(geo.countryCode, 3).toUpperCase();
        existing.city = cleanText(geo.city, 40);
      }
      existing.lastSeen = this.now();
      this.changed(ring.id);
      return existing;
    }
    return this.makeIsland(ring, cid, n, geo);
  }

  createFamily(cid: string, name: unknown, geo: Geo): { ring: Ring; island: Island } {
    const n = this.validName(name);
    let code = "";
    for (let tries = 0; tries < 50; tries++) {
      code = Array.from({ length: 5 }, () => CODE_ALPHABET[Math.floor(this.rand() * CODE_ALPHABET.length)]).join("");
      if (!this.codes.has(code)) break;
    }
    const now = this.now();
    const ring: Ring = {
      id: "fam_" + newId(),
      kind: "family",
      code,
      hostIslandId: null,
      islandIds: [],
      phase: "gathering",
      finale: null,
      hasElves: false,
      createdAt: now,
      lastActive: now,
      giftsHome: 0,
    };
    this.state.rings[ring.id] = ring;
    this.codes.set(code, ring.id);
    const island = this.makeIsland(ring, cid, n, geo);
    ring.hostIslandId = island.id;
    return { ring, island };
  }

  joinFamily(code: string, cid: string, name: unknown, geo: Geo): { ring: Ring; island: Island } {
    const ring = this.ringByCode(code);
    const existing = this.islandFor(ring.id, cid);
    if (existing) {
      if (name) existing.name = this.validName(name);
      existing.lastSeen = this.now();
      this.changed(ring.id);
      return { ring, island: existing };
    }
    const humans = ring.islandIds.filter((id) => !this.state.islands[id]?.isElf).length;
    if (humans >= FAMILY_MAX_MEMBERS) throw new EngineError("This table is full.", 409);
    if (ring.phase === "finale") throw new EngineError("This table is already unwrapping. Start a new ring!", 409);
    return { ring, island: this.makeIsland(ring, cid, this.validName(name), geo) };
  }

  /** "Practice with the elves": four clearly-labelled helper islands join and start two gifts. */
  addElves(ringId: string, cid: string): Island[] {
    const ring = this.ring(ringId);
    if (ring.kind !== "family") throw new EngineError("Elves only visit family tables.");
    const host = this.requireIsland(ringId, cid);
    if (host.id !== ring.hostIslandId) throw new EngineError("Only the host can invite the elves.", 403);
    if (ring.hasElves) throw new EngineError("The elves are already here.", 409);
    ring.hasElves = true;
    const elfGeo: Geo = { country: "North Pole", countryCode: "ELF", city: "The Workshop" };
    const elves = ELF_NAMES.map((n) => this.makeIsland(ring, null, n, elfGeo, true));
    const [pip, holly, , bramble] = elves;
    // Holly sends a red gift clockwise to the host; Bramble a gold one counterclockwise to Pip.
    // They start out in opposite directions, so they meet at once: a Kula moment.
    this.launchFrom(holly, {
      ribbon: "red",
      toIslandId: host.id,
      toName: host.name,
      wish: this.elfWish(),
      note: "A practice gift from the elves: a warm mug of cocoa, owed to you in person.",
      deliver: "asap",
    });
    this.launchFrom(bramble, {
      ribbon: "gold",
      toIslandId: pip.id,
      toName: pip.name,
      wish: this.elfWish(),
      note: "Bramble owes Pip one (1) perfectly wrapped sock.",
      deliver: "asap",
    });
    return elves;
  }

  /** Bring the Night Sailors aboard the Global Ring (once), and start their crossings. */
  ensureSailors(): Island[] {
    const ring = this.ensureGlobalRing();
    const out: Island[] = [];
    for (const s of SAILORS) {
      let isl = this.state.islands[s.id];
      if (!isl) isl = this.makeIsland(ring, null, s.name, SAILOR_GEO, true, { id: s.id, spirit: s.glyph });
      isl.name = s.name;
      isl.spirit = s.glyph;
      isl.isElf = true;
      if (!ring.islandIds.includes(isl.id)) ring.islandIds.push(isl.id);
      out.push(isl);
    }
    this.crewOn = true;
    return out;
  }

  private draw(deck: "wishDeck" | "toDeck", source: readonly string[]): string {
    // A shuffled deck: nothing repeats until every card has been used.
    if (this[deck].length === 0) {
      const d = [...source];
      for (let i = d.length - 1; i > 0; i--) {
        const j = Math.floor(this.rand() * (i + 1));
        [d[i], d[j]] = [d[j], d[i]];
      }
      this[deck] = d;
    }
    return this[deck].pop()!;
  }

  private sailorWish(): string {
    return this.draw("wishDeck", SAILOR_WISHES);
  }

  /** Keep the Global Ring alive: 3 to 5 gifts at sea, launched by the Night Sailors when needed. */
  private crewTick(now: number) {
    if (!this.crewOn) return;
    // Top up straight away if the sea has dropped below the minimum (a crossing just came home).
    for (let i = 0; i < TIMING.crew.max && this.crewLaunch(now); i++);
  }

  /** Launch one sailors' gift if the sea needs one. Returns whether it did. */
  private crewLaunch(now: number): boolean {
    const sailing = Object.values(this.state.gifts).filter((g) => g.ringId === GLOBAL_RING_ID && g.status === "sailing");
    const c = TIMING.crew;
    if (sailing.length >= c.max) return false;
    if (sailing.length >= c.min && now < this.nextCrewAt) return false;
    const busy = new Set<string>();
    for (const g of sailing) {
      if (g.crew) busy.add(g.fromId);
      if (g.holderId) busy.add(g.holderId);
    }
    const free = SAILORS.map((s) => this.state.islands[s.id]).filter((i): i is Island => !!i && !busy.has(i.id));
    if (free.length === 0) return false;
    const from = free[Math.floor(this.rand() * free.length)];
    const reds = sailing.filter((g) => g.ribbon === "red").length;
    const golds = sailing.length - reds;
    const ribbon: Ribbon = reds < golds ? "red" : golds < reds ? "gold" : this.rand() < 0.5 ? "red" : "gold";
    const stops = c.stopsMin + Math.floor(this.rand() * (c.stopsMax - c.stopsMin + 1));
    this.launchFrom(
      from,
      { ribbon, toIslandId: null, toName: this.draw("toDeck", SAILOR_RECIPIENTS), wish: this.sailorWish(), note: "", deliver: "asap" },
      { crew: true, stopsTarget: stops },
    );
    this.nextCrewAt = now + c.gapMinMs + Math.floor(this.rand() * (c.gapMaxMs - c.gapMinMs));
    return true;
  }

  private elfWish(): string {
    return ELF_WISHES[Math.floor(this.rand() * ELF_WISHES.length)];
  }

  // ---------- gifts ----------

  launch(
    ringId: string,
    cid: string,
    input: { ribbon: unknown; toName?: unknown; toIslandId?: unknown; wish: unknown; note?: unknown; deliver?: unknown },
  ): Gift {
    const ring = this.ring(ringId);
    const from = this.requireIsland(ringId, cid);
    if (input.ribbon !== "red" && input.ribbon !== "gold") throw new EngineError("Choose a red or gold ribbon.");
    const ribbon: Ribbon = input.ribbon;
    const wish = cleanText(input.wish, LIMITS.wish);
    if (!wish) throw new EngineError("Write the first wish on the tag.");
    const note = cleanText(input.note ?? "", LIMITS.note);
    const deliver: Delivery = input.deliver === "christmas" ? "christmas" : "asap";
    let toIslandId: string | null = null;
    let toName = "";
    if (ring.kind === "family") {
      const to = typeof input.toIslandId === "string" ? this.state.islands[input.toIslandId] : undefined;
      if (!to || to.ringId !== ring.id) throw new EngineError("Choose someone at the table.");
      if (to.id === from.id) throw new EngineError("A gift for yourself? Choose someone else at the table.");
      toIslandId = to.id;
      toName = to.name;
    } else {
      toName = cleanText(input.toName, LIMITS.toName);
      if (!toName) throw new EngineError("Who is this gift for?");
    }
    const live = Object.values(this.state.gifts).filter((g) => g.fromId === from.id && g.status === "sailing").length;
    if (live >= MAX_LIVE_LAUNCHES) throw new EngineError("You already have three gifts at sea. Let one reach home first.", 429);
    return this.launchFrom(from, { ribbon, toIslandId, toName, wish, note, deliver });
  }

  private launchFrom(
    from: Island,
    o: { ribbon: Ribbon; toIslandId: string | null; toName: string; wish: string; note: string; deliver: Delivery },
    extra: { crew?: boolean; stopsTarget?: number } = {},
  ): Gift {
    const ring = this.ring(from.ringId);
    const now = this.now();
    const deliverAt = o.deliver === "christmas" ? christmasRevealAt(now) : null;
    let slug = newId(6);
    while (this.slugs.has(slug)) slug = newId(6);
    const gift: Gift = {
      id: newId(),
      slug,
      ringId: ring.id,
      ribbon: o.ribbon,
      fromId: from.id,
      fromName: from.name,
      toId: o.toIslandId,
      toName: o.toName,
      innerNote: o.note,
      deliver: deliverAt ? "christmas" : "asap",
      deliverAt,
      wishes: [this.makeWish(from, o.wish, now)],
      route: [from.id],
      holderId: null,
      prevHolderId: null,
      sailedAt: now,
      landedAt: now,
      landed: true,
      deadlineAt: now,
      stopsTarget: extra.stopsTarget ?? (ring.kind === "global" ? TIMING.global.stops : 0),
      status: "sailing",
      createdAt: now,
      arrivedAt: null,
      becalmedSince: null,
      elfActAt: null,
      kulaKeys: [],
      stopsInfo: {},
      ...(extra.crew ? { crew: true } : {}),
    };
    this.recordStop(gift, from);
    this.state.gifts[gift.id] = gift;
    this.slugs.set(slug, gift.id);
    if (!extra.crew) ring.lastActive = now;
    this.emit(ring.id, { kind: "launch", giftId: gift.id, ribbon: gift.ribbon, fromName: from.name, toName: gift.toName, country: from.country });
    // The sender holds it at the harbour; it sails out at once.
    gift.holderId = from.id;
    this.advance(gift, now);
    this.changed(ring.id);
    return gift;
  }

  private makeWish(island: Island, text: string, at: number): Wish {
    return {
      islandId: island.id,
      islandName: island.name,
      country: island.country,
      countryCode: island.countryCode,
      city: island.city,
      text,
      at,
      ...(island.spirit ? { spirit: true } : island.isElf ? { elf: true } : {}),
    };
  }

  private recordStop(gift: Gift, island: Island) {
    gift.stopsInfo ??= {};
    gift.stopsInfo[island.id] = {
      name: island.name,
      country: island.country,
      countryCode: island.countryCode,
      city: island.city,
      isElf: island.isElf && !island.spirit,
      ...(island.spirit ? { spirit: island.spirit } : {}),
    };
  }

  addWish(giftId: string, cid: string, text: unknown): Gift {
    const gift = this.state.gifts[giftId];
    if (!gift) throw new EngineError("That gift has sailed on.", 404);
    const island = this.requireIsland(gift.ringId, cid);
    this.wishFrom(gift, island, cleanText(text, LIMITS.wish));
    return gift;
  }

  private wishFrom(gift: Gift, island: Island, text: string) {
    const now = this.now();
    if (gift.status !== "sailing" || gift.holderId !== island.id) throw new EngineError("This gift has already sailed on.", 409);
    if (now < gift.landedAt - 500) throw new EngineError("The gift is still sailing to you.", 409);
    if (!text) throw new EngineError("Write a wish before passing it on.");
    gift.wishes.push(this.makeWish(island, text, now));
    if (!island.spirit) {
      island.lastSeen = now;
      this.ring(gift.ringId).lastActive = now;
    }
    const ring = this.ring(gift.ringId);
    this.emit(gift.ringId, {
      kind: "wish",
      giftId: gift.id,
      ribbon: gift.ribbon,
      islandName: island.name,
      country: island.country,
      countryCode: island.countryCode,
      text: ring.kind === "global" ? text : null,
      toName: gift.toName,
      ...(island.spirit ? { spirit: true } : {}),
    });
    this.advance(gift, now);
    this.changed(gift.ringId);
  }

  /** Who sails next: the next present island in the ribbon's direction that the gift hasn't visited. */
  nextIsland(gift: Gift, now = this.now()): Island | null {
    const ring = this.ring(gift.ringId);
    const ids = ring.islandIds;
    const n = ids.length;
    if (n === 0) return null;
    const from = gift.holderId ?? gift.route[gift.route.length - 1];
    let idx = ids.indexOf(from);
    if (idx < 0) idx = 0;
    const dir = gift.ribbon === "red" ? 1 : -1;
    // Real players come first: if the next island is a Night Sailor and a person is
    // lit just beyond it, the gift goes to the person.
    let sailor: Island | null = null;
    let horizon = n;
    for (let step = 1; step < n && step <= horizon; step++) {
      const cand = this.state.islands[ids[(((idx + dir * step) % n) + n) % n]];
      if (!cand) continue;
      if (cand.id === gift.fromId || cand.id === gift.toId) continue;
      if (gift.route.includes(cand.id)) continue;
      if (!this.isPresent(cand, now)) continue;
      if (!cand.spirit) return cand;
      if (!sailor) {
        sailor = cand;
        horizon = step + 2;
      }
    }
    return sailor;
  }

  private advance(gift: Gift, now: number) {
    const ring = this.ring(gift.ringId);
    const stops = gift.route.length - 1;
    if (ring.kind === "global" && stops >= gift.stopsTarget) return this.arrive(gift, now);
    const next = this.nextIsland(gift, now);
    if (!next) {
      if (ring.kind === "family") return this.arrive(gift, now);
      // A sailors' crossing, or a gift that has already gone a long way, comes home with what it has.
      if (gift.crew || stops >= TIMING.global.minStopsHome) return this.arrive(gift, now);
      // Global: wait at sea for the next eligible island to come online.
      gift.prevHolderId = gift.holderId ?? gift.route[gift.route.length - 1];
      gift.holderId = null;
      gift.becalmedSince = now;
      gift.landed = true;
      return;
    }
    const t = this.timing(ring);
    gift.prevHolderId = gift.holderId ?? gift.route[gift.route.length - 1];
    gift.holderId = next.id;
    gift.route.push(next.id);
    this.recordStop(gift, next);
    gift.sailedAt = now;
    gift.landedAt = now + t.sailMs;
    gift.landed = false;
    gift.deadlineAt = gift.landedAt + t.holdMs;
    gift.becalmedSince = null;
    gift.elfActAt = null;
  }

  private arrive(gift: Gift, now: number) {
    const ring = this.ring(gift.ringId);
    gift.prevHolderId = gift.holderId ?? gift.route[gift.route.length - 1];
    gift.holderId = null;
    gift.landed = true;
    gift.becalmedSince = null;
    gift.arrivedAt = now;
    gift.status = gift.deliverAt && now < gift.deliverAt ? "waiting_for_christmas" : "arrived";
    if (!gift.crew) ring.giftsHome++;
    // Renown: +1 per wish that reached home, +5 to the sender.
    for (const w of gift.wishes) {
      const isl = this.state.islands[w.islandId];
      if (isl) isl.renown += 1;
    }
    const sender = this.state.islands[gift.fromId];
    if (sender) sender.renown += 5;
    const countries = new Set(gift.wishes.map((w) => w.country)).size;
    this.emit(ring.id, {
      kind: "arrive",
      giftId: gift.id,
      slug: gift.slug,
      toName: gift.toName,
      toId: gift.toId,
      fromName: gift.fromName,
      wishCount: gift.wishes.length,
      countries,
      ...(gift.crew ? { crew: true } : {}),
    });
    this.hooks.onArrive?.(gift, this.journey(gift, now));
    this.recordEcho(gift, now);
    this.changed(ring.id);
  }

  /** Add any arrived Global Ring gifts (live or archived) missing from the echoes. */
  backfillEchoes(gifts: Gift[], now = this.now()): number {
    let n = 0;
    for (const g of gifts) if (this.recordEcho(g, now)) n++;
    if (n) this.changed(GLOBAL_RING_ID);
    return n;
  }

  /** Keep a compact, public record of a Global Ring journey that came home. */
  recordEcho(gift: Gift, now = this.now()): boolean {
    if (gift.ringId !== GLOBAL_RING_ID) return false;
    const j = this.journey(gift, now);
    if (j.status !== "arrived" || j.sealed || j.arrivedAt === null) return false;
    const echoes = (this.state.echoes ??= []);
    if (echoes.some((e) => e.id === gift.id)) return false;
    if ([j.harbour, ...j.stops].some((st) => isTestName(st.name)) || isTestName(gift.fromName)) return false;
    const stop = (st: JourneyStop): EchoStop => ({
      name: st.name,
      country: st.country,
      countryCode: st.countryCode,
      wish: st.wish?.text ?? null,
      ...(st.spirit ? { spirit: true } : {}),
    });
    echoes.push({
      id: gift.id,
      ribbon: gift.ribbon,
      fromName: gift.fromName,
      toName: gift.toName,
      arrivedAt: j.arrivedAt,
      stops: [stop(j.harbour), ...j.stops.map(stop)],
      ...(gift.crew ? { crew: true } : {}),
    });
    echoes.sort((a, b) => b.arrivedAt - a.arrivedAt);
    echoes.length = Math.min(echoes.length, MAX_ECHOES);
    return echoes.some((e) => e.id === gift.id);
  }

  private checkKula(gift: Gift, island: Island) {
    const other = Object.values(this.state.gifts).find(
      (g) => g.id !== gift.id && g.status === "sailing" && g.holderId === island.id && g.landed && g.ribbon !== gift.ribbon,
    );
    if (!other) return;
    const redId = gift.ribbon === "red" ? gift.id : other.id;
    const goldId = gift.ribbon === "gold" ? gift.id : other.id;
    const key = `${redId}:${goldId}`;
    if (gift.kulaKeys.includes(key)) return;
    gift.kulaKeys.push(key);
    other.kulaKeys.push(key);
    island.renown += 3;
    this.emit(island.ringId, { kind: "kula", islandId: island.id, islandName: island.name, redId, goldId });
    this.changed(island.ringId);
  }

  // ---------- the tide ----------

  /** Advance every clock. Safe to call at any interval; also used to catch up after sleep. */
  tide(now = this.now()) {
    // Presence transitions.
    for (const island of Object.values(this.state.islands)) {
      if ((this.connections.get(island.id) ?? 0) > 0) island.lastSeen = now;
      this.touchPresence(island);
    }

    for (const gift of Object.values(this.state.gifts)) {
      if (gift.crew && gift.status === "arrived") {
        if (gift.arrivedAt !== null && now - gift.arrivedAt > TIMING.crew.keepMs) {
          this.dropGift(gift);
          this.changed(gift.ringId);
        }
        continue;
      }
      if (gift.status === "waiting_for_christmas") {
        if (gift.deliverAt !== null && now >= gift.deliverAt) {
          gift.status = "arrived";
          this.hooks.onArrive?.(gift, this.journey(gift, now));
          this.recordEcho(gift, now);
          this.changed(gift.ringId);
        }
        continue;
      }
      if (gift.status !== "sailing") continue;
      const ring = this.state.rings[gift.ringId];
      if (!ring) continue;

      if (gift.holderId === null) {
        // Becalmed at sea: look for a new island to carry it.
        const next = this.nextIsland(gift, now);
        if (next) {
          this.advance(gift, now);
          this.changed(ring.id);
        } else if (gift.becalmedSince !== null && now - gift.becalmedSince > TIMING.becalmedMaxMs) {
          this.arrive(gift, now);
        }
        continue;
      }

      const holder = this.state.islands[gift.holderId];
      if (!holder) {
        this.advance(gift, now);
        this.changed(ring.id);
        continue;
      }

      if (!gift.landed && now >= gift.landedAt) {
        gift.landed = true;
        this.emit(ring.id, { kind: "land", giftId: gift.id, islandId: holder.id });
        this.checkKula(gift, holder);
        if (holder.isElf) {
          const [lo, hi] = holder.spirit ? [TIMING.sailorMinMs, TIMING.sailorMaxMs] : [TIMING.elfMinMs, TIMING.elfMaxMs];
          gift.elfActAt = now + lo + Math.floor(this.rand() * (hi - lo));
        }
      }

      if (gift.landed && now >= gift.deadlineAt) {
        // The holder let the timer run out: the gift drifts on by itself.
        this.emit(ring.id, { kind: "drift", giftId: gift.id, islandName: holder.name });
        this.advance(gift, now);
        this.changed(ring.id);
        continue;
      }

      if (holder.isElf && gift.landed && gift.elfActAt !== null && now >= gift.elfActAt) {
        // Elves linger while a gift of the other ribbon is sailing toward them, so the two can meet.
        const incoming = Object.values(this.state.gifts).some(
          (g) => g.status === "sailing" && g.holderId === holder.id && !g.landed && g.ribbon !== gift.ribbon,
        );
        if (!incoming) this.wishFrom(gift, holder, holder.spirit ? this.sailorWish() : this.elfWish());
      }
    }

    // After arrivals, so a crossing that just came home is replaced at once.
    this.crewTick(now);
  }

  /** Remove stale family rings, homecomings already archived, and long-gone islands. */
  prune(now = this.now()) {
    for (const ring of Object.values(this.state.rings)) {
      if (ring.kind === "family" && now - ring.lastActive > TIMING.familyTtlMs) {
        for (const g of Object.values(this.state.gifts)) if (g.ringId === ring.id) this.dropGift(g);
        for (const id of ring.islandIds) delete this.state.islands[id];
        delete this.state.rings[ring.id];
      }
    }
    const global = this.ensureGlobalRing();
    for (const g of Object.values(this.state.gifts)) {
      if (g.ringId === global.id && g.status === "arrived" && g.arrivedAt !== null && now - g.arrivedAt > TIMING.arrivedKeepMs) {
        this.dropGift(g);
      }
    }
    const inUse = new Set<string>();
    for (const g of Object.values(this.state.gifts)) for (const id of g.route) inUse.add(id);
    global.islandIds = global.islandIds.filter((id) => {
      const i = this.state.islands[id];
      if (!i) return false;
      const stale = now - i.lastSeen > TIMING.islandTtlMs && i.renown === 0 && !inUse.has(id) && !this.isPresent(i, now);
      if (stale) delete this.state.islands[id];
      return !stale;
    });
    this.reindex();
  }

  private dropGift(g: Gift) {
    delete this.state.gifts[g.id];
    this.slugs.delete(g.slug);
  }

  // ---------- family finale ----------

  finale(ringId: string, cid: string, action: "start" | "next" | "prev" | "end"): Ring {
    const ring = this.ring(ringId);
    const host = this.requireIsland(ringId, cid);
    if (host.id !== ring.hostIslandId) throw new EngineError("Only the host can run the finale.", 403);
    const arrived = Object.values(this.state.gifts)
      .filter((g) => g.ringId === ringId && g.status !== "sailing")
      .sort((a, b) => (a.arrivedAt ?? 0) - (b.arrivedAt ?? 0))
      .map((g) => g.id);
    if (action === "start") {
      if (arrived.length === 0) throw new EngineError("No gifts have come home yet.", 409);
      ring.phase = "finale";
      ring.finale = { order: arrived, index: 0 };
    } else if (action === "end") {
      ring.phase = "gathering";
      ring.finale = null;
    } else if (ring.finale) {
      ring.finale.order = Array.from(new Set([...ring.finale.order, ...arrived]));
      const max = ring.finale.order.length - 1;
      ring.finale.index = Math.max(0, Math.min(max, ring.finale.index + (action === "next" ? 1 : -1)));
    }
    ring.lastActive = this.now();
    this.emit(ringId, { kind: "finale", index: ring.finale?.index ?? -1, giftId: ring.finale ? ring.finale.order[ring.finale.index] : null });
    this.changed(ringId);
    return ring;
  }

  // ---------- views ----------

  islandView(i: Island, seat: number, now: number): IslandView {
    return {
      id: i.id,
      name: i.name,
      country: i.country,
      countryCode: i.countryCode,
      city: i.city,
      online: this.isPresent(i, now),
      renown: i.renown,
      isElf: i.isElf && !i.spirit,
      ...(i.spirit ? { spirit: i.spirit } : {}),
      seat,
    };
  }

  giftView(g: Gift, viewerId: string | null): GiftView {
    const v: GiftView = {
      id: g.id,
      slug: g.slug,
      ribbon: g.ribbon,
      fromId: g.fromId,
      fromName: g.fromName,
      toId: g.toId,
      toName: g.toName,
      route: g.route,
      holderId: g.holderId,
      prevHolderId: g.prevHolderId,
      sailedAt: g.sailedAt,
      landedAt: g.landedAt,
      deadlineAt: g.deadlineAt,
      status: g.status,
      stopsTarget: g.stopsTarget,
      ...(g.crew ? { crew: true } : {}),
      stops: g.route.length - 1,
      wishCount: g.wishes.length,
      countries: Array.from(new Set(g.wishes.map((w) => w.country))),
      arrivedAt: g.arrivedAt,
    };
    if (viewerId && g.holderId === viewerId && g.status === "sailing") v.wishes = g.wishes;
    return v;
  }

  snapshot(ringId: string, viewerCid: string | null): RingSnapshot {
    const now = this.now();
    const ring = this.ring(ringId);
    const you = viewerCid ? this.islandFor(ringId, viewerCid) : null;
    const gifts = Object.values(this.state.gifts).filter((g) => g.ringId === ringId);
    const routeIds = new Set<string>();
    for (const g of gifts) if (g.status === "sailing") for (const id of g.route) routeIds.add(id);

    let islands: IslandView[] = ring.islandIds
      .map((id, seat) => ({ i: this.state.islands[id], seat }))
      .filter((x) => !!x.i)
      .map(({ i, seat }) => this.islandView(i, seat, now));
    if (ring.kind === "global") {
      // Keep the map readable: lit islands, islands on a live route, keepers of renown, and you.
      islands = islands
        .filter((i) => i.online || routeIds.has(i.id) || i.renown > 0 || i.id === you?.id)
        .sort((a, b) => Number(b.online) - Number(a.online) || b.renown - a.renown)
        .slice(0, 72)
        .sort((a, b) => a.seat - b.seat);
    }
    const shownGifts = gifts
      .filter((g) => ring.kind === "family" || g.status === "sailing" || (g.arrivedAt !== null && now - g.arrivedAt < TIMING.arrivedKeepMs))
      .map((g) => this.giftView(g, you?.id ?? null));

    const lit = ring.islandIds.map((id) => this.state.islands[id]).filter((i) => i && this.isPresent(i, now));
    const leaders: LeaderEntry[] =
      ring.kind === "global"
        ? ring.islandIds
            .map((id) => this.state.islands[id])
            .filter((i) => i && i.renown > 0 && !i.isElf)
            .sort((a, b) => b.renown - a.renown)
            .slice(0, 8)
            .map((i) => ({ name: i.name, country: i.country, renown: i.renown }))
        : [];
    const t = this.timing(ring);
    const info: RingInfo = {
      id: ring.id,
      kind: ring.kind,
      code: ring.code,
      hostIslandId: ring.hostIslandId,
      phase: ring.phase,
      finale: ring.finale,
      holdMs: t.holdMs,
      sailMs: t.sailMs,
      hasElves: ring.hasElves,
    };
    return {
      ring: info,
      islands,
      gifts: shownGifts,
      stats: {
        islandsLit: lit.filter((i) => !i.isElf).length,
        giftsAtSea: gifts.filter((g) => g.status === "sailing").length,
        countries: new Set(lit.filter((i) => !i.isElf).map((i) => i.country)).size,
        giftsHome: ring.giftsHome,
        sailors: ring.islandIds.filter((id) => this.state.islands[id]?.spirit).length,
      },
      leaders,
      ticker:
        ring.kind === "global"
          ? gifts
              .flatMap((g) => g.wishes.map((w) => ({ w, g })))
              .sort((a, b) => b.w.at - a.w.at)
              .slice(0, 14)
              .map(({ w, g }) => ({
                islandName: w.islandName,
                country: w.country,
                countryCode: w.countryCode,
                text: w.text,
                toName: g.toName,
                ribbon: g.ribbon,
                at: w.at,
                ...(w.spirit ? { spirit: true } : {}),
              }))
          : [],
      echoes: ring.kind === "global" ? (this.state.echoes ?? []) : [],
      you: you?.id ?? null,
      now,
    };
  }

  journey(g: Gift, now = this.now()): Journey {
    const ring = this.state.rings[g.ringId];
    const info = (id: string) => {
      const live = this.state.islands[id];
      const s = g.stopsInfo?.[id];
      return {
        name: live?.name ?? s?.name ?? "An island",
        country: live?.country ?? s?.country ?? "",
        countryCode: live?.countryCode ?? s?.countryCode ?? "",
        city: live?.city ?? s?.city ?? "",
        isElf: live ? live.isElf && !live.spirit : (s?.isElf ?? false),
        ...((live?.spirit ?? s?.spirit) ? { spirit: live?.spirit ?? s?.spirit } : {}),
      };
    };
    // A Christmas gift opens once its moment has passed, even if the tide hasn't run yet.
    const status: GiftStatus = g.status === "waiting_for_christmas" && g.deliverAt !== null && now >= g.deliverAt ? "arrived" : g.status;
    const sealed = status !== "arrived";
    const wishByIsland = new Map(g.wishes.map((w) => [w.islandId, w]));
    const stopOf = (id: string): JourneyStop => ({
      islandId: id,
      ...info(id),
      wish: sealed ? null : (wishByIsland.get(id) ?? null),
    });
    const visited = g.status === "sailing" && g.holderId ? g.route.slice(0, -1) : g.route;
    return {
      id: g.id,
      slug: g.slug,
      ribbon: g.ribbon,
      ringKind: ring?.kind ?? (g.ringId === GLOBAL_RING_ID ? "global" : "family"),
      fromName: g.fromName,
      toName: g.toName,
      status,
      stopsTarget: g.stopsTarget,
      launchedAt: g.createdAt,
      arrivedAt: g.arrivedAt,
      deliver: g.deliver,
      revealAfter: g.deliverAt,
      sealed,
      harbour: stopOf(g.route[0]),
      stops: visited.slice(1).map(stopOf),
      innerNote: sealed ? null : g.innerNote || null,
      countries: Array.from(new Set(g.wishes.map((w) => w.country).filter(Boolean))),
      now,
    };
  }

  // ---------- plumbing ----------

  private emit(ringId: string, ev: RingEvent) {
    this.hooks.onEvent?.(ringId, ev);
  }

  private changed(ringId: string) {
    this.hooks.onChange?.(ringId);
  }

  /**
   * What is saved: everything except the Night Sailors' own crossings (theatre,
   * rebuilt on wake) and their bookkeeping, so a sea kept busy by sailors alone
   * produces the same saved state, and no writes.
   */
  serialize(): EngineState {
    const s = this.state;
    const gifts: Record<string, Gift> = {};
    for (const [id, g] of Object.entries(s.gifts)) if (!g.crew) gifts[id] = g;
    const islands: Record<string, Island> = {};
    for (const [id, i] of Object.entries(s.islands)) islands[id] = i.spirit ? { ...i, renown: 0, lastSeen: 0, joinedAt: 0, offlineSince: null } : i;
    return { ...s, gifts, islands, echoes: (s.echoes ?? []).filter((e) => !e.crew) };
  }
}
