import { describe, expect, it } from "vitest";
import { RingEngine, TIMING, GLOBAL_RING_ID, christmasRevealAt, type EngineState } from "../server/engine.ts";
import type { RingEvent } from "../shared/types.ts";

const geo = (country = "Nigeria", code = "NG", city = "Lagos") => ({ country, countryCode: code, city });

function setup(start = Date.UTC(2026, 11, 5, 12)) {
  let t = start;
  const events: RingEvent[] = [];
  const arrived: string[] = [];
  let r = 0.42;
  const engine = new RingEngine({
    now: () => t,
    rand: () => r,
    onEvent: (_ring, ev) => events.push(ev),
    onArrive: (g) => arrived.push(g.id),
  });
  return {
    engine,
    events,
    arrived,
    advance(ms: number, step = 250) {
      const end = t + ms;
      while (t < end) {
        t = Math.min(end, t + step);
        engine.tide(t);
      }
    },
    set(ms: number) {
      t = ms;
    },
    get t() {
      return t;
    },
    setRand(v: number) {
      r = v;
    },
  };
}

/** A family table of `n` humans, all connected. Returns cids in seat order. */
function family(engine: RingEngine, n: number) {
  const cids = Array.from({ length: n }, (_, i) => `cid-${i}`);
  const { ring, island: host } = engine.createFamily(cids[0], "Mum", geo());
  engine.connect(host.id);
  const islands = [host];
  for (let i = 1; i < n; i++) {
    const { island } = engine.joinFamily(ring.code!, cids[i], ["Dad", "Tobi", "Ada", "Kemi", "Femi"][i - 1] ?? `P${i}`, geo());
    engine.connect(island.id);
    islands.push(island);
  }
  return { ring, cids, islands };
}

/** Lands the gift on its holder and has that holder write a wish. */
function holderWishes(h: ReturnType<typeof setup>, giftId: string, cidOf: (islandId: string) => string, text = "Merry Christmas") {
  const g = h.engine.state.gifts[giftId];
  h.advance(Math.max(0, g.landedAt - h.t) + 10);
  h.engine.addWish(giftId, cidOf(g.holderId!), text);
}

describe("direction rules", () => {
  it("red sails clockwise and gold counterclockwise", () => {
    const h = setup();
    const { ring, cids, islands } = family(h.engine, 5);
    const red = h.engine.launch(ring.id, cids[0], { ribbon: "red", toIslandId: islands[3].id, wish: "hi" });
    const gold = h.engine.launch(ring.id, cids[1], { ribbon: "gold", toIslandId: islands[4].id, wish: "hi" });
    expect(red.holderId).toBe(islands[1].id);
    expect(gold.holderId).toBe(islands[0].id);
  });

  it("wraps around the ring", () => {
    const h = setup();
    const { ring, cids, islands } = family(h.engine, 4);
    const red = h.engine.launch(ring.id, cids[3], { ribbon: "red", toIslandId: islands[2].id, wish: "hi" });
    expect(red.holderId).toBe(islands[0].id);
  });
});

describe("skipping", () => {
  it("skips the sender, the recipient, visited and offline islands", () => {
    const h = setup();
    const { ring, cids, islands } = family(h.engine, 5);
    // Tobi (seat 2) goes offline long enough to fall off the table.
    h.engine.disconnect(islands[2].id);
    h.advance(TIMING.family.graceMs + 1000);
    // Recipient is seat 1, so red from seat 0 must skip 1 (recipient) and 2 (offline).
    const red = h.engine.launch(ring.id, cids[0], { ribbon: "red", toIslandId: islands[1].id, wish: "hi" });
    expect(red.holderId).toBe(islands[3].id);
    const cidOf = (id: string) => cids[islands.findIndex((i) => i.id === id)];
    holderWishes(h, red.id, cidOf);
    expect(red.holderId).toBe(islands[4].id);
    holderWishes(h, red.id, cidOf);
    // Everyone eligible has wished: it comes home without revisiting.
    expect(red.status).toBe("arrived");
    expect(new Set(red.route).size).toBe(red.route.length);
  });

  it("global ring skips offline islands", () => {
    const h = setup();
    const a = h.engine.joinGlobal("a", "Ada", geo());
    const b = h.engine.joinGlobal("b", "Ben", geo("Kenya", "KE", "Nairobi"));
    const c = h.engine.joinGlobal("c", "Cleo", geo("France", "FR", "Paris"));
    h.engine.connect(a.id);
    h.engine.connect(c.id);
    h.engine.connect(b.id);
    h.engine.disconnect(b.id);
    h.advance(TIMING.global.graceMs + 500);
    const g = h.engine.launch(GLOBAL_RING_ID, "a", { ribbon: "red", toName: "Grandma", wish: "Love from Lagos" });
    expect(g.holderId).toBe(c.id);
  });
});

describe("drift", () => {
  it("drifts on by itself when the deadline passes, as a quiet stop", () => {
    const h = setup();
    const { ring, cids, islands } = family(h.engine, 4);
    const red = h.engine.launch(ring.id, cids[0], { ribbon: "red", toIslandId: islands[3].id, wish: "hi" });
    expect(red.holderId).toBe(islands[1].id);
    h.advance(TIMING.family.sailMs + TIMING.family.holdMs + 500);
    expect(red.holderId).toBe(islands[2].id);
    expect(red.wishes).toHaveLength(1); // Dad's stop was quiet
    expect(h.events.some((e) => e.kind === "drift")).toBe(true);
  });
});

describe("journey length", () => {
  it("family: once around the table, every member except the recipient", () => {
    const h = setup();
    const { ring, cids, islands } = family(h.engine, 5);
    const cidOf = (id: string) => cids[islands.findIndex((i) => i.id === id)];
    const gold = h.engine.launch(ring.id, cids[2], { ribbon: "gold", toIslandId: islands[0].id, wish: "first" });
    let guard = 0;
    while (gold.status === "sailing" && guard++ < 10) holderWishes(h, gold.id, cidOf);
    expect(gold.status).toBe("arrived");
    // Sender + 3 members (all but sender and recipient).
    expect(gold.route).toHaveLength(4);
    expect(gold.route).not.toContain(islands[0].id);
    expect(gold.wishes).toHaveLength(4);
    expect(h.arrived).toContain(gold.id);
  });

  it("global: exactly 12 stops", () => {
    const h = setup();
    const cids = Array.from({ length: 15 }, (_, i) => `g${i}`);
    const isl = cids.map((c, i) => h.engine.joinGlobal(c, `Island ${i}`, geo()));
    isl.forEach((i) => h.engine.connect(i.id));
    const cidOf = (id: string) => cids[isl.findIndex((i) => i.id === id)];
    const g = h.engine.launch(GLOBAL_RING_ID, cids[0], { ribbon: "red", toName: "Grandma", wish: "first" });
    let guard = 0;
    while (g.status === "sailing" && guard++ < 20) holderWishes(h, g.id, cidOf);
    expect(g.status).toBe("arrived");
    expect(g.route.length - 1).toBe(12);
    expect(g.wishes).toHaveLength(13);
  });

  it("global: waits at sea when nobody can carry it, then sails when someone lights up", () => {
    const h = setup();
    const a = h.engine.joinGlobal("a", "Ada", geo());
    h.engine.connect(a.id);
    const g = h.engine.launch(GLOBAL_RING_ID, "a", { ribbon: "gold", toName: "Sam", wish: "hello" });
    expect(g.holderId).toBeNull();
    expect(g.becalmedSince).not.toBeNull();
    const b = h.engine.joinGlobal("b", "Ben", geo());
    h.engine.connect(b.id);
    h.advance(1000);
    expect(g.holderId).toBe(b.id);
  });

  it("global: a gift becalmed for 12 hours comes home with what it has", () => {
    const h = setup();
    const a = h.engine.joinGlobal("a", "Ada", geo());
    h.engine.connect(a.id);
    const g = h.engine.launch(GLOBAL_RING_ID, "a", { ribbon: "gold", toName: "Sam", wish: "hello" });
    h.advance(TIMING.becalmedMaxMs + 2000, 60_000);
    expect(g.status).toBe("arrived");
  });
});

describe("Kula moment", () => {
  it("fires when a red and a gold gift sit on the same island, once, with +3 renown", () => {
    const h = setup();
    const { ring, cids, islands } = family(h.engine, 3);
    // Seat 0 sends red to seat 2: red goes to seat 1. Seat 2 sends gold to seat 0: gold goes to seat 1.
    h.engine.launch(ring.id, cids[0], { ribbon: "red", toIslandId: islands[2].id, wish: "a" });
    h.engine.launch(ring.id, cids[2], { ribbon: "gold", toIslandId: islands[0].id, wish: "b" });
    h.advance(TIMING.family.sailMs + 500);
    const kulas = h.events.filter((e) => e.kind === "kula");
    expect(kulas).toHaveLength(1);
    expect(kulas[0].kind === "kula" && kulas[0].islandId).toBe(islands[1].id);
    expect(h.engine.state.islands[islands[1].id].renown).toBe(3);
    h.advance(5000);
    expect(h.events.filter((e) => e.kind === "kula")).toHaveLength(1);
  });

  it("does not fire for two gifts of the same ribbon", () => {
    const h = setup();
    const { ring, cids, islands } = family(h.engine, 4);
    h.engine.launch(ring.id, cids[0], { ribbon: "red", toIslandId: islands[3].id, wish: "a" });
    h.engine.launch(ring.id, cids[3], { ribbon: "red", toIslandId: islands[2].id, wish: "b" });
    h.advance(TIMING.family.sailMs + 500);
    expect(h.events.filter((e) => e.kind === "kula")).toHaveLength(0);
  });
});

describe("renown", () => {
  it("+1 per wish that reaches home and +5 to the sender", () => {
    const h = setup();
    const { ring, cids, islands } = family(h.engine, 3);
    const cidOf = (id: string) => cids[islands.findIndex((i) => i.id === id)];
    const red = h.engine.launch(ring.id, cids[0], { ribbon: "red", toIslandId: islands[2].id, wish: "a" });
    holderWishes(h, red.id, cidOf);
    expect(red.status).toBe("arrived");
    expect(h.engine.state.islands[islands[0].id].renown).toBe(6);
    expect(h.engine.state.islands[islands[1].id].renown).toBe(1);
  });
});

describe("elves", () => {
  it("practice with the elves completes a gift for the host, with a Kula moment, in under a minute", () => {
    const h = setup();
    const { ring, cids, islands } = family(h.engine, 1);
    const elves = h.engine.addElves(ring.id, cids[0]);
    expect(elves.every((e) => e.isElf && e.name.startsWith("Elf "))).toBe(true);
    const host = islands[0];
    // The host passes on whatever reaches them.
    let elapsed = 0;
    let hostGift: string | null = null;
    while (elapsed < 60_000) {
      h.advance(500);
      elapsed += 500;
      for (const g of Object.values(h.engine.state.gifts)) {
        if (g.status === "sailing" && g.holderId === host.id && g.landed) h.engine.addWish(g.id, cids[0], "From the host");
        if (g.toId === host.id && g.status === "arrived") hostGift = g.id;
      }
      if (hostGift && Object.values(h.engine.state.gifts).every((g) => g.status === "arrived")) break;
    }
    expect(hostGift).not.toBeNull();
    expect(elapsed).toBeLessThan(60_000);
    expect(h.events.some((e) => e.kind === "kula")).toBe(true);
    const goldToPip = Object.values(h.engine.state.gifts).find((g) => g.ribbon === "gold")!;
    expect(goldToPip.wishes.some((w) => w.islandId === host.id)).toBe(true);
  });

  it("only the host can invite elves, once", () => {
    const h = setup();
    const { ring, cids } = family(h.engine, 2);
    expect(() => h.engine.addElves(ring.id, cids[1])).toThrow();
    h.engine.addElves(ring.id, cids[0]);
    expect(() => h.engine.addElves(ring.id, cids[0])).toThrow();
  });
});

describe("rules & validation", () => {
  it("only the holder can add a wish, and only after the gift lands", () => {
    const h = setup();
    const { ring, cids, islands } = family(h.engine, 3);
    const red = h.engine.launch(ring.id, cids[0], { ribbon: "red", toIslandId: islands[2].id, wish: "a" });
    expect(() => h.engine.addWish(red.id, cids[2], "nope")).toThrow();
    expect(() => h.engine.addWish(red.id, cids[1], "too early")).toThrow();
    h.advance(TIMING.family.sailMs + 10);
    expect(() => h.engine.addWish(red.id, cids[1], "   ")).toThrow();
    h.engine.addWish(red.id, cids[1], "x".repeat(500));
    expect(red.wishes[1].text).toHaveLength(140);
  });

  it("a gift can't be kept: you can't send to yourself", () => {
    const h = setup();
    const { ring, cids, islands } = family(h.engine, 3);
    expect(() => h.engine.launch(ring.id, cids[0], { ribbon: "red", toIslandId: islands[0].id, wish: "a" })).toThrow();
  });

  it("limits live launches per island", () => {
    const h = setup();
    const a = h.engine.joinGlobal("a", "Ada", geo());
    h.engine.connect(a.id);
    for (let i = 0; i < 3; i++) h.engine.launch(GLOBAL_RING_ID, "a", { ribbon: "red", toName: "X", wish: "w" });
    expect(() => h.engine.launch(GLOBAL_RING_ID, "a", { ribbon: "red", toName: "X", wish: "w" })).toThrow();
  });
});

describe("catch-up after sleep", () => {
  it("restores from serialized state and drifts gifts whose deadlines passed while asleep", () => {
    const h = setup();
    const { ring, cids, islands } = family(h.engine, 4);
    const red = h.engine.launch(ring.id, cids[0], { ribbon: "red", toIslandId: islands[3].id, wish: "a" });
    const saved: EngineState = JSON.parse(JSON.stringify(h.engine.serialize()));

    // The server scales to zero; ten minutes later a request wakes it.
    let t = h.t + 10 * 60_000;
    const woke = new RingEngine({ now: () => t }, saved);
    const restored = woke.state.gifts[red.id];
    expect(restored.holderId).toBe(islands[1].id);
    woke.tide(t);
    // Nobody is connected after a cold start and the family grace window has passed,
    // so once around ends here and the gift comes home with the wishes it had.
    expect(restored.status).toBe("arrived");
    expect(woke.giftBySlug(red.slug)?.id).toBe(red.id);
    t += 1000;
    expect(woke.journey(restored).sealed).toBe(false);
  });

  it("global gifts asleep past their deadline wait at sea and are picked up on reconnect", () => {
    const h = setup();
    const a = h.engine.joinGlobal("a", "Ada", geo());
    const b = h.engine.joinGlobal("b", "Ben", geo());
    const c = h.engine.joinGlobal("c", "Cleo", geo());
    [a, b, c].forEach((i) => h.engine.connect(i.id));
    const g = h.engine.launch(GLOBAL_RING_ID, "a", { ribbon: "red", toName: "Sam", wish: "w" });
    expect(g.holderId).toBe(b.id);
    const saved: EngineState = JSON.parse(JSON.stringify(h.engine.serialize()));
    let t = h.t + TIMING.global.holdMs + 60_000;
    const woke = new RingEngine({ now: () => t }, saved);
    woke.tide(t);
    const restored = woke.state.gifts[g.id];
    expect(restored.holderId).toBeNull(); // Ben drifted quietly; nobody online to take it
    expect(restored.route).toContain(b.id);
    woke.connect(c.id);
    t += 1000;
    woke.tide(t);
    expect(restored.holderId).toBe(c.id);
  });
});

describe("Christmas morning", () => {
  it("arrives sealed and opens at the reveal instant", () => {
    const h = setup(Date.UTC(2026, 11, 20));
    const { ring, cids, islands } = family(h.engine, 2);
    const g = h.engine.launch(ring.id, cids[0], { ribbon: "red", toIslandId: islands[1].id, wish: "a", note: "Dinner on me", deliver: "christmas" });
    expect(g.status).toBe("waiting_for_christmas");
    const j = h.engine.journey(g);
    expect(j.sealed).toBe(true);
    expect(j.innerNote).toBeNull();
    expect(j.revealAfter).toBe(Date.UTC(2026, 11, 24, 10));
    h.set(Date.UTC(2026, 11, 24, 10, 0, 1));
    h.engine.tide(h.t);
    expect(g.status).toBe("arrived");
    expect(h.engine.journey(g).innerNote).toBe("Dinner on me");
  });

  it("is not offered after Christmas", () => {
    expect(christmasRevealAt(Date.UTC(2026, 11, 27))).toBeNull();
  });
});

describe("finale", () => {
  it("host steps through arrived gifts", () => {
    const h = setup();
    const { ring, cids, islands } = family(h.engine, 2);
    h.engine.launch(ring.id, cids[0], { ribbon: "red", toIslandId: islands[1].id, wish: "a" });
    h.engine.launch(ring.id, cids[1], { ribbon: "gold", toIslandId: islands[0].id, wish: "b" });
    expect(() => h.engine.finale(ring.id, cids[1], "start")).toThrow();
    h.engine.finale(ring.id, cids[0], "start");
    expect(ring.finale?.order).toHaveLength(2);
    h.engine.finale(ring.id, cids[0], "next");
    expect(ring.finale?.index).toBe(1);
    h.engine.finale(ring.id, cids[0], "next");
    expect(ring.finale?.index).toBe(1);
  });
});

describe("echoes (past journeys)", () => {
  function homecoming(h: ReturnType<typeof setup>, toName = "Grandma") {
    const cids = Array.from({ length: 15 }, (_, i) => `e${toName}${i}`);
    const isl = cids.map((c, i) => h.engine.joinGlobal(c, `Island ${i}`, geo()));
    isl.forEach((i) => h.engine.connect(i.id));
    const cidOf = (id: string) => cids[isl.findIndex((i) => i.id === id)];
    const g = h.engine.launch(GLOBAL_RING_ID, cids[0], { ribbon: "red", toName, wish: "first", note: "a secret" });
    let guard = 0;
    while (g.status === "sailing" && guard++ < 20) holderWishes(h, g.id, cidOf, `wish for ${toName}`);
    return g;
  }

  it("records a real Global Ring homecoming with its wishes, without the secret note", () => {
    const h = setup();
    expect(h.engine.snapshot(GLOBAL_RING_ID, null).echoes).toEqual([]);
    const g = homecoming(h);
    const [echo] = h.engine.snapshot(GLOBAL_RING_ID, null).echoes;
    expect(echo.id).toBe(g.id);
    expect(echo.toName).toBe("Grandma");
    expect(echo.stops).toHaveLength(13); // the sender's harbour + 12 stops
    expect(echo.stops[0].wish).toBe("first");
    expect(echo.stops.filter((s) => s.wish).length).toBe(g.wishes.length);
    expect(JSON.stringify(echo)).not.toContain("a secret");
    expect(JSON.stringify(echo)).not.toContain(g.slug);
  });

  it("never records family gifts, and survives a restart", () => {
    const h = setup();
    const { ring, cids, islands } = family(h.engine, 3);
    h.engine.launch(ring.id, cids[0], { ribbon: "red", toIslandId: islands[2].id, wish: "a" });
    h.advance(30 * 60_000, 5000);
    homecoming(h);
    const saved: EngineState = JSON.parse(JSON.stringify(h.engine.serialize()));
    const woke = new RingEngine({ now: () => h.t }, saved);
    expect(woke.snapshot(GLOBAL_RING_ID, null).echoes).toHaveLength(1);
  });

  it("backfills archived gifts once, newest first", () => {
    const h = setup();
    const a = homecoming(h, "Sam");
    h.advance(60_000);
    const b = homecoming(h, "Kemi");
    const archived: typeof a[] = JSON.parse(JSON.stringify([a, b]));
    const fresh = new RingEngine({ now: () => h.t });
    expect(fresh.backfillEchoes(archived)).toBe(2);
    expect(fresh.backfillEchoes(archived)).toBe(0);
    expect(fresh.snapshot(GLOBAL_RING_ID, null).echoes.map((e) => e.toName)).toEqual(["Kemi", "Sam"]);
  });
});

describe("echoes skip test islands", () => {
  it("a journey launched from a test island never becomes an echo", () => {
    const h = setup();
    const a = h.engine.joinGlobal("a", "Ayomide (test)", geo());
    h.engine.connect(a.id);
    const g = h.engine.launch(GLOBAL_RING_ID, "a", { ribbon: "gold", toName: "Sam", wish: "hello" });
    h.advance(TIMING.becalmedMaxMs + 2000, 60_000);
    expect(g.status).toBe("arrived");
    expect(h.engine.snapshot(GLOBAL_RING_ID, null).echoes).toEqual([]);
  });
});

describe("purgeGlobal", () => {
  it("removes listed Global Ring islands and gifts, their ticker wishes, and never touches family rings", () => {
    const h = setup();
    const { ring } = family(h.engine, 2);
    const a = h.engine.joinGlobal("a", "Ayomide (test)", geo());
    const b = h.engine.joinGlobal("b", "Ben", geo());
    h.engine.connect(a.id);
    h.engine.connect(b.id);
    const g = h.engine.launch(GLOBAL_RING_ID, "a", { ribbon: "red", toName: "Sam", wish: "test wish" });
    const familyIsland = ring.islandIds[0];
    expect(h.engine.snapshot(GLOBAL_RING_ID, null).ticker.length).toBeGreaterThan(0);
    // A family island id in the list is ignored.
    expect(h.engine.purgeGlobal([a.id, familyIsland], [g.id])).toEqual({ islands: 1, gifts: 1 });
    const snap = h.engine.snapshot(GLOBAL_RING_ID, null);
    expect(snap.islands.map((i) => i.name)).toEqual(["Ben"]);
    expect(snap.gifts).toEqual([]);
    expect(snap.ticker).toEqual([]);
    expect(h.engine.giftBySlug(g.slug)).toBeNull();
    expect(h.engine.state.islands[familyIsland]).toBeDefined();
    expect(h.engine.purgeGlobal([a.id], [g.id])).toEqual({ islands: 0, gifts: 0 });
  });
});
