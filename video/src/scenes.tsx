import type { ReactNode } from "react";
import { AbsoluteFill, Audio, interpolate, Sequence, staticFile, useCurrentFrame } from "remotion";
import { DUR, FPS, M, VO_IN } from "./data";
import { Backdrop, C, Captions, FadeIn, Footage, fonts, Label, Phone, Still, Title } from "./parts";

export interface Scene {
  id: string;
  pad: number;
  render: (len: number) => ReactNode;
}

/** Darkens the shot from `at` seconds so a title can sit on top. */
function Dim({ at }: { at: number }) {
  const f = useCurrentFrame();
  const o = interpolate(f, [at * FPS, at * FPS + 12], [0, 0.72], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return <AbsoluteFill style={{ background: C.deep, opacity: o }} />;
}

export const sceneLen = (s: Scene, voIn = VO_IN) => voIn + DUR[s.id] + s.pad;

/** The landscape cut: about two minutes twenty. */
export const DEMO: Scene[] = [
  {
    id: "s01-1915",
    pad: 0.9,
    render: (len) => (
      <>
        <Footage src="landing.mp4" from={1} rate={1.7} len={len} zoom={[1.0, 1.05]} />
        <Label x={1380} y={70} delay={0.6}>
          the Kula Ring, Milne Bay
        </Label>
      </>
    ),
  },
  {
    id: "s02-title",
    pad: 1.0,
    render: (len) => (
      <>
        <Footage src="landing.mp4" from={64} len={len} zoom={[1.06, 1.0]} origin="50% 30%" />
        <Dim at={3.0} />
        <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
          <Sequence from={Math.round(3.2 * FPS)} layout="none">
            <Title big="Once Around" sub="a gift that sails the world before it reaches you" align="center" />
          </Sequence>
        </AbsoluteFill>
      </>
    ),
  },
  {
    id: "s03-table",
    pad: 0.9,
    render: (len) => (
      <>
        <Footage src="family-tv.mp4" from={M.tv.joins - 0.4} len={len} zoom={[1.0, 1.05]} origin="40% 50%" />
        <Phone src="family-dad.mp4" from={M.dad.wrap - 14.4} height={720} x={70} y={260} len={len} tilt={-3} />
        <Label x={1330} y={820} delay={1}>
          TV: Mum · phones: Dad, Tobi, Ada
        </Label>
      </>
    ),
  },
  {
    id: "s04-wrap",
    pad: 0.9,
    render: (len) => (
      <Backdrop>
        <Footage src="family-tv.mp4" from={M.tv.dadWraps - 0.3} rate={1.4} len={len} zoom={[1.15, 1.25]} origin="30% 45%" style={{ left: 760 }} />
        <AbsoluteFill style={{ background: `linear-gradient(90deg, ${C.night} 760px, transparent 900px)` }} />
        <Phone src="family-dad.mp4" from={M.dad.wrap - 0.3} rate={1.4} height={900} x={200} y={60} len={len} tilt={-2} />
        <Label x={1460} y={70} delay={0.4}>
          red sails clockwise
        </Label>
      </Backdrop>
    ),
  },
  {
    id: "s05-held",
    pad: 0.9,
    render: (len) => (
      <Backdrop>
        <Footage src="family-tv.mp4" from={50} len={len} zoom={[1.2, 1.28]} origin="35% 50%" style={{ left: 760 }} />
        <AbsoluteFill style={{ background: `linear-gradient(90deg, ${C.night} 760px, transparent 900px)` }} />
        <Phone src="family-ada.mp4" from={50} height={900} x={200} y={60} len={len} tilt={2} />
        <Label x={1500} y={70} delay={0.6} rotate={2}>
          Ada's phone: frost!
        </Label>
      </Backdrop>
    ),
  },
  {
    id: "s06-kula",
    pad: 0.9,
    render: (len) => <Footage src="family-tv.mp4" from={M.tv.elves + 3} len={len} zoom={[1.0, 1.6]} origin="14% 56%" />,
  },
  {
    id: "s07-elves",
    pad: 0.8,
    render: (len) => (
      <>
        <Footage src="family-tv.mp4" from={M.tv.sailed + 30} len={len} zoom={[1.1, 1.3]} origin="22% 70%" />
        <Label x={90} y={80} delay={0.5}>
          elves are always labelled as elves
        </Label>
      </>
    ),
  },
  {
    id: "s08-finale",
    pad: 1.0,
    render: (len) => <Footage src="family-tv.mp4" from={M.tv.finale + 0.4} rate={1.35} len={len} zoom={[1.0, 1.08]} origin="50% 40%" />,
  },
  {
    id: "s09-global",
    pad: 0.9,
    render: (len) => (
      <>
        {/* The living Global Ring: the Night Sailors keep gifts moving. */}
        <Sequence durationInFrames={Math.round(5.5 * FPS)}>
          <Footage src="sealive.mp4" from={2} len={5.5} zoom={[1.0, 1.06]} origin="34% 45%" />
        </Sequence>
        <Sequence from={Math.round(5.5 * FPS)} durationInFrames={Math.round(5.2 * FPS)}>
          <FadeIn frames={8}>
            <Footage src="sealive.mp4" from={21} len={5.2} zoom={[1.3, 1.42]} origin="34% 42%" />
          </FadeIn>
        </Sequence>
        {/* "Choose Christmas morning": the delivery step of the launch form. */}
        <Sequence from={Math.round(10.7 * FPS)}>
          <FadeIn frames={8}>
            <Footage src="sea.mp4" from={17.8} len={len - 10.7} zoom={[1.08, 1.16]} origin="50% 45%" />
          </FadeIn>
        </Sequence>
        <Sequence durationInFrames={Math.round(10.7 * FPS)}>
          <Label x={90} y={150} delay={1}>
            Night Sailors keep the sea alive — even at 3am
          </Label>
        </Sequence>
      </>
    ),
  },
  {
    id: "s10-server",
    pad: 1.0,
    render: (len) => (
      <>
        <Sequence durationInFrames={Math.round(9.5 * FPS)}>
          <Still src="primitive.png" len={9.5} zoom={[0.98, 1.06]} origin="45% 45%" />
        </Sequence>
        <Sequence from={Math.round(9.5 * FPS)}>
          <FadeIn frames={8}>
            <Footage src="how.mp4" from={M.how.scroll + 2} rate={1.8} len={len - 9.5} zoom={[1.0, 1.05]} />
          </FadeIn>
        </Sequence>
      </>
    ),
  },
  {
    id: "s11-outro",
    pad: 3.0,
    render: (len) => (
      <Backdrop>
        <Phone src="gift.mp4" from={M.gift.pull - 0.3} rate={1.5} height={900} x={1180} y={70} len={len} tilt={3} />
        <AbsoluteFill style={{ justifyContent: "center", paddingLeft: 140 }}>
          <Title big="Once Around" sub="Never kept. Always passed on." url="once-around.netlify.app" />
        </AbsoluteFill>
      </Backdrop>
    ),
  },
];

/** The 60-second vertical cut: phones first. */
export const VERTICAL: Scene[] = [
  {
    id: "s02-title",
    pad: 0.1,
    render: (len) => (
      <>
        <Footage src="landing.mp4" from={64} len={len} zoom={[1.08, 1.0]} position="50% 50%" />
        <Dim at={3.0} />
        <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", paddingBottom: 200 }}>
          <Sequence from={Math.round(3.2 * FPS)} layout="none">
            <Title big="Once Around" sub="a gift that sails the world before it reaches you" align="center" vertical />
          </Sequence>
        </AbsoluteFill>
      </>
    ),
  },
  { id: "s04-wrap", pad: 0.1, render: (len) => <Footage src="family-dad.mp4" from={M.dad.wrap - 0.3} rate={1.4} len={len} zoom={[1.0, 1.06]} /> },
  { id: "s05-held", pad: 0.1, render: (len) => <Footage src="family-ada.mp4" from={50} len={len} zoom={[1.0, 1.08]} origin="50% 70%" /> },
  { id: "s06-kula", pad: 0.1, render: (len) => <Footage src="family-tv.mp4" from={M.tv.elves + 3} len={len} zoom={[1.0, 1.35]} position="12% 50%" origin="30% 55%" /> },
  { id: "s08-finale", pad: 0.1, render: (len) => <Footage src="family-tv.mp4" from={M.tv.finale + 2.5} rate={1.35} len={len} zoom={[1.0, 1.08]} position="50% 50%" /> },
  {
    id: "s11-outro",
    pad: 0.6,
    render: (len) => (
      <>
        <Footage src="gift.mp4" from={M.gift.pull + 5} rate={1.4} len={len} zoom={[1.0, 1.06]} />
        <AbsoluteFill style={{ background: "linear-gradient(rgb(7 18 31 / 0.97) 0%, rgb(7 18 31 / 0.94) 32%, transparent 52%)" }} />
        <AbsoluteFill style={{ alignItems: "center", paddingTop: 220 }}>
          <Title big="Once Around" sub="Never kept. Always passed on." url="once-around.netlify.app" align="center" vertical />
        </AbsoluteFill>
      </>
    ),
  },
];

export const totalFrames = (scenes: Scene[], voIn = VO_IN) => scenes.reduce((a, s) => a + Math.round(sceneLen(s, voIn) * FPS), 0);

export function Cut({ scenes, vertical = false, voIn = VO_IN }: { scenes: Scene[]; vertical?: boolean; voIn?: number }) {
  const f = useCurrentFrame();
  const total = totalFrames(scenes, voIn);
  let at = 0;
  const seqs = scenes.map((s) => {
    const len = sceneLen(s, voIn);
    const frames = Math.round(len * FPS);
    const el = (
      <Sequence key={s.id} from={at} durationInFrames={frames}>
        <FadeIn>{s.render(len)}</FadeIn>
        <Sequence from={Math.round(voIn * FPS)} layout="none">
          <Audio src={staticFile(`vo/${s.id}.m4a`)} />
        </Sequence>
        <Captions id={s.id} offset={voIn} vertical={vertical} />
      </Sequence>
    );
    at += frames;
    return el;
  });
  // Music bed under everything (already mastered to -28 LUFS), faded in and out.
  const music = interpolate(f, [0, 30, total - 75, total], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ background: C.deep }}>
      <style>{fonts}</style>
      {seqs}
      <Audio src={staticFile("music/silent-night.m4a")} volume={music} />
    </AbsoluteFill>
  );
}
