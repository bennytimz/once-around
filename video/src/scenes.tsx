import type { ReactNode } from "react";
import { AbsoluteFill, Audio, interpolate, Sequence, staticFile, useCurrentFrame } from "remotion";
import { DUR, FPS, M, VO_IN } from "./data";
import { ServerDiagram } from "./diagram";
import { Opening1915, RingTitle } from "./papercut";
import { Backdrop, C, Captions, FadeIn, Footage, fonts, Label, Phone, Title } from "./parts";

export interface Scene {
  id: string;
  pad: number;
  render: (len: number) => ReactNode;
}


export const sceneLen = (s: Scene, voIn = VO_IN) => voIn + DUR[s.id] + s.pad;

/** The landscape cut: about two minutes twenty. */
export const DEMO: Scene[] = [
  {
    id: "s01-1915",
    // Holds the scene at 588 frames so nothing after it moves.
    pad: 2.93,
    render: (len) => (
      <>
        <Opening1915 len={len} />
        <Label x={90} y={80} delay={6.6}>
          the Trobriand Islands, Milne Bay
        </Label>
      </>
    ),
  },
  {
    id: "s02-title",
    pad: 1.0,
    render: (len) => <RingTitle len={len} titleAt={3.2} sub="a gift that sails the world before it reaches you" />,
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
    // The homecoming on a big screen, with the new paper, ribbon and snow.
    render: (len) => <Footage src="giftdesk.mp4" from={M.giftdesk.pull - 0.4} rate={1.35} len={len} zoom={[1.3, 1.18]} origin="50% 42%" />,
  },
  {
    id: "s09-global",
    pad: 0.9,
    render: (len) => (
      <>
        {/* The living Global Ring: the Night Sailors keep gifts moving. */}
        <Sequence durationInFrames={Math.round(5.5 * FPS)}>
          <Footage src="sealive.mp4" from={2} len={5.5} zoom={[1.27, 1.32]} origin="8% 64%" />
        </Sequence>
        <Sequence from={Math.round(5.5 * FPS)} durationInFrames={Math.round(5.2 * FPS)}>
          <FadeIn frames={8}>
            <Footage src="sealive.mp4" from={21} len={5.2} zoom={[1.34, 1.42]} origin="12% 68%" />
          </FadeIn>
        </Sequence>
        {/* "Choose Christmas morning": the delivery step of the launch form. */}
        <Sequence from={Math.round(10.7 * FPS)}>
          <FadeIn frames={8}>
            <Footage src="sea.mp4" from={17.8} len={len - 10.7} zoom={[1.08, 1.16]} origin="50% 45%" />
          </FadeIn>
        </Sequence>
        <Sequence durationInFrames={Math.round(10.7 * FPS)}>
          {/* Fade out the edge of the side panel so only the ring shows. */}
          <AbsoluteFill style={{ background: `linear-gradient(90deg, transparent 88%, ${C.night} 99%)` }} />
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
    render: (len) => <ServerDiagram len={len} />,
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
  // The hook, over the strongest picture: the ring with gifts sailing it.
  { id: "v01-hook", pad: 0.9, render: (len) => <RingTitle len={len} titleAt={4.0} vertical /> },
  { id: "s04-wrap", pad: 0.1, render: (len) => <Footage src="family-dad.mp4" from={M.dad.wrap - 0.3} rate={1.4} len={len} zoom={[1.0, 1.06]} /> },
  { id: "s05-held", pad: 0.1, render: (len) => <Footage src="family-ada.mp4" from={50} len={len} zoom={[1.0, 1.08]} origin="50% 70%" /> },
  // The left of the ring, where the Kula moment lands, with every label whole.
  { id: "s06-kula", pad: 0.1, render: (len) => <Footage src="family-tv.mp4" from={M.tv.elves + 3} len={len} zoom={[1.0, 1.06]} position="1% 50%" origin="30% 50%" /> },
  // The phone's own unwrap: the box, the journey, the tags.
  { id: "s08-finale", pad: 0.1, render: (len) => <Footage src="gift.mp4" from={M.gift.pull - 0.3} rate={1.35} len={len} zoom={[1.0, 1.05]} position="50% 12%" origin="50% 30%" /> },
  {
    id: "s11-outro",
    pad: 0.6,
    render: (len) => (
      <>
        <Footage src="gift.mp4" from={M.gift.pull + 17} rate={1.2} len={len} zoom={[1.0, 1.06]} position="50% 100%" />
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
