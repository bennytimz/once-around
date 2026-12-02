// Shared contract between the ring engine (Netlify Server) and the browser.

export type Ribbon = "red" | "gold"; // red sails clockwise, gold counterclockwise
export type RingKind = "global" | "family";
export type GiftStatus = "sailing" | "arrived" | "waiting_for_christmas";
export type Delivery = "asap" | "christmas";
export type FamilyPhase = "gathering" | "finale";

export interface Wish {
  islandId: string;
  islandName: string;
  country: string; // display name, e.g. "Nigeria"
  countryCode: string; // ISO-2, e.g. "NG"
  city: string;
  text: string;
  at: number;
  elf?: boolean;
  /** Written by a Night Sailor, a spirit of the Global Ring (never a person). */
  spirit?: boolean;
}

export interface IslandView {
  id: string;
  name: string;
  country: string;
  countryCode: string;
  city: string;
  online: boolean;
  renown: number;
  isElf: boolean;
  /** Night Sailors: the spirit's avatar glyph. */
  spirit?: string;
  seat: number; // index in the ring order
}

export interface GiftView {
  id: string;
  slug: string;
  ribbon: Ribbon;
  fromId: string;
  fromName: string;
  toId: string | null;
  toName: string;
  route: string[]; // island ids, sender first
  holderId: string | null; // null = at sea (becalmed) or arrived
  prevHolderId: string | null;
  sailedAt: number; // when it left the previous island
  landedAt: number; // when it reaches the holder (sailedAt + sail time)
  deadlineAt: number; // absolute, server clock
  status: GiftStatus;
  /** Launched by a Night Sailor. */
  crew?: boolean;
  stopsTarget: number; // 0 = "once around the table"
  stops: number; // islands visited after the sender
  wishCount: number;
  countries: string[];
  arrivedAt: number | null;
  /** Earlier tags on the gift, only sent to its current holder. */
  wishes?: Wish[];
}

export interface RingInfo {
  id: string;
  kind: RingKind;
  code: string | null; // family join code
  hostIslandId: string | null;
  phase: FamilyPhase;
  finale: { order: string[]; index: number } | null; // gift ids
  holdMs: number;
  sailMs: number;
  hasElves: boolean;
}

export interface RingStats {
  islandsLit: number;
  giftsAtSea: number;
  countries: number;
  giftsHome: number;
  /** Night Sailors on the ring (spirits, not counted as islands lit). */
  sailors: number;
}

export interface LeaderEntry {
  name: string;
  country: string;
  renown: number;
}

export interface TickerWish {
  islandName: string;
  country: string;
  countryCode: string;
  text: string;
  toName: string;
  ribbon: Ribbon;
  at: number;
  spirit?: boolean;
}

/** One stop of a past journey, as shown in an echo. */
export interface EchoStop {
  name: string;
  country: string;
  countryCode: string;
  wish: string | null; // null = sailed past quietly
  spirit?: boolean;
}

/**
 * A Global Ring journey that really came home, kept so an empty sea can show
 * "past journeys". The secret note inside the box and the gift link are never
 * included: those belong to the recipient.
 */
export interface Echo {
  id: string;
  ribbon: Ribbon;
  fromName: string;
  toName: string;
  arrivedAt: number;
  stops: EchoStop[]; // the sender (harbour) first, then every stop in order
  /** Launched by a Night Sailor. */
  crew?: boolean;
}

export interface RingSnapshot {
  ring: RingInfo;
  islands: IslandView[];
  gifts: GiftView[];
  stats: RingStats;
  leaders: LeaderEntry[];
  /** Global Ring only: the latest wishes, newest first, for the ticker. */
  ticker: TickerWish[];
  /** Global Ring only: recent journeys that really came home, newest first. */
  echoes: Echo[];
  you: string | null; // your island id in this ring
  now: number; // server clock, for skew correction
}

export type RingEvent =
  | { kind: "launch"; giftId: string; ribbon: Ribbon; fromName: string; toName: string; country: string }
  | { kind: "wish"; giftId: string; ribbon: Ribbon; islandName: string; country: string; countryCode: string; text: string | null; toName: string; spirit?: boolean }
  | { kind: "drift"; giftId: string; islandName: string }
  | { kind: "land"; giftId: string; islandId: string }
  | { kind: "kula"; islandId: string; islandName: string; redId: string; goldId: string }
  | { kind: "arrive"; giftId: string; slug: string; toName: string; toId: string | null; fromName: string; wishCount: number; countries: number; crew?: boolean }
  | { kind: "join"; islandName: string; country: string; isElf: boolean }
  | { kind: "finale"; index: number; giftId: string | null };

export type ServerMessage =
  | { t: "snap"; snap: RingSnapshot }
  | { t: "ev"; ev: RingEvent; at: number }
  | { t: "pong"; now: number }
  | { t: "err"; message: string };

export type ClientMessage = { t: "ping" } | { t: "hello"; cid?: string };

/** Full journey for the homecoming page. */
export interface JourneyStop {
  islandId: string;
  name: string;
  country: string;
  countryCode: string;
  city: string;
  isElf: boolean;
  spirit?: string;
  wish: Wish | null; // null = sailed past quietly
}

export interface Journey {
  id: string;
  slug: string;
  ribbon: Ribbon;
  ringKind: RingKind;
  fromName: string;
  toName: string;
  status: GiftStatus;
  stopsTarget: number;
  launchedAt: number;
  arrivedAt: number | null;
  deliver: Delivery;
  /** Christmas gifts reveal at this absolute instant at the earliest; the page waits for local midnight. */
  revealAfter: number | null;
  sealed: boolean; // true = contents hidden for now
  harbour: JourneyStop; // the sender and their first wish
  stops: JourneyStop[];
  innerNote: string | null;
  countries: string[];
  now: number;
}

export const LIMITS = {
  name: 24,
  wish: 140,
  note: 280,
  toName: 32,
} as const;
