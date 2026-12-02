# Netlify Unwrapped · Week 1 submission

| Field | Value |
| --- | --- |
| Name | Ayomide Oluwadare |
| Email | oluwadare1803@gmail.com |
| App name | Once Around |
| Theme | Gifting or games |
| Primitive | Netlify Server |
| Live URL | https://once-around.netlify.app |
| Netlify team | bennytimz |
| Code | https://github.com/Bennytimz/once-around |
| Test username | *(blank: no login needed)* |
| Test password | *(blank: no login needed)* |
| X | `@your-handle` |
| LinkedIn | `linkedin.com/in/your-profile` |
| Bluesky | `@your-handle.bsky.social` |

**Demo video:** `video/out/once-around-demo.mp4` (2:24, 1080p) · `video/out/once-around-60s.mp4` (58 s, 1080×1920) · poster `docs/poster.png` · GIF `video/out/once-around-10s.gif`
**Primitive diagram:** `submission/primitive.png` · **Live clip:** `submission/primitive-clip.mp4`

## One line

A gift that sails the world before it reaches you: it passes through a ring of people, each ties on a wish, and the person you love unwraps the whole journey. Inspired by the Kula Ring.

## How does your app use the primitive?

Once Around is one long-lived Netlify Server process that *is* the game: it holds every ring, island and gift in memory and keeps an open WebSocket (`upgradeWebSocket`) to every phone, TV and browser at the table. A one-second tide loop runs on the server whether or not anyone is clicking. It drifts gifts on when a holder's frost timer runs out, lands boats, lets the elves write wishes, spots Kula moments, and delivers Christmas-morning gifts on time. Live presence ("is this island's lantern lit?") comes from the open sockets, and `getContext().geo` labels each island with its city and country with no login. Every change writes through to Netlify Blobs with absolute deadlines, so when the server scales to zero and wakes up, it catches up on whatever happened while the sea slept and gift links keep working. The same server also renders a per-gift Open Graph image, so every shared link unfurls as a wrapped box.

## Try it in 60 seconds (solo)

1. Open https://once-around.netlify.app/family and start a ring.
2. Tap **Practice with the elves**. Four clearly labelled elves join, and a Kula moment happens straight away.
3. When a gift reaches you, tie on a wish. When one comes home, tap **Unwrap together**.

For the full experience, open the table on a laptop or TV and join from two phones with the QR code.
