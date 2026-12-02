import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from "remotion";
import { FPS } from "./data";
import { C } from "./parts";
import { PaperDefs, PaperFinish, ramp, Stars } from "./papercut";

/*
 * How it runs, built piece by piece as the narration names each part:
 * Netlify Server → every ring in memory → tide loop → WebSockets → phones → Netlify Blobs → sleep and wake.
 * Times are seconds into the scene (voice starts at 0.35 s).
 */
const AT = { server: 0.6, rings: 5.0, tide: 6.4, sockets: 9.4, phones: 10.4, blobs: 12.6, sleep: 14.2, wake: 15.6 };

const pop = (t: number, at: number) => interpolate(t, [at, at + 0.5], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.back(1.6)) });
/** A highlight that flares when a part is named, then settles to a soft glow. */
const flare = (t: number, at: number) => (t < at ? 0 : Math.max(0.25, 1 - (t - at) / 2.2));

const SANS = "Instrument Sans";
const SERIF = "Fraunces";

function Phone({ x, y, t, i }: { x: number; y: number; t: number; i: number }) {
  const p = pop(t, AT.phones + i * 0.18);
  return (
    <g transform={`translate(${x} ${y}) scale(${p * 0.85})`} opacity={Math.min(1, p)}>
      <rect x="-52" y="-92" width="104" height="184" rx="16" fill="#1b2a3c" stroke={C.cream} strokeWidth="4" filter="url(#pc-soft)" />
      <rect x="-42" y="-76" width="84" height="150" rx="6" fill="#163a5c" />
      <circle cx="0" cy="-6" r={24 + Math.sin(t * 3 + i) * 2} fill="none" stroke={i === 1 ? C.gold : C.red} strokeWidth="3" strokeDasharray="6 5" />
      <path d="M-10 10 Q0 2 10 10 L6 18 L-6 18 Z" fill="#2C5A4C" />
      <rect x="-5" y="-4" width="10" height="9" fill={C.red} />
    </g>
  );
}

export function ServerDiagram({ len }: { len: number }) {
  const f = useCurrentFrame();
  const t = f / FPS;
  const push = interpolate(t, [0, len], [1.0, 1.06], { easing: Easing.inOut(Easing.sin) });
  const sleep = ramp(t, AT.sleep, AT.sleep + 0.6) * (1 - ramp(t, AT.wake, AT.wake + 0.5));
  const tick = Math.floor(t);
  const tickK = interpolate(t - tick, [0, 0.25], [1, 0], { extrapolateRight: "clamp" });
  const server = pop(t, AT.server);
  const phoneY = [250, 440, 630];
  const S = { x: 600, y: 150, w: 720, h: 560 };
  const blobX = 1660;
  const blobY = 430;
  const blobs = pop(t, AT.blobs);
  const wakeArrow = ramp(t, AT.wake, AT.wake + 0.8);
  return (
    <AbsoluteFill style={{ background: "#050d18" }}>
      <svg viewBox="0 0 1920 1080" style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}>
        <PaperDefs />
        <defs>
          <radialGradient id="dg-bg" cx="50%" cy="40%">
            <stop offset="0" stopColor="#173b5c" />
            <stop offset="1" stopColor="#07121f" />
          </radialGradient>
          <linearGradient id="dg-card" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#F5EDE0" />
            <stop offset="1" stopColor="#E6D6B8" />
          </linearGradient>
        </defs>
        <rect width="1920" height="1080" fill="url(#dg-bg)" />
        <Stars t={t} n={60} w={2400} h={1080} />
        <g transform={`translate(960 520) scale(${push}) translate(-960 -520)`}>
          {/* WebSockets: a live line to every phone, with messages travelling both ways */}
          {phoneY.map((py, i) => {
            const k = ramp(t, AT.sockets + i * 0.15, AT.sockets + 0.7 + i * 0.15);
            const x0 = 250;
            const x1 = S.x;
            const y1 = S.y + 190 + i * 130;
            const d = `M${x0} ${py} C${x0 + 150} ${py} ${x1 - 150} ${y1} ${x1} ${y1}`;
            const along = (u: number) => {
              const v = 1 - u;
              return [v * v * v * x0 + 3 * v * v * u * (x0 + 150) + 3 * v * u * u * (x1 - 150) + u * u * u * x1, v * v * v * py + 3 * v * v * u * py + 3 * v * u * u * y1 + u * u * u * y1];
            };
            const m1 = along((t * 0.6 + i * 0.3) % 1);
            const m2 = along(1 - ((t * 0.5 + i * 0.45) % 1));
            return (
              <g key={i} opacity={k}>
                <path d={d} stroke={C.frost} strokeOpacity={0.25 + flare(t, AT.sockets) * 0.6} strokeWidth="5" fill="none" pathLength={1} strokeDasharray={`${k} 1`} />
                {k > 0.95 && (
                  <>
                    <circle cx={m1[0]} cy={m1[1]} r="8" fill={C.amber} />
                    <circle cx={m2[0]} cy={m2[1]} r="7" fill={C.frost} />
                  </>
                )}
              </g>
            );
          })}
          <g opacity={ramp(t, AT.sockets, AT.sockets + 0.5)}>
            <rect x="300" y="104" width="270" height="60" rx="4" fill={C.kraft} transform="rotate(-3 435 134)" filter="url(#pc-soft)" />
            <text x="435" y="146" textAnchor="middle" fontFamily={SANS} fontWeight="500" fontSize="40" fill={C.ink} transform="rotate(-3 435 134)">
              WebSockets
            </text>
          </g>
          {phoneY.map((py, i) => (
            <Phone key={i} x={190} y={py} t={t} i={i} />
          ))}
          <g opacity={ramp(t, AT.phones, AT.phones + 0.5)}>
            <text x="190" y="770" textAnchor="middle" fontFamily={SANS} fontWeight="500" fontSize="36" fill={C.cream}>
              every phone
            </text>
          </g>

          {/* Netlify Server: one long-lived process */}
          <g transform={`translate(${S.x + S.w / 2} ${S.y + S.h / 2}) scale(${server}) translate(${-(S.x + S.w / 2)} ${-(S.y + S.h / 2)})`} opacity={Math.min(1, server)}>
            <rect x={S.x - 14} y={S.y - 14} width={S.w + 28} height={S.h + 28} rx="22" fill="none" stroke={C.amber} strokeOpacity={flare(t, AT.server) * (1 - sleep)} strokeWidth="8" />
            <rect x={S.x} y={S.y} width={S.w} height={S.h} rx="14" fill="url(#dg-card)" filter="url(#pc-shadow)" />
            <text x={S.x + 40} y={S.y + 76} fontFamily={SERIF} fontWeight="600" fontSize="58" fill={C.ink}>
              Netlify Server
            </text>
            <text x={S.x + 42} y={S.y + 124} fontFamily={SANS} fontWeight="500" fontSize="34" fill="#5b4a3c">
              one long-lived process
            </text>
            {/* every ring, in memory */}
            <g opacity={ramp(t, AT.rings, AT.rings + 0.5)}>
              <rect x={S.x + 30} y={S.y + 150} width="330" height="330" rx="10" fill="#0f2740" stroke={C.amber} strokeOpacity={flare(t, AT.rings)} strokeWidth="5" />
              {[0, 1, 2].map((r) => {
                const cxr = S.x + 195;
                const cyr = S.y + 315;
                const rr = 46 + r * 36;
                return (
                  <g key={r}>
                    <circle cx={cxr} cy={cyr} r={rr} fill="none" stroke={r === 1 ? C.gold : C.red} strokeOpacity=".7" strokeWidth="3" strokeDasharray="7 6" />
                    {Array.from({ length: 5 + r }, (_, k) => {
                      const a = (k / (5 + r)) * Math.PI * 2 + r;
                      return <circle key={k} cx={cxr + Math.cos(a) * rr} cy={cyr + Math.sin(a) * rr} r="7" fill="#2f6447" />;
                    })}
                    <circle cx={cxr + Math.cos(t * (r % 2 ? -0.9 : 0.7) + r * 2) * rr} cy={cyr + Math.sin(t * (r % 2 ? -0.9 : 0.7) + r * 2) * rr} r="9" fill={C.amber} />
                  </g>
                );
              })}
              <text x={S.x + 195} y={S.y + 528} textAnchor="middle" fontFamily={SANS} fontWeight="500" fontSize="32" fill={C.ink}>
                every ring, in memory
              </text>
            </g>
            {/* the tide loop: one beat a second keeps time for every gift */}
            <g opacity={ramp(t, AT.tide, AT.tide + 0.5)}>
              <g transform={`translate(${S.x + 550} ${S.y + 315})`}>
                <circle r={88 + tickK * 10} fill={C.amber} opacity={0.12 + tickK * 0.25} />
                <g transform={`rotate(${tick * 30 + (1 - tickK) * 30})`}>
                  <path d="M0 -70 A70 70 0 1 1 -62 -32" fill="none" stroke={C.ink} strokeWidth="9" strokeLinecap="round" />
                  <path d="M-80 -46 L-62 -32 L-44 -50" fill="none" stroke={C.ink} strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
                </g>
                <circle r="70" fill="none" stroke={C.amber} strokeOpacity={flare(t, AT.tide)} strokeWidth="6" />
                <text y="14" textAnchor="middle" fontFamily={SERIF} fontWeight="600" fontSize="40" fill={C.ink}>
                  1 s
                </text>
              </g>
              <text x={S.x + 550} y={S.y + 528} textAnchor="middle" fontFamily={SANS} fontWeight="500" fontSize="32" fill={C.ink}>
                the tide loop
              </text>
            </g>
            {/* sleep: the lights go down, then it wakes exactly where it was */}
            <rect x={S.x} y={S.y} width={S.w} height={S.h} rx="14" fill="#07121f" opacity={sleep * 0.72} />
            <g opacity={sleep}>
              <text x={S.x + S.w / 2} y={S.y + S.h / 2 + 20} textAnchor="middle" fontFamily={SERIF} fontWeight="600" fontSize="72" fill={C.frost}>
                z z z
              </text>
            </g>
          </g>

          {/* writes through to Netlify Blobs */}
          <g opacity={ramp(t, AT.blobs, AT.blobs + 0.4)}>
            <path d={`M${S.x + S.w + 16} 380 L${blobX - 150} 380`} stroke={C.cream} strokeWidth="6" fill="none" />
            <path d={`M${blobX - 172} 364 L${blobX - 146} 380 L${blobX - 172} 396`} fill="none" stroke={C.cream} strokeWidth="6" strokeLinejoin="round" />
            {[0, 1].map((k) => {
              const u = (t * 0.7 + k * 0.5) % 1;
              return <rect key={k} x={S.x + S.w + 24 + u * (blobX - 190 - S.x - S.w)} y="370" width="22" height="20" rx="3" fill={C.amber} opacity={sleep > 0.5 ? 0 : 1} />;
            })}
            <text x={(S.x + S.w + blobX - 150) / 2} y="350" textAnchor="middle" fontFamily={SANS} fontWeight="500" fontSize="30" fill={C.cream}>
              writes through
            </text>
          </g>
          <g opacity={wakeArrow}>
            <path d={`M${blobX - 150} 500 L${S.x + S.w + 36} 500`} stroke={C.gold} strokeWidth="6" fill="none" pathLength={1} strokeDasharray={`${wakeArrow} 1`} />
            <path d={`M${S.x + S.w + 58} 484 L${S.x + S.w + 32} 500 L${S.x + S.w + 58} 516`} fill="none" stroke={C.gold} strokeWidth="6" strokeLinejoin="round" opacity={wakeArrow > 0.9 ? 1 : 0} />
            <text x={blobX} y="700" textAnchor="middle" fontFamily={SANS} fontWeight="500" fontSize="30" fill={C.gold}>
              wakes where it left off
            </text>
          </g>
          <g transform={`translate(${blobX} ${blobY}) scale(${blobs})`} opacity={Math.min(1, blobs)}>
            <ellipse cx="0" cy="-130" rx="138" ry="52" fill="none" stroke={C.amber} strokeOpacity={flare(t, AT.blobs)} strokeWidth="8" />
            <path d="M-130 -120 L-130 120 A130 46 0 0 0 130 120 L130 -120 Z" fill="url(#dg-card)" filter="url(#pc-shadow)" />
            {[-40, 40].map((y) => (
              <path key={y} d={`M-130 ${y} A130 46 0 0 0 130 ${y}`} fill="none" stroke="#b8a483" strokeWidth="3" />
            ))}
            <ellipse cx="0" cy="-120" rx="130" ry="46" fill="#fbf6ec" stroke="#b8a483" strokeWidth="3" />
            <text x="0" y="222" textAnchor="middle" fontFamily={SERIF} fontWeight="600" fontSize="50" fill={C.cream}>
              Netlify Blobs
            </text>
            <text x="0" y="-8" textAnchor="middle" fontFamily={SANS} fontWeight="500" fontSize="30" fill={C.ink}>
              every ring,
            </text>
            <text x="0" y="32" textAnchor="middle" fontFamily={SANS} fontWeight="500" fontSize="30" fill={C.ink}>
              every gift
            </text>
          </g>
        </g>
      </svg>
      <PaperFinish vignette={0.55} />
    </AbsoluteFill>
  );
}
