# Decisions log

A running record of judgement calls made while building Once Around, with the reason for each.

## Platform

- **Node 24 locally and in builds.** The Netlify Server docs require Node 24+ for the build, and `netlify dev` runs the server on the machine's Node. Installed Node 24.23.0 with nvm (Node 22 is still installed; `nvm use 22.23.5` switches back). `netlify.toml` pins `NODE_VERSION = "24"`.
- **Handler export + `upgradeWebSocket`.** Netlify Server supports a default-exported `(request, context)` handler with `upgradeWebSocket()` from `@netlify/server`. It is the first-party API, it uses the `ws` library internally, and it gives each WebSocket the request `context` (geo) directly. The brief mentions `ws`, and this satisfies it through Netlify's own wrapper; the docs win where they differ.
- **`scale: { max: 1 }`.** The ring engine holds live state in memory. Free plans run one instance anyway. Pinning max 1 makes the single-instance assumption explicit, so a future plan upgrade can't silently split a ring across instances.
- **No SPA catch-all rewrite.** The docs warn that `/* /index.html 200` sends every request past the server. Instead the server serves `index.html` for app routes (`/sea`, `/family/:code`, `/g/:slug`…) and injects per-page Open Graph tags. That's how gift links get rich previews on X and WhatsApp.
- **Own tiny router, not react-router.** Seven routes, no nested data loading; a 60-line router keeps the bundle small and avoids API churn.
- **State persistence:** one `engine/state` blob (rings, islands, live gifts) written through with a 1.2 s debounce, plus one `gift/<slug>` blob per homecoming so `/g/:slug` works forever and the live state stays small. Everything is flushed on `onShutdown`.

## Game rules (where the brief left room)

- **Stops.** The sender's wish is the harbour, not a stop. A Global gift makes 12 stops after leaving its sender. A Family gift visits every member except the sender and the recipient, then arrives.
- **Quiet stops.** When a holder's timer runs out, the gift drifts on and that island is recorded as a quiet stop ("sailed past quietly"). It still counts as a stop: the gift really did pass through.
- **Becalmed gifts (Global).** If nobody eligible is online, the gift waits at sea and is picked up by the next eligible island that comes online. If it stays becalmed for 12 hours, it comes home with the wishes it has. Without this, an early, quiet sea would trap gifts forever. The UI says so plainly.
- **Presence.** Global: online means a WebSocket is open (with a 10 s grace period for reconnects). Family: a member counts as at the table if seen in the last 90 s, because phones lock their screens at dinner. Their 45 s timer still applies, so a locked phone never stalls the game.
- **Kula moment** is detected when a gift *lands* (after its sail animation), not when it is dispatched, so both gifts really are on the island together.
- **Christmas-morning delivery.** The server withholds the wishes and the inside note until 25 Dec 00:00 in the earliest time zone (UTC+14, i.e. 24 Dec 10:00 UTC). The page then counts down to the viewer's own local midnight. The option is offered only before Christmas.
- **Wish texts.** On the Global Ring, wishes are public as they're written (they feed the ticker). On a Family Ring, the table screen shows that a wish was added but not its text, so the finale stays a surprise. The current holder can read the earlier tags on the gift they hold, like the stories carried by a Kula valuable.
- **Elves** exist only in Family Rings, only when the host taps "Practice with the elves", and are always labelled as elves. They never appear on the Global Ring.

## Hosting

- **Netlify project:** `once-around` on *bennytimz's team* (Free plan), https://once-around.netlify.app. Netlify Server runs on the Free plan (one `small` instance), as verified by the production smoke test (`node scripts/smoke.mjs https://once-around.netlify.app`).
- **Visitor access.** The team default protected *every* deploy, production included, behind a Netlify login. The rules require the app to be public with no login, so the site's protection now covers non-production deploys only (`sso_login_context = non_production`). Draft and preview URLs remain private.

## Performance

- **Paper textures** are pre-rendered WebP tiles (`scripts/textures.mjs`), not live SVG `feTurbulence` backgrounds: these were re-rasterised under an animating full-screen canvas.
- **The sea** draws at 1x device pixels and 24 fps on phones (30 fps on low-core laptops), paints one frame at once, and starts moving when the browser is idle. It pauses when the tab is hidden.
- **GSAP is not on the critical path.** Only pages that animate import it. Landing chapters build their scroll scenes in an idle callback as they near the viewport.
- **Fonts:** the Fraunces and Instrument Sans files are preloaded (a small Vite plugin finds the hashed names).
- **Measurement caveat:** local Lighthouse on the 8 GB dev machine varies by ±15 points between identical runs under memory pressure. Scores are recorded in the README with the conditions they were taken under.

## Demo video

- **Voice:** `en-US-AvaNeural` at -5%. Samples of Sonia and Emma are in `video/public/vo/samples/`. To swap, run `node video/scripts/tts.mjs <voice>` and then `node video/scripts/prep.mjs`.
- **Music:** a recording of a carol carries its own copyright even when the tune is public domain. So the bed is our own synthesised music-box *Silent Night* (Gruber, 1818), mastered to -28 LUFS. The voice is at -16 LUFS.
- **Footage is real use of the live app:** one family table (Mum on the TV; Dad, Tobi and Ada on phones; the elves practising), captured with the DevTools screencast. The Global Ring shots use islands named "Test sailor 1–3" and "Ayomide (test)". No bots appear as real people.
- **Rendering on 8 GB:** `video/scripts/render.mjs` renders 30 s video-only segments at concurrency 1 with a 512 MB video cache, plus one WAV soundtrack, then joins them losslessly. It resumes after a crash. Run segments in the foreground with `--only=N`.

## Echoes on an empty sea

- When no gift is at sea, the Global Ring replays **past journeys**. These are faint, slow replays of Global Ring gifts that really came home, with their real wish tags fading in and out. They are labelled "Past journey · not live". The line above says no one is sailing and invites you to launch one.
- **Source:** every homecoming is already archived in Blobs (`gift/<slug>`). The engine also keeps a compact list of the newest 12 in its saved state (`echoes`), and on boot it backfills that list from the archive.
- **Only Global Ring gifts.** Family tables are private and joined by invitation, so their wishes never appear on the public sea.
- **What an echo carries:** names, places and wishes, which were already public on the Global Ring ticker. It never carries the secret note inside the box or the gift link; those belong to the recipient.
- **Test islands are excluded.** Journeys that touch an island named "… (test)" or "Test sailor …" (ours, from recording the video) never become echoes. Replaying our own seeded activity would be fake activity.
- If no real journey has come home yet, the sea says so honestly ("The sea is calm tonight…"). We never invent an echo.

## Clearing the test seeding (2 Dec 2026)

- We removed the Global Ring seeding from recording the video: four test islands ("Ayomide (test)", "Test sailor 1–3"), one test gift (`/g/5UdeYDG0`), and with them their ticker wishes.
- **Method:** the live server owns the state in memory and writes it back on every change and at shutdown, so editing the Blob directly would have been overwritten. Instead `server/purge.ts` lists the exact ids. On boot, `engine.purgeGlobal()` removes them. The purge is limited to the Global Ring and is idempotent, so a late shutdown flush from the old instance can't bring them back.
- **Family tables were left as they were:** all 40 archived homecomings, including the gift links in the video. We rehearsed the purge on the backed-up state first, and every family gift came out identical.
- **Backup:** every blob from before the purge is in `../once-around-backups/blobs-20261202T1105Z/`, outside the repo, because it holds private family wishes.

## Night Sailors (2 Dec 2026)

- The Global Ring should never look empty, so ten **Night Sailors** live on it. They are winter spirits (Frost Lantern, the Ferryman of Snow, Old Tide, Ember of the North, the Lamplight Owl, Mother Aurora, the Quiet Bell, Driftwood Fox, Starling of the Long Night, the Pine Keeper), each with its own papercut avatar.
- This changes our earlier "don't fake activity" rule, at the owner's request. We kept it honest:
  - They are characters, never presented as people. They carry a SPIRIT stamp on their islands, wishes and ticker entries, and the wish tags say "(a Night Sailor)".
  - /sea explains them in "About the Night Sailors".
  - They never count as islands lit, countries, lantern keepers or "home so far". The banner counts them separately.
  - They send gifts to kinds of people and places ("whoever is awake tonight"), never to named individuals.
- **Behaviour:** they keep 3–5 gifts at sea, balanced between red and gold. Each crossing is 5–8 stops. A sailor holds a gift for 5–11 seconds before tying on a wish, drawn from a shuffled deck of 60 so none repeats until all are used. Sailors wait for an oncoming gift of the other ribbon, so Kula moments happen. Their crossings come home every couple of minutes and appear in the echoes, labelled as theirs.
- **Real players first:** if a gift's next island is a sailor and a real islander is lit within two places beyond it, the gift goes to the person. A person's gift that has made 8 stops and finds no new island lit comes home rather than waiting 12 hours.
- **Storage stays cheap:** sailors' own gifts are never archived or saved. Sailor islands are saved without their changing counters, and the saver skips writes that would change nothing. A sea kept busy only by sailors writes nothing to Blobs; they start again on wake.
- The one-off purge of the recording's test seeding has done its job and is removed. The "calm tonight" and "past journeys" screens stay only as fallbacks for when no gift is at sea.
- **Demo video:** the Global Ring shot (1:38–1:55) was re-recorded against production as a visitor (`record.mjs sealive`), so no island was lit and nothing was written. It shows the living sea with the label "Night Sailors: spirits, labelled as spirits". The "Choose Christmas morning" line still uses the original launch-form footage, which shows no test names, because launching live would mean lighting a new island in production. Only render segment 3 was re-rendered; the soundtrack and the other segments are unchanged.

## Polish pass from a frame-by-frame review (Dec 2)

- **Island labels** wrap at the space nearest the middle instead of truncating, so "The Ferryman of Snow" and "Starling of the Long Night" show in full. A single very long word shrinks rather than being cut.
- **The unwrap box** now has patterned, grained wrapping paper, a satin ribbon with sheen, a soft shadow, and snow settling on the lid. The snow stops under reduced motion.
- **The long cut opens on a papercut scene** with no website UI, drawn in SVG inside Remotion: 1915, Malinowski's tent, a steamer leaving with the war, then Massim canoes carrying a red shell necklace. Only the changed narration was regenerated (Ava, -5%). The scene keeps its 588 frames, so nothing after it moved.
- **The title scene is papercut too.** The landing page under the title caused the "we brought it back" collision, so it is gone.
- **The Global Ring shot is reframed** past the counters bar. **The architecture section** is now an animated diagram that lights each part as the narration names it.
- **The desktop unwrap was re-recorded read-only** (`giftdesk`), along with the phone gift and the living sea. No family table was written to production.
- **The vertical cut opens on a new hook line** over the papercut ring: "What if a gift had to sail around the world before it reached you? This is Once Around." That makes it 58 s. The Kula shot is reframed so labels stay whole, and the finale uses the phone's own unwrap.
