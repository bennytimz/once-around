// Test seeding to clear from the Global Ring on boot (2026-12-02).
//
// While recording the demo video we lit four clearly labelled test islands on
// the Global Ring and sent one test gift around them. They were never real
// players, so they are removed: the gift, the islands, and with them their
// wishes in the ticker. Family tables are untouched, so every family gift link
// (including the ones in the video) still opens. A backup of the Blobs state
// from before the purge was kept offline.
//
// Exact ids, not name matching, so a real player called "Test" is never
// affected. Running this again is harmless.

export const PURGE_GLOBAL = {
  islands: [
    "urreK4AdIpeB", // Ayomide (test)
    "4usheoxGlQaG", // Test sailor 1
    "ImYFFg7k8-yF", // Test sailor 2
    "8F-f_XVWo0oZ", // Test sailor 3
  ],
  gifts: [
    "ECIS3zafxA6n", // /g/5UdeYDG0, Ayomide (test) -> Grandma Ada
  ],
} as const;
