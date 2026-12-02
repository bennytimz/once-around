// Pre-renders the paper grain and fibre textures to small PNG tiles.
// (SVG feTurbulence backgrounds are costly to rasterise on phones.)
import { readFile, writeFile } from "node:fs/promises";
import { initWasm, Resvg } from "@resvg/resvg-wasm";
await initWasm(await readFile("node_modules/@resvg/resvg-wasm/index_bg.wasm"));
const tiles = {
  "public/tex/grain.png" /* then: ffmpeg -i grain.png -quality 72 grain.webp */: `<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180'><filter id='n' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0.35  0 0 0 0 0.27  0 0 0 0 0.2  0 0 0 .55 0'/></filter><rect width='100%' height='100%' filter='url(#n)'/></svg>`,
  "public/tex/fibres.png": `<svg xmlns='http://www.w3.org/2000/svg' width='240' height='240'><filter id='f' x='0' y='0' width='100%' height='100%'><feTurbulence type='turbulence' baseFrequency='.012 .2' numOctaves='2' seed='4' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0.4  0 0 0 0 0.32  0 0 0 0 0.24  0 0 0 .18 0'/></filter><rect width='100%' height='100%' filter='url(#f)'/></svg>`,
};
for (const [file, svg] of Object.entries(tiles)) {
  await writeFile(file, new Resvg(svg).render().asPng());
  console.log("wrote", file);
}
