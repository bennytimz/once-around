// Cross-platform dev runner: Netlify Server (via `netlify dev`) + Vite with HMR.
import { spawn } from "node:child_process";

const isWin = process.platform === "win32";
const run = (name, cmd, args) => {
  const p = spawn(cmd, args, { stdio: "inherit", shell: isWin });
  p.on("exit", (code) => {
    console.log(`[dev] ${name} exited with ${code}`);
    process.exit(code ?? 0);
  });
  return p;
};

const children = [run("netlify", "npx", ["netlify", "dev", "--offline"]), run("vite", "npx", ["vite"])];
const stop = () => children.forEach((c) => c.kill());
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
