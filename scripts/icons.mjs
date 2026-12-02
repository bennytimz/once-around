// Renders public/favicon.svg to PNG icons with resvg-wasm.
import { readFile, writeFile } from "node:fs/promises";
import { initWasm, Resvg } from "@resvg/resvg-wasm";
await initWasm(await readFile("node_modules/@resvg/resvg-wasm/index_bg.wasm"));
const svg = await readFile("public/favicon.svg", "utf8");
for (const [file, size] of [["public/favicon.png", 64], ["public/apple-touch-icon.png", 180], ["public/icon-512.png", 512]]) {
  await writeFile(file, new Resvg(svg, { fitTo: { mode: "width", value: size } }).render().asPng());
  console.log("wrote", file);
}
