import { useEffect, useState } from "react";
import { api } from "../lib/api.ts";
import { Link, useTitle } from "../lib/router.tsx";
import { Footer, TopBar } from "../components/Chrome.tsx";
import { useSea } from "../components/ui.tsx";
import s from "./Article.module.css";

function since(seconds: number) {
  if (seconds < 90) return `${seconds} seconds`;
  if (seconds < 5400) return `${Math.round(seconds / 60)} minutes`;
  return `${(seconds / 3600).toFixed(1)} hours`;
}

export default function HowItWorks() {
  useTitle("How it works · Once Around");
  useSea({ horizon: 0.82, mood: "night", snow: true });
  const [live, setLive] = useState<{ sockets: number; uptimeS: number; tides: number; geo: { country: string; city: string } } | null>(null);
  useEffect(() => {
    const load = () => api.hello().then(setLive).catch(() => {});
    load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, []);

  return (
    <>
      <TopBar />
      <main className={`page ${s.main}`}>
        <article className={`paper ${s.article}`}>
          <p className="eyebrow" style={{ color: "var(--red-deep)" }}>
            Under the sea
          </p>
          <h1 className={s.h1}>A ring that never sleeps</h1>
          <p className={s.lede}>
            Once Around runs on <b>Netlify Server</b>: one long-lived Node.js process that holds every ring in memory, keeps time for every gift, and talks to
            every open phone over WebSockets.
          </p>

          {live && (
            <ul className={s.stats} aria-label="Live from the server" aria-live="polite">
              <li>This instance woke {since(live.uptimeS)} ago</li>
              <li>The tide has turned {live.tides.toLocaleString()} times</li>
              <li>
                {live.sockets} {live.sockets === 1 ? "socket" : "sockets"} open
              </li>
              {live.geo.country && <li>You're sailing in from {[live.geo.city, live.geo.country].filter(Boolean).join(", ")}</li>}
            </ul>
          )}

          <figure className={s.figure}>
            <Diagram />
            <figcaption>Phones and screens hold WebSockets open to a single ring engine, which writes through to Netlify Blobs.</figcaption>
          </figure>

          <h2>Why this needs a long-running server</h2>
          <ul>
            <li>
              <b>Live presence.</b> A gift may only sail to an island whose lantern is lit. The server knows who is connected right now, with a short grace
              period for phones that blink offline.
            </li>
            <li>
              <b>Timers that run on their own.</b> Every holder has a deadline: 45 seconds at a family table, 10 minutes on the Global Ring. When it passes,
              the gift drifts on even if nobody touches anything. Something has to be awake to notice.
            </li>
            <li>
              <b>An in-memory ring with a tide loop.</b> Once a second, the <i>tide</i> walks every gift: it lands boats that have finished sailing, drifts
              gifts whose time is up, lets the elves write their wishes, detects Kula moments when a red and a gold gift share an island, and delivers
              Christmas-morning gifts on time.
            </li>
            <li>
              <b>WebSocket fan-out.</b> Each ring is a room. Every change is coalesced into one snapshot per ring every 120 ms and sent to everyone in it,
              personalised so that only a gift's current holder can read its earlier tags.
            </li>
          </ul>

          <h2>Surviving scale-to-zero</h2>
          <p>
            Netlify Server stops an idle instance after a few quiet minutes, so memory is a cache, not the truth. After every change the engine writes the
            whole sea to Netlify Blobs (debounced to about a second) and every homecoming is archived under its own key. Deadlines are stored as absolute
            timestamps, so when a request wakes a sleeping server it loads the state and runs the tide once to catch up: any gift whose deadline passed
            while the sea slept drifts on, and gift links open instantly.
          </p>
          <p>
            In the browser, the socket reconnects with exponential backoff and re-syncs the full state each time, so a phone that went to sleep at the
            dinner table wakes up exactly where the game is. When the server restarts it closes sockets with code 1012, and clients come straight back.
          </p>

          <h2>The pieces</h2>
          <pre className={s.code}>{`netlify/server/index.ts   handler: REST API, upgradeWebSocket(), OG images, page meta
server/engine.ts          the ring engine: rules, tide, presence, renown (pure, unit tested)
server/hub.ts             rooms and fan-out over WebSockets
server/store.ts           Netlify Blobs write-through + catch-up on boot
src/                      React + GSAP + Canvas 2D sea, all sound synthesised in Web Audio`}</pre>
          <p>
            Request geo from <code>getContext()</code> labels each island with its city and country. Open Graph images for every gift are drawn as SVG and
            rendered to PNG on the server, so a shared link shows the wrapped box, the recipient's name and how far it travelled.
          </p>
          <p>
            The code is open: <a href="https://github.com/Bennytimz/once-around">github.com/Bennytimz/once-around</a>.
          </p>
          <p className={s.back}>
            <Link href="/family" className="btn btn-ribbon">
              Try a Family Ring
            </Link>
          </p>
        </article>
      </main>
      <Footer />
    </>
  );
}

function Diagram() {
  const box = (x: number, y: number, w: number, h: number, title: string, lines: string[], fill = "#F8F1E4", stroke = "#2A211C") => (
    <g transform={`translate(${x},${y})`}>
      <rect width={w} height={h} rx="4" fill={fill} stroke={stroke} strokeWidth="2" />
      <text x={w / 2} y="28" textAnchor="middle" fontFamily="var(--font-display)" fontWeight="600" fontSize="20" fill={stroke === "#2A211C" ? "#2A211C" : "#F5EDE0"}>
        {title}
      </text>
      {lines.map((l, i) => (
        <text key={i} x={w / 2} y={52 + i * 20} textAnchor="middle" fontFamily="var(--font-ui)" fontSize="14" fill={stroke === "#2A211C" ? "#5A4A3E" : "#DCE8F0"}>
          {l}
        </text>
      ))}
    </g>
  );
  return (
    <svg viewBox="0 0 760 420" role="img" aria-label="Architecture: browsers connect over WebSockets and HTTPS to Netlify Server, which runs the ring engine and tide loop and persists to Netlify Blobs. Static assets come from the Netlify CDN.">
      <defs>
        <marker id="ar" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0 0 L10 5 L0 10 Z" fill="#2A211C" />
        </marker>
      </defs>
      {box(20, 30, 200, 110, "Host screen", ["the table on a TV", "QR code to join"])}
      {box(20, 170, 200, 110, "Phones", ["controllers", "wish, pass, unwrap"])}
      {box(20, 310, 200, 90, "Gift links", ["/g/:slug + OG image"])}
      <g transform="translate(300,40)">
        <rect width="250" height="340" rx="6" fill="#1F3D36" stroke="#14291f" strokeWidth="3" />
        <text x="125" y="34" textAnchor="middle" fontFamily="var(--font-display)" fontWeight="600" fontSize="22" fill="#F5EDE0">
          Netlify Server
        </text>
        <text x="125" y="56" textAnchor="middle" fontFamily="var(--font-ui)" fontSize="13" fill="#DCE8F0">
          one long-lived Node.js process
        </text>
        {[
          ["Ring engine", "rings · islands · gifts"],
          ["Tide loop · 1 s", "land · drift · Kula · elves"],
          ["WebSocket hub", "a room per ring"],
          ["REST + geo", "getContext().geo"],
        ].map(([a, b], i) => (
          <g key={a} transform={`translate(20,${78 + i * 64})`}>
            <rect width="210" height="52" rx="3" fill="#F5EDE0" />
            <text x="105" y="22" textAnchor="middle" fontFamily="var(--font-ui)" fontWeight="700" fontSize="15" fill="#2A211C">
              {a}
            </text>
            <text x="105" y="41" textAnchor="middle" fontFamily="var(--font-ui)" fontSize="13" fill="#5A4A3E">
              {b}
            </text>
          </g>
        ))}
      </g>
      {box(600, 120, 145, 110, "Netlify", ["Blobs", "state + archive"], "#F4B860")}
      {box(600, 280, 145, 90, "CDN", ["static app"], "#DCE8F0")}
      <path d="M222 85 L298 120" stroke="#2A211C" strokeWidth="2.5" markerEnd="url(#ar)" markerStart="url(#ar)" />
      <path d="M222 225 L298 225" stroke="#2A211C" strokeWidth="2.5" markerEnd="url(#ar)" markerStart="url(#ar)" />
      <path d="M222 355 L298 320" stroke="#2A211C" strokeWidth="2.5" markerEnd="url(#ar)" />
      <text x="232" y="214" fontFamily="var(--font-hand)" fontWeight="600" fontSize="17" fill="#C8323C">
        WebSockets
      </text>
      <path d="M552 175 L598 175" stroke="#2A211C" strokeWidth="2.5" markerEnd="url(#ar)" markerStart="url(#ar)" />
      <text x="548" y="164" fontFamily="var(--font-hand)" fontWeight="600" fontSize="15" fill="#C8323C">
        write-through
      </text>
    </svg>
  );
}
