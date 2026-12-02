import { useEffect, useRef, useState } from "react";
import type { RingEvent, RingSnapshot, ServerMessage } from "../../shared/types.ts";
import { getCid } from "./identity.ts";

export type SeaStatus = "connecting" | "live" | "reconnecting";

type Listener = (ev: RingEvent) => void;

export interface RingConnection {
  snap: RingSnapshot | null;
  status: SeaStatus;
  /** Server time now, corrected for clock skew. */
  serverNow: () => number;
  onEvent: (fn: Listener) => () => void;
  /** Ask the server to re-attach our island (after joining) and resend state. */
  hello: () => void;
}

/**
 * A live connection to one ring. Reconnects with exponential backoff and
 * re-syncs the full snapshot each time, so a dropped phone never misses state.
 */
export function useRing(ringId: string | null, withIdentity = true): RingConnection {
  const [snap, setSnap] = useState<RingSnapshot | null>(null);
  const [status, setStatus] = useState<SeaStatus>("connecting");
  const offset = useRef(0);
  const listeners = useRef(new Set<Listener>());
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    if (!ringId) return;
    let closed = false;
    let attempt = 0;
    let retry: ReturnType<typeof setTimeout> | null = null;
    let ping: ReturnType<typeof setInterval> | null = null;

    const connect = () => {
      const proto = location.protocol === "https:" ? "wss" : "ws";
      const cid = withIdentity ? `&cid=${getCid()}` : "";
      const ws = new WebSocket(`${proto}://${location.host}/ws?ring=${encodeURIComponent(ringId)}${cid}`);
      wsRef.current = ws;
      ws.onopen = () => {
        attempt = 0;
        setStatus("live");
        ping = setInterval(() => ws.readyState === 1 && ws.send(JSON.stringify({ t: "ping" })), 20_000);
      };
      ws.onmessage = (m) => {
        let msg: ServerMessage;
        try {
          msg = JSON.parse(m.data);
        } catch {
          return;
        }
        if (msg.t === "snap") {
          offset.current = msg.snap.now - Date.now();
          setSnap(msg.snap);
        } else if (msg.t === "ev") {
          listeners.current.forEach((l) => l(msg.ev));
        } else if (msg.t === "pong") {
          offset.current = msg.now - Date.now();
        }
      };
      ws.onclose = (e) => {
        if (ping) clearInterval(ping);
        if (closed) return;
        setStatus("reconnecting");
        // 1012 = the server is restarting: come straight back.
        const delay = e.code === 1012 ? 300 : Math.min(15_000, 600 * 2 ** attempt) * (0.7 + Math.random() * 0.6);
        attempt++;
        retry = setTimeout(connect, delay);
      };
    };
    connect();

    const wake = () => {
      if (document.visibilityState === "visible" && wsRef.current && wsRef.current.readyState > 1) {
        if (retry) clearTimeout(retry);
        attempt = 0;
        connect();
      }
    };
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("online", wake);

    return () => {
      closed = true;
      if (retry) clearTimeout(retry);
      if (ping) clearInterval(ping);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("online", wake);
      wsRef.current?.close(1000);
      wsRef.current = null;
      setSnap(null);
      setStatus("connecting");
    };
  }, [ringId, withIdentity]);

  const stable = useRef({
    serverNow: () => Date.now() + offset.current,
    onEvent: (fn: Listener) => {
      listeners.current.add(fn);
      return () => {
        listeners.current.delete(fn);
      };
    },
    hello: () => {
      const ws = wsRef.current;
      if (ws && ws.readyState === 1) ws.send(JSON.stringify({ t: "hello" }));
    },
  }).current;

  return { snap, status, ...stable };
}

export function useRingEvent(conn: RingConnection, fn: Listener) {
  const ref = useRef(fn);
  ref.current = fn;
  const { onEvent } = conn;
  useEffect(() => onEvent((ev) => ref.current(ev)), [onEvent]);
}
