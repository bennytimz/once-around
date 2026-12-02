import type { Delivery, Journey, Ribbon } from "../../shared/types.ts";
import { getCid } from "./identity.ts";

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, { ...init, headers: { "content-type": "application/json", ...(init?.headers ?? {}) } });
  } catch {
    throw new ApiError("The sea is choppy. Check your connection and try again.", 0);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError((data as { error?: string }).error ?? "Something went wrong at sea.", res.status);
  return data as T;
}

const post = <T>(path: string, body: Record<string, unknown>) =>
  call<T>(path, { method: "POST", body: JSON.stringify({ cid: getCid(), ...body }) });

export const api = {
  hello: () => call<{ now: number; sockets: number; uptimeS: number; tides: number; geo: { country: string; city: string } }>("/api/hello"),
  sea: () => call<import("../../shared/types.ts").RingSnapshot>(`/api/sea?cid=${getCid()}`),
  joinGlobal: (name: string) => post<{ ringId: string; islandId: string; country: string; city: string }>("/api/global/join", { name }),
  createFamily: (name: string) => post<{ ringId: string; code: string; islandId: string }>("/api/family", { name }),
  family: (code: string) =>
    call<{ ringId: string; code: string; you: string | null; host: boolean }>(`/api/family/${encodeURIComponent(code)}?cid=${getCid()}`),
  joinFamily: (code: string, name: string) =>
    post<{ ringId: string; code: string; islandId: string; host: boolean }>(`/api/family/${encodeURIComponent(code)}/join`, { name }),
  elves: (code: string) => post<{ ok: true }>(`/api/family/${encodeURIComponent(code)}/elves`, {}),
  finale: (code: string, action: "start" | "next" | "prev" | "end") => post<unknown>(`/api/family/${encodeURIComponent(code)}/finale`, { action }),
  launch: (input: {
    ringId: string;
    ribbon: Ribbon;
    toName?: string;
    toIslandId?: string;
    wish: string;
    note?: string;
    deliver: Delivery;
  }) => post<{ id: string; slug: string; status: string }>("/api/gifts", input),
  wish: (giftId: string, text: string) => post<{ ok: true }>(`/api/gifts/${encodeURIComponent(giftId)}/wish`, { text }),
  journey: (slug: string) => call<Journey>(`/api/gift/${encodeURIComponent(slug)}`),
};
