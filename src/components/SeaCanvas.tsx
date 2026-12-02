import { useEffect, useRef } from "react";
import { reducedMotion } from "../lib/sound.ts";

/**
 * The Sea: a full-screen Canvas 2D scene. Layered sine-wave paper strips bob
 * gently, the moon lays a shimmering path on the water, and snow drifts with
 * parallax. Always moving, always calm. ~1 ms per frame on a mid-range phone.
 */

export type SeaMood = "night" | "dusk";

interface Props {
  /** Horizon height as a fraction of the viewport (0 = top). */
  horizon?: number;
  mood?: SeaMood;
  snow?: boolean;
  /** 0..1 how lit the island windows/night is; used by the story to "turn" dusk into night. */
  className?: string;
}

const PALETTES: Record<SeaMood, { sky: string[]; strips: string[]; edge: string; moon: string; glow: string }> = {
  night: {
    sky: ["#060f1a", "#0b1a2b", "#123150"],
    strips: ["#0f2b45", "#12324f", "#163a5a", "#1a4266", "#1f4b73", "#235480"],
    edge: "rgba(220,232,240,0.22)",
    moon: "#f5ede0",
    glow: "rgba(245,237,224,0.16)",
  },
  dusk: {
    sky: ["#1a2b3a", "#5b4a4a", "#e39a5b"],
    strips: ["#2c4655", "#2a4a5c", "#285064", "#24566b", "#205c71", "#1d6178"],
    edge: "rgba(255,220,180,0.3)",
    moon: "#fbd9a5",
    glow: "rgba(251,200,140,0.25)",
  },
};

function hexToRgb(h: string): [number, number, number] {
  const m = h.match(/^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : [0, 0, 0];
}

function mix(a: string, b: string, t: number): string {
  const A = hexToRgb(a);
  const B = hexToRgb(b);
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(",")})`;
}

export function SeaCanvas({ horizon = 0.5, mood = "night", snow = true, className }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const target = useRef({ horizon, dusk: mood === "dusk" ? 1 : 0, snow: snow ? 1 : 0 });
  target.current = { horizon, dusk: mood === "dusk" ? 1 : 0, snow: snow ? 1 : 0 };

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d", { alpha: false })!;
    const calm = reducedMotion();
    let w = 0;
    let h = 0;
    let dpr = 1;
    let raf = 0;
    let running = true;
    const cur = { ...target.current };
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };

    const resize = () => {
      w = canvas.clientWidth;
      // The sea is soft, painterly art: 1x on phones is plenty and halves the pixels.
      dpr = Math.min(window.devicePixelRatio || 1, w > 900 ? 1.25 : 1);
      h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    // Snow in three depths.
    const count = calm ? 40 : w < 600 ? 70 : 120;
    const flakes = Array.from({ length: count }, () => ({
      x: Math.random(),
      y: Math.random(),
      z: Math.random(), // 0 far .. 1 near
      phase: Math.random() * Math.PI * 2,
    }));
    const stars = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), r: Math.random() * 1.2 + 0.3, p: Math.random() * 6 }));

    const onMove = (e: PointerEvent) => {
      pointer.tx = (e.clientX / window.innerWidth - 0.5) * 2;
      pointer.ty = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener("pointermove", onMove, { passive: true });

    const draw = (tMs: number) => {
      const t = calm ? 0 : tMs / 1000;
      const k = 0.04;
      cur.horizon += (target.current.horizon - cur.horizon) * k;
      cur.dusk += (target.current.dusk - cur.dusk) * 0.02;
      cur.snow += (target.current.snow - cur.snow) * 0.02;
      pointer.x += (pointer.tx - pointer.x) * 0.05;
      pointer.y += (pointer.ty - pointer.y) * 0.05;
      const night = PALETTES.night;
      const dusk = PALETTES.dusk;
      const d = cur.dusk;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const hy = h * cur.horizon;

      // Sky.
      const sky = ctx.createLinearGradient(0, 0, 0, Math.max(hy, 1));
      sky.addColorStop(0, mix(night.sky[0], dusk.sky[0], d));
      sky.addColorStop(0.6, mix(night.sky[1], dusk.sky[1], d));
      sky.addColorStop(1, mix(night.sky[2], dusk.sky[2], d));
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // Stars fade in as dusk turns to night.
      if (d < 0.95) {
        for (const s of stars) {
          if (s.y * h > hy - 10) continue;
          const tw = 0.45 + 0.45 * Math.sin(t * 1.3 + s.p);
          ctx.globalAlpha = (1 - d) * tw * 0.8;
          ctx.fillStyle = "#dce8f0";
          ctx.fillRect(s.x * w, s.y * h, s.r, s.r);
        }
        ctx.globalAlpha = 1;
      }

      // Moon (or low dusk sun) and its halo.
      // Narrow screens: a small moon tucked in the top-right corner, clear of the text
      // column. Wide screens: out in the open sky to the right of the copy.
      const narrow = w < 900;
      const mx = (narrow ? w - 46 : w * 0.8) - pointer.x * 6;
      const my = (narrow ? 96 : Math.max(60, hy * 0.3) + d * hy * 0.35) - pointer.y * 4;
      const mr = narrow ? 15 : Math.max(22, Math.min(w, h) * 0.045);
      const halo = ctx.createRadialGradient(mx, my, mr * 0.5, mx, my, mr * 5);
      halo.addColorStop(0, d > 0.5 ? dusk.glow : night.glow);
      halo.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = halo;
      ctx.fillRect(mx - mr * 5, my - mr * 5, mr * 10, mr * 10);
      ctx.fillStyle = mix(night.moon, dusk.moon, d);
      ctx.beginPath();
      ctx.arc(mx, my, mr, 0, Math.PI * 2);
      ctx.fill();
      if (d < 0.5) {
        ctx.fillStyle = "rgba(10,25,40,0.16)";
        ctx.beginPath();
        ctx.arc(mx + mr * 0.35, my - mr * 0.2, mr * 0.85, 0, Math.PI * 2);
        ctx.fill();
      }

      // Water: stacked paper strips, far to near.
      const strips = night.strips.length;
      const seaH = h - hy;
      for (let i = 0; i < strips; i++) {
        const depth = i / (strips - 1);
        const base = hy + seaH * Math.pow(i / strips, 1.15) - 4;
        const amp = 3 + depth * 9;
        const len = 140 + depth * 160;
        const speed = 0.25 + depth * 0.35;
        const px = pointer.x * depth * 10;
        const color = mix(night.strips[i], dusk.strips[i], d);
        // Cast shadow beneath each strip so the layers read as cut and stacked.
        ctx.beginPath();
        ctx.moveTo(0, h);
        for (let x = 0; x <= w + 20; x += 18) {
          const y = base + 6 + Math.sin(x / len + t * speed + i * 1.7) * amp + Math.sin(x / (len * 0.43) - t * speed * 0.7) * amp * 0.35;
          ctx.lineTo(x + px, y);
        }
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fillStyle = "rgba(2,8,16,0.35)";
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(0, h);
        let first = true;
        for (let x = 0; x <= w + 20; x += 18) {
          const y = base + Math.sin(x / len + t * speed + i * 1.7) * amp + Math.sin(x / (len * 0.43) - t * speed * 0.7) * amp * 0.35;
          if (first) {
            ctx.lineTo(0, y);
            first = false;
          }
          ctx.lineTo(x + px, y);
        }
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();
        // Paper edge highlight.
        ctx.strokeStyle = d > 0.5 ? dusk.edge : night.edge;
        ctx.globalAlpha = 0.35 + depth * 0.4;
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      // Moonpath: broken shimmering strokes beneath the moon.
      for (let j = 0; j < 22; j++) {
        const yy = hy + 8 + (j / 22) * seaH * 0.9;
        const spread = 6 + (j / 22) * mr * 3.4;
        const wob = Math.sin(t * 1.7 + j * 1.3) * spread * 0.35;
        const len = spread * (0.6 + 0.4 * Math.sin(t * 2.1 + j));
        ctx.globalAlpha = 0.28 * (1 - j / 26);
        ctx.fillStyle = mix(night.moon, dusk.moon, d);
        ctx.fillRect(mx - len / 2 + wob, yy, len, 2);
      }
      ctx.globalAlpha = 1;

      // Snow.
      if (cur.snow > 0.02) {
        ctx.fillStyle = "#e9f1f6";
        for (const f of flakes) {
          const size = 0.8 + f.z * 2.6;
          const fall = (0.012 + f.z * 0.03) * (calm ? 0.2 : 1);
          f.y += fall / 60;
          if (f.y > 1.02) {
            f.y = -0.02;
            f.x = Math.random();
          }
          const sway = Math.sin(t * (0.6 + f.z) + f.phase) * (8 + f.z * 14);
          const x = f.x * w + sway - pointer.x * f.z * 22;
          const y = f.y * h - pointer.y * f.z * 10;
          ctx.globalAlpha = cur.snow * (0.35 + f.z * 0.55);
          ctx.beginPath();
          ctx.arc(x, y, size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
    };

    // Phones get 24 fps and modest laptops 30; the sea is slow-moving anyway.
    const frameMs = w < 900 ? 1000 / 24 : (navigator.hardwareConcurrency || 8) <= 4 ? 1000 / 30 : 0;
    let last = 0;
    const loop = (tMs: number) => {
      if (!running) return;
      if (tMs - last >= frameMs - 2) {
        last = tMs;
        draw(tMs);
      }
      raf = requestAnimationFrame(loop);
    };
    // The poster sea in index.html is already on screen. Once the page has
    // painted and gone idle, draw the first live frame and fade the canvas in.
    let started = false;
    const begin = () => {
      if (started || !running) return;
      started = true;
      draw(performance.now());
      canvas.style.opacity = "1";
      raf = requestAnimationFrame(loop);
    };
    const idle = "requestIdleCallback" in window;
    const idleId = idle ? window.requestIdleCallback(begin, { timeout: 2000 }) : window.setTimeout(begin, 300);

    const vis = () => {
      if (document.hidden) {
        running = false;
        cancelAnimationFrame(raf);
      } else if (!running) {
        running = true;
        if (started) raf = requestAnimationFrame(loop);
      }
    };
    document.addEventListener("visibilitychange", vis);

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      if (idle) window.cancelIdleCallback(idleId);
      else clearTimeout(idleId);
      ro.disconnect();
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("visibilitychange", vis);
    };
  }, []);

  return (
    <canvas
      ref={ref}
      className={className}
      aria-hidden="true"
      style={{ position: "fixed", inset: 0, width: "100%", height: "100%", zIndex: 0, display: "block", opacity: 0, transition: "opacity .9s ease" }}
    />
  );
}
