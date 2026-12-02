// Persistence: Netlify Blobs in production (and under `netlify dev`), with a
// local JSON file as a fallback when no Blobs environment is available.

import { getStore } from "@netlify/blobs";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { EngineState, Gift } from "./engine.ts";

const STATE_KEY = "engine/state";
const giftKey = (slug: string) => `gift/${slug}`;

interface Backend {
  name: string;
  getJSON<T>(key: string): Promise<T | null>;
  setJSON(key: string, value: unknown): Promise<void>;
  /** Keys under a prefix. */
  keys(prefix: string): Promise<string[]>;
}

function blobsBackend(): Backend {
  const store = getStore({ name: "once-around", consistency: "strong" });
  return {
    name: "netlify-blobs",
    async getJSON<T>(key: string) {
      return ((await store.get(key, { type: "json" })) as T | null) ?? null;
    },
    async setJSON(key: string, value: unknown) {
      await store.setJSON(key, value);
    },
    async keys(prefix: string) {
      const out: string[] = [];
      for await (const page of store.list({ prefix, paginate: true })) for (const b of page.blobs) out.push(b.key);
      return out;
    },
  };
}

function fileBackend(): Backend {
  const dir = join(process.cwd(), ".netlify", "once-around-data");
  const file = (key: string) => join(dir, key.replace(/[^a-zA-Z0-9_-]/g, "_") + ".json");
  return {
    name: "local-file",
    async getJSON<T>(key: string) {
      try {
        return JSON.parse(await readFile(file(key), "utf8")) as T;
      } catch {
        return null;
      }
    },
    async setJSON(key: string, value: unknown) {
      await mkdir(dir, { recursive: true });
      await writeFile(file(key), JSON.stringify(value));
    },
    async keys(prefix: string) {
      const safe = prefix.replace(/[^a-zA-Z0-9_-]/g, "_");
      const names = await readdir(dir).catch(() => [] as string[]);
      return names.filter((n) => n.startsWith(safe) && n.endsWith(".json")).map((n) => prefix + n.slice(safe.length, -5));
    },
  };
}

let backend: Backend | null = null;

async function pick(): Promise<Backend> {
  if (backend) return backend;
  try {
    const b = blobsBackend();
    await b.getJSON("probe"); // throws when no Blobs environment is configured
    backend = b;
  } catch (err) {
    console.warn("[store] Netlify Blobs unavailable, using a local file:", (err as Error).message);
    backend = fileBackend();
  }
  console.log(`[store] persistence via ${backend.name}`);
  return backend;
}

export async function loadState(): Promise<EngineState | null> {
  const b = await pick();
  const s = await b.getJSON<EngineState>(STATE_KEY);
  return s && s.version === 1 ? s : null;
}

export async function saveState(state: EngineState): Promise<void> {
  await (await pick()).setJSON(STATE_KEY, state);
}

export async function saveGift(gift: Gift): Promise<void> {
  await (await pick()).setJSON(giftKey(gift.slug), gift);
}

export async function loadGift(slug: string): Promise<Gift | null> {
  if (!/^[A-Za-z0-9_-]{4,16}$/.test(slug)) return null;
  return (await pick()).getJSON<Gift>(giftKey(slug));
}

/** Every archived homecoming, read back from Blobs (at most `max`). */
export async function loadArchivedGifts(max = 200): Promise<Gift[]> {
  const b = await pick();
  const keys = (await b.keys("gift/")).slice(0, max);
  const gifts = await Promise.all(keys.map((k) => b.getJSON<Gift>(k).catch(() => null)));
  return gifts.filter((g): g is Gift => !!g);
}

/** Debounced write-through. `flush()` writes immediately (used on shutdown). */
export function createSaver(getState: () => EngineState, delayMs = 1200) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let writing: Promise<void> = Promise.resolve();
  let dirty = false;
  let last: string | null = null; // what Blobs holds now: skip writes that would change nothing
  const write = () => {
    timer = null;
    if (!dirty) return writing;
    dirty = false;
    writing = writing
      .then(() => {
        const state = getState();
        const json = JSON.stringify(state);
        if (json === last) return;
        last = json;
        return saveState(state);
      })
      .catch((err) => {
        dirty = true;
        last = null;
        console.error("[store] save failed", err);
      });
    return writing;
  };
  return {
    schedule() {
      dirty = true;
      if (!timer) timer = setTimeout(write, delayMs);
    },
    async flush() {
      if (timer) clearTimeout(timer);
      timer = null;
      await write();
    },
  };
}
