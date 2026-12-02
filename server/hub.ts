// WebSocket fan-out: one room per ring, personalised snapshots, live events.

import type { WebSocket } from "@netlify/server";
import type { RingEvent, RingSnapshot, ServerMessage } from "../shared/types.ts";
import type { RingEngine } from "./engine.ts";

export interface Conn {
  socket: WebSocket;
  ringId: string;
  cid: string | null;
  islandId: string | null;
}

export class Hub {
  rooms = new Map<string, Set<Conn>>();
  private dirty = new Set<string>();
  private timer: ReturnType<typeof setTimeout> | null = null;

  private engine: () => RingEngine;

  constructor(engine: () => RingEngine) {
    this.engine = engine;
  }

  get size() {
    let n = 0;
    for (const r of this.rooms.values()) n += r.size;
    return n;
  }

  join(conn: Conn) {
    let room = this.rooms.get(conn.ringId);
    if (!room) this.rooms.set(conn.ringId, (room = new Set()));
    room.add(conn);
  }

  leave(conn: Conn) {
    const room = this.rooms.get(conn.ringId);
    room?.delete(conn);
    if (room && room.size === 0) this.rooms.delete(conn.ringId);
  }

  send(conn: Conn, msg: ServerMessage) {
    try {
      if (conn.socket.readyState === 1) conn.socket.send(JSON.stringify(msg));
    } catch {
      /* socket closing */
    }
  }

  sendSnapshot(conn: Conn) {
    const engine = this.engine();
    if (!engine.state.rings[conn.ringId]) return;
    this.send(conn, { t: "snap", snap: engine.snapshot(conn.ringId, conn.cid) });
  }

  event(ringId: string, ev: RingEvent) {
    const room = this.rooms.get(ringId);
    if (!room) return;
    const msg = JSON.stringify({ t: "ev", ev, at: Date.now() } satisfies ServerMessage);
    for (const c of room) {
      try {
        if (c.socket.readyState === 1) c.socket.send(msg);
      } catch {
        /* ignore */
      }
    }
  }

  /** Coalesce changes: at most one snapshot per ring every 120 ms. */
  changed(ringId: string) {
    this.dirty.add(ringId);
    if (!this.timer) this.timer = setTimeout(() => this.flush(), 120);
  }

  flush() {
    this.timer = null;
    const engine = this.engine();
    for (const ringId of this.dirty) {
      const room = this.rooms.get(ringId);
      if (!room || !engine.state.rings[ringId]) continue;
      // Build the shared view once; personalise per islander (you + held wishes).
      const base = engine.snapshot(ringId, null);
      const baseMsg = JSON.stringify({ t: "snap", snap: base } satisfies ServerMessage);
      for (const c of room) {
        if (!c.cid || !c.islandId) {
          try {
            if (c.socket.readyState === 1) c.socket.send(baseMsg);
          } catch {
            /* ignore */
          }
          continue;
        }
        this.send(c, { t: "snap", snap: personalise(engine, base, c.islandId) });
      }
    }
    this.dirty.clear();
  }

  closeAll(code: number, reason: string) {
    for (const room of this.rooms.values()) for (const c of room) c.socket.close(code, reason);
  }
}

function personalise(engine: RingEngine, base: RingSnapshot, islandId: string): RingSnapshot {
  return {
    ...base,
    you: islandId,
    gifts: base.gifts.map((g) => {
      if (g.holderId !== islandId || g.status !== "sailing") return g;
      const full = engine.state.gifts[g.id];
      return full ? { ...g, wishes: full.wishes } : g;
    }),
  };
}
