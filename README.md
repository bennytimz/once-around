# Once Around

**A gift that sails the world before it reaches you.** Inspired by the Kula Ring.

![Once Around: a gift sails around the family table and is unwrapped](docs/hero.gif)

**Play it:** https://once-around.netlify.app · free, no login · built for Netlify Unwrapped, Week 1 (*Gifting or games*)

In 1915, in the islands of Milne Bay, people paddled across open sea to give away a necklace. Red shell necklaces travelled clockwise around a ring of islands; white armbands travelled the other way. Nobody kept them; they were always passed on.

Once Around sends your gift the long way round. It passes through a ring of people first, and each one ties on a wish before passing it on. When it finally reaches the one you love, they unwrap the whole journey: every wish, every place it passed through, and the secret you tucked inside.

## How to play

### Family Ring: "once around the table" (2 to 16 people, about 5 minutes)

1. Open **/family** on a laptop or TV and start a ring. Everyone scans the QR code, or types the 5-letter code, on their phone.
2. Wrap a gift for someone at the table: a **red** ribbon sails clockwise, a **gold** ribbon counterclockwise. Write the first wish, and tuck a secret inside if you like.
3. When a gift reaches you, you can't keep it. Tie on a wish and pass it on within 45 seconds, or the frost creeps in and it drifts on by itself.
4. When a red and a gold gift land on the same island at once, that's a **Kula moment** (+3 renown).
5. When every gift is home, the host taps **Unwrap together** and you open them one by one on the big screen.

**Alone?** Tap **Practice with the elves**. Four clearly labelled elves join, a Kula moment happens straight away, and you can complete the whole loop in under a minute.

### Global Ring: twelve strangers, twelve wishes

Light your island at **/sea**. A gift you launch makes up to 12 stops at islands that are online, gathering a wish at each (10 minutes per holder), then comes home to a link you can send to the one you love. Choose **Christmas morning** and it stays wrapped until the 25th.

**The Night Sailors** keep the sea alive. They are ten winter spirits (Frost Lantern, the Ferryman of Snow, Old Tide, Ember of the North and friends), each with a papercut avatar and a *spirit* stamp. They are characters in the world, never presented as people. They keep three to five gifts sailing in both ribbons, carry gifts and tie on short wishes from a curated list of 60, so Kula moments and homecomings keep happening. They always step aside for real players. They are never counted as islands lit, countries or lantern keepers, and their own crossings are never saved.

**Renown** comes from giving, never from keeping: +1 for each of your wishes that reaches home, +3 for a Kula moment, and +5 when a gift you launched arrives. The best givers appear on the *Lantern keepers* board.

## How it uses Netlify Server

![Architecture: phones and the TV connect over WebSockets to one Netlify Server process running the ring engine and tide loop, which writes through to Netlify Blobs](submission/primitive.png)

Once Around is one long-lived Netlify Server process that *is* the game (`netlify/server/index.ts`):

- **WebSockets** (`upgradeWebSocket`). Each ring is a room. Changes are coalesced into one snapshot per ring every 120 ms and sent to everyone, personalised so that only a gift's current holder can read its earlier tags.
- **A tide loop that runs every second, whether or not anyone is clicking.** It lands boats, drifts gifts on when a holder's deadline passes, lets the elves write, detects Kula moments, and delivers Christmas-morning gifts on time.
- **Live presence.** A gift may only sail to an island whose lantern is lit, meaning its socket is open, with a grace period for phones that sleep at the dinner table.
- **Geo** from `getContext()` labels every island with its city and country, with no accounts.
- **Netlify Blobs** write-through, with absolute deadlines, so the server can scale to zero. On wake it loads the sea and runs one tide to catch up. Every homecoming is archived, so `/g/:slug` links work forever.
- **Open Graph images** for each gift are drawn as SVG and rendered to PNG on the server (resvg-wasm), so a shared link unfurls as a wrapped box.

Live server stats are on https://once-around.netlify.app/how-it-works.

## Run it locally

Requires **Node 24+** (Netlify Server builds need it) and the Netlify CLI.

```sh
npm install
npm run build        # the server serves dist/index.html with per-page meta
npm run dev          # netlify dev (server, Blobs sandbox) + Vite on http://localhost:5173
```

| Command | What it does |
| --- | --- |
| `npm test` | Vitest: 22 engine tests (direction, skipping offline islands, drift, 12 global stops, becalmed seas, Kula, renown, elves, catch-up after sleep, Christmas, finale) |
| `npm run e2e` | Playwright: three devices play a full family ring; a solo player completes the elves loop (`BASE_URL=… npm run e2e` against any deploy) |
| `node scripts/smoke.mjs <url>` | Smoke test of a deploy: WebSockets, Kula, homecoming, OG |
| `npm run typecheck` | TypeScript strict, erasable syntax only (Netlify runs the server with Node's type stripping) |

## Project map

```
netlify/server/index.ts   the Netlify Server entry: REST, WebSockets, OG images, page meta
server/engine.ts          the ring engine: pure, clock-injected rules (unit tested)
server/hub.ts             rooms and snapshot fan-out
server/store.ts           Netlify Blobs persistence and catch-up
server/og.ts              Open Graph images with resvg-wasm
src/                      React 19 + GSAP + a Canvas 2D sea; all sound synthesised with Web Audio
e2e/, tests/              Playwright and Vitest
video/                    the demo video (Remotion), its recorder and voiceover scripts
DECISIONS.md              every judgement call, with the reason for it
```

## Accessibility and performance

- Every interaction works by keyboard, focus is always visible, dialogs are native `<dialog>`, and live game events are announced politely.
- `prefers-reduced-motion` swaps animations for gentle fades.
- Sound starts muted, with one toggle.
- The sea is painted as a static CSS poster before any JavaScript runs. The live canvas fades in when the browser is idle, runs at 24 fps on phones, and pauses in background tabs.
- GSAP loads only on pages that animate.
- Lighthouse accessibility scores 100 on every page I measured.

## Respect and credits

Once Around is **inspired by** the Kula exchange of the Massim islands, Milne Bay Province, Papua New Guinea. It does not recreate the Kula, and it reproduces no traditional objects or designs. [About the Kula Ring](https://once-around.netlify.app/kula) explains what we borrowed and what we did not, with sources: Bronisław Malinowski, *Argonauts of the Western Pacific* (1922); Encyclopaedia Britannica; Wikipedia; and Marcel Mauss, *The Gift* (1925).

- **Fonts:** Fraunces, Instrument Sans and Caveat, all under the SIL Open Font License and self-hosted.
- **Music:** *Silent Night* (Franz Xaver Gruber, 1818, public domain). The music-box rendition is synthesised in code, both in the app (Web Audio) and in the video (`video/scripts/music.mjs`).
- **Voiceover:** Microsoft Edge neural TTS (`edge-tts`).
- **Built with:** Netlify Server, Netlify Blobs, React, Vite, GSAP, qrcode, obscenity and resvg-wasm.

Made by Ayomide Oluwadare.
