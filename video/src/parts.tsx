import type { CSSProperties, ReactNode } from "react";
import { AbsoluteFill, Img, interpolate, OffthreadVideo, staticFile, useCurrentFrame, useVideoConfig, Easing } from "remotion";
import { CAPTIONS, FPS } from "./data";

export const C = {
  night: "#0B1A2B",
  deep: "#07121f",
  cream: "#F5EDE0",
  kraft: "#ECDCBC",
  ink: "#2A211C",
  red: "#C8323C",
  gold: "#D9A441",
  amber: "#F4B860",
  frost: "#DCE8F0",
};

export const fonts = `
@font-face { font-family: "Fraunces"; font-weight: 600; src: url(${staticFile("fonts/fr600.ttf")}); }
@font-face { font-family: "Fraunces"; font-weight: 400; font-style: italic; src: url(${staticFile("fonts/fr400i.ttf")}); }
@font-face { font-family: "Instrument Sans"; font-weight: 500; src: url(${staticFile("fonts/is500.ttf")}); }
@font-face { font-family: "Caveat"; font-weight: 600; src: url(${staticFile("fonts/cv600.ttf")}); }
`;

/** A slow push-in over the length of the shot keeps every frame moving. */
function useDrift(len: number, zoom: [number, number]) {
  const f = useCurrentFrame();
  return interpolate(f, [0, len * FPS], zoom, { extrapolateRight: "clamp", easing: Easing.inOut(Easing.sin) });
}

export function Footage({
  src,
  from,
  rate = 1,
  len,
  zoom = [1.0, 1.06],
  origin = "50% 50%",
  position = "50% 50%",
  style,
}: {
  src: string;
  from: number;
  rate?: number;
  len: number;
  zoom?: [number, number];
  origin?: string;
  position?: string;
  style?: CSSProperties;
}) {
  const s = useDrift(len, zoom);
  return (
    <AbsoluteFill style={{ overflow: "hidden", ...style }}>
      <OffthreadVideo
        src={staticFile(`footage/${src}`)}
        trimBefore={Math.max(0, Math.round(from * FPS))}
        playbackRate={rate}
        muted
        style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: position, transform: `scale(${s})`, transformOrigin: origin }}
      />
    </AbsoluteFill>
  );
}

export function Still({ src, len, zoom = [1.02, 1.12], origin = "50% 50%" }: { src: string; len: number; zoom?: [number, number]; origin?: string }) {
  const s = useDrift(len, zoom);
  return (
    <AbsoluteFill style={{ overflow: "hidden", background: C.night }}>
      <Img src={staticFile(src)} style={{ width: "100%", height: "100%", objectFit: "contain", transform: `scale(${s})`, transformOrigin: origin }} />
    </AbsoluteFill>
  );
}

/** A phone, with its footage, gently floating. */
export function Phone({ src, from, rate = 1, height, x, y, len, tilt = -2 }: { src: string; from: number; rate?: number; height: number; x: number; y: number; len: number; tilt?: number }) {
  const f = useCurrentFrame();
  const width = height * (390 / 844);
  const bob = Math.sin(f / 40) * 6;
  const rot = interpolate(f, [0, len * FPS], [tilt, tilt * 0.3]);
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y + bob,
        width: width + 28,
        height: height + 28,
        borderRadius: 54,
        background: "#14100d",
        padding: 14,
        boxShadow: "0 40px 80px rgb(0 0 0 / 0.55), inset 0 0 0 2px #3a2f27",
        transform: `rotate(${rot}deg)`,
      }}
    >
      <div style={{ position: "relative", width, height, borderRadius: 42, overflow: "hidden", background: C.night }}>
        <OffthreadVideo src={staticFile(`footage/${src}`)} trimBefore={Math.round(from * FPS)} playbackRate={rate} muted style={{ width: "100%", height: "100%", objectFit: "cover" }} />
      </div>
    </div>
  );
}

export function Backdrop({ children }: { children?: ReactNode }) {
  return <AbsoluteFill style={{ background: `radial-gradient(ellipse at 70% 20%, #173b5c 0%, ${C.night} 55%, ${C.deep} 100%)` }}>{children}</AbsoluteFill>;
}

/** Fade in from the dark at the start of each scene. */
export function FadeIn({ children, frames = 10 }: { children: ReactNode; frames?: number }) {
  const f = useCurrentFrame();
  return <AbsoluteFill style={{ opacity: interpolate(f, [0, frames], [0, 1], { extrapolateRight: "clamp" }) }}>{children}</AbsoluteFill>;
}

/** Burned-in captions for one voice line. `offset` is when the line starts, in seconds. */
export function Captions({ id, offset, vertical = false }: { id: string; offset: number; vertical?: boolean }) {
  const f = useCurrentFrame();
  const t = f / FPS - offset;
  const cue = CAPTIONS[id]?.find((c) => t >= c.start && t < c.end + 0.15);
  if (!cue) return null;
  const local = (t - cue.start) * FPS;
  const opacity = interpolate(local, [0, 5], [0, 1], { extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: vertical ? 300 : 64, pointerEvents: "none" }}>
      <div
        style={{
          maxWidth: vertical ? 900 : 1400,
          padding: vertical ? "18px 30px" : "14px 30px",
          background: "rgb(7 18 31 / 0.82)",
          borderRadius: 6,
          color: C.cream,
          fontFamily: "Instrument Sans",
          fontWeight: 500,
          fontSize: vertical ? 50 : 40,
          lineHeight: 1.3,
          textAlign: "center",
          opacity,
          boxShadow: "0 10px 30px rgb(0 0 0 / 0.35)",
        }}
      >
        {cue.text}
      </div>
    </AbsoluteFill>
  );
}

/** A kraft label that hangs in, used for scene titles. */
export function Label({ children, x, y, delay = 0, rotate = -2, size = 30 }: { children: ReactNode; x: number; y: number; delay?: number; rotate?: number; size?: number }) {
  const f = useCurrentFrame() - delay * FPS;
  const drop = interpolate(f, [0, 14], [-40, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.back(2)) });
  const opacity = interpolate(f, [0, 8], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y + drop,
        opacity,
        transform: `rotate(${rotate + Math.sin(f / 30) * 0.8}deg)`,
        background: C.kraft,
        color: C.ink,
        fontFamily: "Caveat",
        fontWeight: 600,
        fontSize: size,
        padding: "10px 26px 8px 44px",
        clipPath: "polygon(18px 0, 100% 0, 100% 100%, 18px 100%, 0 50%)",
        boxShadow: "0 8px 20px rgb(0 0 0 / 0.35)",
      }}
    >
      <span style={{ position: "absolute", left: 24, top: "50%", width: 10, height: 10, marginTop: -5, borderRadius: 5, background: C.night }} />
      {children}
    </div>
  );
}

export function Title({ big, sub, url, align = "left", vertical = false }: { big: string; sub?: string; url?: string; align?: "left" | "center"; vertical?: boolean }) {
  const f = useCurrentFrame();
  const a = (d: number) => ({
    opacity: interpolate(f, [d, d + 12], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
    transform: `translateY(${interpolate(f, [d, d + 16], [30, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) })}px)`,
  });
  return (
    <div style={{ textAlign: align, color: C.cream }}>
      <div style={{ fontFamily: "Fraunces", fontWeight: 600, fontSize: vertical ? 120 : 132, lineHeight: 1, textShadow: "0 6px 40px rgb(0 0 0 / 0.5)", ...a(0) }}>{big}</div>
      {sub && <div style={{ fontFamily: "Fraunces", fontStyle: "italic", fontWeight: 400, fontSize: vertical ? 46 : 52, color: C.amber, marginTop: 18, maxWidth: vertical ? 900 : undefined, marginInline: vertical ? "auto" : undefined, lineHeight: 1.2, textWrap: "balance", ...a(10) }}>{sub}</div>}
      {url && <div style={{ fontFamily: "Caveat", fontWeight: 600, fontSize: vertical ? 58 : 60, color: C.frost, marginTop: 28, ...a(20) }}>{url}</div>}
    </div>
  );
}
