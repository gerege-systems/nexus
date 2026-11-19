"use client";

/**
 * The cover's turning network sphere, after eid.gerege.net/slide/view: points on
 * a Fibonacci sphere, joined when near, mint/magenta/white, brighter in front.
 * Turns only while its slide is shown and motion is welcome.
 */
import { useEffect, useRef } from "react";

const COLORS = ["#ff5bd8", "#62f2de", "#ffffff"];

export default function Sphere({ active }: { active: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const on = useRef(active);
  on.current = active;

  useEffect(() => {
    const cv = ref.current;
    const ctx = cv?.getContext("2d");
    if (!cv || !ctx) return;
    const W = cv.width;
    const R = W * 0.44;
    const n = 240;
    // A fixed colour per point (index-based), so server and client agree.
    const pts = Array.from({ length: n }, (_, i) => {
      const y = 1 - (i / (n - 1)) * 2;
      const r = Math.sqrt(1 - y * y);
      const th = i * 2.399963;
      return { x: Math.cos(th) * r, y, z: Math.sin(th) * r, c: COLORS[(i * 7) % 11 < 3 ? 0 : (i * 7) % 11 < 7 ? 1 : 2] };
    });
    let ang = 0.6;
    let raf = 0;
    const draw = () => {
      ctx.clearRect(0, 0, W, W);
      const g = ctx.createRadialGradient(W / 2, W / 2, 0, W / 2, W / 2, R * 1.05);
      g.addColorStop(0, "rgba(106,59,255,.55)");
      g.addColorStop(1, "rgba(31,51,230,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(W / 2, W / 2, R * 1.05, 0, 7);
      ctx.fill();
      const ca = Math.cos(ang),
        sa = Math.sin(ang),
        ct = Math.cos(0.35),
        st = Math.sin(0.35);
      const P = pts.map((p) => {
        const x = p.x * ca - p.z * sa,
          z = p.x * sa + p.z * ca;
        const y2 = p.y * ct - z * st,
          z2 = p.y * st + z * ct;
        return { sx: W / 2 + x * R, sy: W / 2 + y2 * R, x, y: y2, z: z2, c: p.c };
      });
      ctx.lineWidth = 1.6;
      for (let i = 0; i < n; i++)
        for (let j = i + 1; j < n; j++) {
          const a = P[i],
            b = P[j];
          const d = (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2;
          if (d < 0.045) {
            ctx.strokeStyle = `rgba(150,200,255,${0.12 + (0.4 * ((a.z + b.z) / 2 + 1)) / 2})`;
            ctx.beginPath();
            ctx.moveTo(a.sx, a.sy);
            ctx.lineTo(b.sx, b.sy);
            ctx.stroke();
          }
        }
      for (const p of P) {
        ctx.globalAlpha = 0.35 + (0.65 * (p.z + 1)) / 2;
        ctx.fillStyle = p.c;
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, 3 + (5 * (p.z + 1)) / 2, 0, 7);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };
    draw();
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const loop = () => {
      if (on.current) {
        ang += 0.0035;
        draw();
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <>
      <canvas ref={ref} className="sl-sphere" width={1520} height={1520} aria-hidden />
      <div className="sl-sphere-label" aria-hidden>
        <b>Nexus</b>
        <span>GEREGE</span>
      </div>
    </>
  );
}
