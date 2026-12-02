import { Composition, continueRender, delayRender, staticFile } from "remotion";
import { FPS } from "./data";
import { Cut, DEMO, totalFrames, VERTICAL } from "./scenes";

// Make sure the brand fonts are ready before any frame is captured.
const handle = delayRender("fonts");
Promise.all(
  [
    ["Fraunces", "fonts/fr600.ttf", { weight: "600" }],
    ["Fraunces", "fonts/fr400i.ttf", { weight: "400", style: "italic" }],
    ["Instrument Sans", "fonts/is500.ttf", { weight: "500" }],
    ["Caveat", "fonts/cv600.ttf", { weight: "600" }],
  ].map(async ([family, file, desc]) => {
    const face = new FontFace(family as string, `url(${staticFile(file as string)})`, desc as FontFaceDescriptors);
    document.fonts.add(await face.load());
  }),
).then(() => continueRender(handle));

const Demo = () => <Cut scenes={DEMO} />;
export const V_VO_IN = 0.15;
const Vertical = () => <Cut scenes={VERTICAL} vertical voIn={V_VO_IN} />;

export const Root = () => (
  <>
    <Composition id="Demo" component={Demo} durationInFrames={totalFrames(DEMO)} fps={FPS} width={1920} height={1080} />
    <Composition id="Vertical" component={Vertical} durationInFrames={totalFrames(VERTICAL, V_VO_IN)} fps={FPS} width={1080} height={1920} />
  </>
);
