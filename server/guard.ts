// Rate limiting and content moderation.

import { RegExpMatcher, englishDataset, englishRecommendedTransformers } from "obscenity";

const matcher = new RegExpMatcher({
  ...englishDataset.build(),
  ...englishRecommendedTransformers,
});

export function isUnkind(...texts: unknown[]): boolean {
  return texts.some((t) => typeof t === "string" && t.length > 0 && matcher.hasMatch(t));
}

interface Bucket {
  tokens: number;
  at: number;
}

const RULES = {
  api: { capacity: 120, perMs: 60_000 },
  join: { capacity: 20, perMs: 60_000 },
  family: { capacity: 6, perMs: 10 * 60_000 },
  launch: { capacity: 12, perMs: 10 * 60_000 },
  wish: { capacity: 40, perMs: 60_000 },
  ws: { capacity: 30, perMs: 60_000 },
  og: { capacity: 30, perMs: 60_000 },
} as const;

export type RuleName = keyof typeof RULES;

const buckets = new Map<string, Bucket>();

/** Token bucket per IP and rule. Returns true when the request may proceed. */
export function allow(rule: RuleName, ip: string, now = Date.now()): boolean {
  const { capacity, perMs } = RULES[rule];
  const key = `${rule}|${ip}`;
  const b = buckets.get(key) ?? { tokens: capacity, at: now };
  b.tokens = Math.min(capacity, b.tokens + ((now - b.at) / perMs) * capacity);
  b.at = now;
  if (b.tokens < 1) {
    buckets.set(key, b);
    return false;
  }
  b.tokens -= 1;
  buckets.set(key, b);
  return true;
}

export function sweepBuckets(now = Date.now()) {
  for (const [k, b] of buckets) if (now - b.at > 15 * 60_000) buckets.delete(k);
}
