"use client";

import { useEffect, useRef, useState } from "react";
import { BarChart3, Building2, CheckCircle2, Receipt, Sparkles, TrendingUp } from "lucide-react";

interface GalaxyStar {
  radius: number;
  angle: number;
  yOffset: number;
  size: number;
  speed: number;
  color: string;
  alpha: number;
  twinklePhase: number;
}

interface BgStar {
  x: number;
  y: number;
  size: number;
  alpha: number;
  phase: number;
}

interface OrbitNode {
  radius: number;
  angle: number;
  yOffset: number;
  speed: number;
  color: string;
  size: number;
}

interface Comet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  length: number;
}

const ARM_COLORS = [
  "#fff7ed", // warm core white-gold
  "#fde68a", // gold
  "#38bdf8", // sky cyan
  "#0ea5e9", // electric blue
  "#818cf8", // indigo
  "#c084fc", // violet
  "#f472b6", // nebula pink
];

function createStars(count: number): GalaxyStar[] {
  const stars: GalaxyStar[] = [];
  const arms = 3;
  for (let i = 0; i < count; i++) {
    const t = Math.pow(Math.random(), 1.65);
    const radius = 0.04 + t * 1.18;
    const armIndex = i % arms;
    const armBaseAngle = (armIndex / arms) * Math.PI * 2;
    const swirl = radius * 3.8;
    const spread = (Math.random() - 0.5) * (0.48 + radius * 0.55);
    const angle = armBaseAngle + swirl + spread;
    const yOffset = (Math.random() - 0.5) * (0.18 * (1.2 - t * 0.85));

    let color: string;
    if (radius < 0.16) {
      color = Math.random() > 0.35 ? ARM_COLORS[0] : ARM_COLORS[1];
    } else if (radius < 0.48) {
      color = Math.random() > 0.4 ? ARM_COLORS[2] : ARM_COLORS[3];
    } else if (radius < 0.82) {
      color = Math.random() > 0.45 ? ARM_COLORS[4] : ARM_COLORS[5];
    } else {
      color = Math.random() > 0.5 ? ARM_COLORS[5] : ARM_COLORS[6];
    }

    stars.push({
      radius,
      angle,
      yOffset,
      size: radius < 0.2 ? 1.2 + Math.random() * 1.8 : 0.7 + Math.random() * 1.6,
      speed: 0.0012 + (1 - t) * 0.0022,
      color,
      alpha: 0.45 + Math.random() * 0.55,
      twinklePhase: Math.random() * Math.PI * 2,
    });
  }
  return stars;
}

function createBgStars(count: number): BgStar[] {
  return Array.from({ length: count }, () => ({
    x: Math.random(),
    y: Math.random(),
    size: 0.5 + Math.random() * 1.35,
    alpha: 0.2 + Math.random() * 0.65,
    phase: Math.random() * Math.PI * 2,
  }));
}

function createOrbitNodes(): OrbitNode[] {
  return [
    { radius: 0.42, angle: 0.3, yOffset: -0.05, speed: 0.0042, color: "#38bdf8", size: 4 },
    { radius: 0.65, angle: 2.1, yOffset: 0.08, speed: 0.0031, color: "#c084fc", size: 4.5 },
    { radius: 0.88, angle: 3.9, yOffset: -0.07, speed: 0.0024, color: "#34d399", size: 4 },
    { radius: 0.56, angle: 4.9, yOffset: 0.12, speed: 0.0036, color: "#fbbf24", size: 3.5 },
    { radius: 0.98, angle: 1.0, yOffset: 0.04, speed: 0.002, color: "#f472b6", size: 3.5 },
  ];
}

export function GalaxyReportCanvas() {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pointerRef = useRef({ x: 0, y: 0, tx: 0, ty: 0 });
  const [parallax, setParallax] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const stars = createStars(1450);
    const bgStars = createBgStars(140);
    const nodes = createOrbitNodes();
    const comets: Comet[] = [];

    let width = 0;
    let height = 0;
    let rafId = 0;
    let time = 0;
    let lastCometTime = 0;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    const project = (
      x3: number,
      y3: number,
      z3: number,
      scale: number,
      cx: number,
      cy: number,
      tiltX: number,
      yaw: number
    ) => {
      // Yaw around Y
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);
      const rx = x3 * cosY - z3 * sinY;
      const rz1 = x3 * sinY + z3 * cosY;

      // Tilt around X
      const cosX = Math.cos(tiltX);
      const sinX = Math.sin(tiltX);
      const ry = y3 * cosX - rz1 * sinX;
      const rz = y3 * sinX + rz1 * cosX;

      const cameraZ = 2.65;
      const depth = cameraZ + rz;
      if (depth < 0.2) return null;
      const persp = scale / depth;
      return {
        x: cx + rx * persp,
        y: cy + ry * persp,
        persp,
        depth,
      };
    };

    const drawFrame = () => {
      time += reducedMotion ? 0 : 0.016;
      const p = pointerRef.current;
      p.x += (p.tx - p.x) * 0.06;
      p.y += (p.ty - p.y) * 0.06;

      // Deep space background gradient
      const bgGrad = ctx.createRadialGradient(
        width * 0.52,
        height * 0.48,
        20,
        width * 0.52,
        height * 0.48,
        Math.max(width, height) * 0.85
      );
      bgGrad.addColorStop(0, "#17143b");
      bgGrad.addColorStop(0.4, "#0b1026");
      bgGrad.addColorStop(0.78, "#050714");
      bgGrad.addColorStop(1, "#02030a");
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // Ambient nebula clouds
      const nebula1 = ctx.createRadialGradient(
        width * (0.48 + p.x * 0.04),
        height * (0.48 + p.y * 0.04),
        10,
        width * 0.48,
        height * 0.48,
        Math.min(width, height) * 0.48
      );
      nebula1.addColorStop(0, "rgba(56, 189, 248, 0.22)");
      nebula1.addColorStop(0.45, "rgba(139, 92, 246, 0.14)");
      nebula1.addColorStop(1, "rgba(15, 23, 42, 0)");
      ctx.fillStyle = nebula1;
      ctx.fillRect(0, 0, width, height);

      const nebula2 = ctx.createRadialGradient(
        width * (0.68 - p.x * 0.03),
        height * (0.34 - p.y * 0.03),
        8,
        width * 0.68,
        height * 0.34,
        Math.min(width, height) * 0.38
      );
      nebula2.addColorStop(0, "rgba(244, 114, 182, 0.14)");
      nebula2.addColorStop(0.55, "rgba(99, 102, 241, 0.08)");
      nebula2.addColorStop(1, "rgba(15, 23, 42, 0)");
      ctx.fillStyle = nebula2;
      ctx.fillRect(0, 0, width, height);

      // Distant background twinkling stars
      for (const s of bgStars) {
        const twinkle = 0.65 + 0.35 * Math.sin(time * 2.1 + s.phase);
        ctx.fillStyle = `rgba(226, 232, 240, ${(s.alpha * twinkle).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(s.x * width, s.y * height, s.size, 0, Math.PI * 2);
        ctx.fill();
      }

      const cx = width * 0.52 + p.x * 28;
      const cy = height * 0.52 + p.y * 18;
      const scale = Math.min(width, height) * 0.92;
      const tiltX = 0.72 + p.y * 0.2;
      const yaw = time * 0.1 + p.x * 0.35;

      // Subtle glowing galactic core halo
      const coreGlow = ctx.createRadialGradient(
        cx,
        cy,
        2,
        cx,
        cy,
        Math.min(width, height) * 0.22
      );
      coreGlow.addColorStop(0, "rgba(255, 250, 235, 0.85)");
      coreGlow.addColorStop(0.22, "rgba(253, 224, 71, 0.35)");
      coreGlow.addColorStop(0.5, "rgba(56, 189, 248, 0.18)");
      coreGlow.addColorStop(1, "rgba(56, 189, 248, 0)");
      ctx.fillStyle = coreGlow;
      ctx.beginPath();
      ctx.arc(cx, cy, Math.min(width, height) * 0.22, 0, Math.PI * 2);
      ctx.fill();

      // Concentric faint 3D orbital rings
      ctx.lineWidth = 1;
      for (const ringR of [0.46, 0.74, 1.02]) {
        ctx.strokeStyle =
          ringR === 0.74
            ? "rgba(56, 189, 248, 0.18)"
            : "rgba(167, 139, 250, 0.12)";
        ctx.beginPath();
        let started = false;
        for (let seg = 0; seg <= 64; seg++) {
          const a = (seg / 64) * Math.PI * 2;
          const pt = project(
            Math.cos(a) * ringR,
            0,
            Math.sin(a) * ringR,
            scale,
            cx,
            cy,
            tiltX,
            yaw
          );
          if (!pt) continue;
          if (!started) {
            ctx.moveTo(pt.x, pt.y);
            started = true;
          } else {
            ctx.lineTo(pt.x, pt.y);
          }
        }
        ctx.stroke();
      }

      // Draw spiral galaxy stars
      ctx.globalCompositeOperation = "lighter";
      for (const star of stars) {
        if (!reducedMotion) star.angle += star.speed;
        const x3 = Math.cos(star.angle) * star.radius;
        const z3 = Math.sin(star.angle) * star.radius;
        const pt = project(x3, star.yOffset, z3, scale, cx, cy, tiltX, yaw);
        if (!pt) continue;
        if (pt.x < -10 || pt.x > width + 10 || pt.y < -10 || pt.y > height + 10) continue;
        const twinkle = 0.72 + 0.28 * Math.sin(time * 2.5 + star.twinklePhase);
        const r = Math.max(0.55, star.size * (pt.persp / (scale * 0.42)));
        ctx.globalAlpha = Math.min(1, star.alpha * twinkle);
        ctx.fillStyle = star.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, Math.min(r, 3.6), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";

      // Orbiting constellation report nodes & luminous connectors
      const projectedNodes: { x: number; y: number; color: string; size: number }[] = [];
      for (const n of nodes) {
        if (!reducedMotion) n.angle += n.speed;
        const pt = project(
          Math.cos(n.angle) * n.radius,
          n.yOffset,
          Math.sin(n.angle) * n.radius,
          scale,
          cx,
          cy,
          tiltX,
          yaw
        );
        if (pt) {
          projectedNodes.push({ x: pt.x, y: pt.y, color: n.color, size: n.size });
        }
      }

      ctx.strokeStyle = "rgba(56, 189, 248, 0.24)";
      ctx.lineWidth = 1;
      for (let i = 0; i < projectedNodes.length; i++) {
        const a = projectedNodes[i];
        const b = projectedNodes[(i + 1) % projectedNodes.length];
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();

        // Subtle spoke to core
        ctx.strokeStyle = "rgba(192, 132, 252, 0.14)";
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(a.x, a.y);
        ctx.stroke();
        ctx.strokeStyle = "rgba(56, 189, 248, 0.24)";
      }

      for (const pn of projectedNodes) {
        const g = ctx.createRadialGradient(pn.x, pn.y, 0, pn.x, pn.y, pn.size * 4);
        g.addColorStop(0, pn.color);
        g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(pn.x, pn.y, pn.size * 4, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(pn.x, pn.y, pn.size * 0.65, 0, Math.PI * 2);
        ctx.fill();
      }

      // Periodic shooting comets
      if (!reducedMotion && time - lastCometTime > 4.2 && comets.length < 2) {
        lastCometTime = time;
        comets.push({
          x: Math.random() * width * 0.65,
          y: Math.random() * height * 0.35,
          vx: 3.4 + Math.random() * 2.2,
          vy: 1.5 + Math.random() * 1.1,
          life: 0,
          maxLife: 55 + Math.random() * 25,
          length: 90 + Math.random() * 55,
        });
      }

      for (let i = comets.length - 1; i >= 0; i--) {
        const c = comets[i];
        c.x += c.vx;
        c.y += c.vy;
        c.life += 1;
        const progress = c.life / c.maxLife;
        const alpha = progress < 0.2 ? progress / 0.2 : 1 - (progress - 0.2) / 0.8;
        const mag = Math.hypot(c.vx, c.vy);
        const tx = c.x - (c.vx / mag) * c.length;
        const ty = c.y - (c.vy / mag) * c.length;
        const grad = ctx.createLinearGradient(c.x, c.y, tx, ty);
        grad.addColorStop(0, `rgba(255, 255, 255, ${(alpha * 0.9).toFixed(3)})`);
        grad.addColorStop(0.3, `rgba(56, 189, 248, ${(alpha * 0.65).toFixed(3)})`);
        grad.addColorStop(1, "rgba(56, 189, 248, 0)");
        ctx.strokeStyle = grad;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(c.x, c.y);
        ctx.lineTo(tx, ty);
        ctx.stroke();

        if (c.life >= c.maxLife) comets.splice(i, 1);
      }

      if (!reducedMotion) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    drawFrame();

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    pointerRef.current.tx = Math.max(-1, Math.min(1, nx));
    pointerRef.current.ty = Math.max(-1, Math.min(1, ny));
    setParallax({ x: pointerRef.current.tx, y: pointerRef.current.ty });
  };

  const handleMouseLeave = () => {
    pointerRef.current.tx = 0;
    pointerRef.current.ty = 0;
    setParallax({ x: 0, y: 0 });
  };

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className="relative w-full h-full min-h-[340px] lg:min-h-dvh overflow-hidden bg-[#040612] select-none flex flex-col justify-between p-6 sm:p-10"
    >
      {/* Live 3D Spiral Galaxy Canvas */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="absolute inset-0 w-full h-full block"
      />

      {/* Top Cosmic Status Badge */}
      <div className="relative z-10 flex items-center justify-between gap-3">
        <div className="inline-flex items-center gap-2 rounded-full border border-sky-400/30 bg-slate-950/50 backdrop-blur-md px-3.5 py-1.5 text-[11px] font-semibold text-sky-200 shadow-lg">
          <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
          <span>REAL-TIME PMS ANALYTICS</span>
        </div>

        <div className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-violet-400/25 bg-slate-950/45 backdrop-blur-md px-3 py-1 text-[11px] text-violet-200">
          <Sparkles className="h-3 w-3 text-violet-300" />
          <span>Galaxy Report Engine</span>
        </div>
      </div>

      {/* Floating 3D Holographic Report Cards (Orbiting over the Galaxy) */}
      <div
        aria-hidden="true"
        className="relative z-10 flex-1 my-6 hidden sm:flex items-center justify-center"
        style={{ perspective: "1200px" }}
      >
        <div
          className="relative w-full max-w-[520px] h-[340px] transition-transform duration-300 ease-out"
          style={{
            transformStyle: "preserve-3d",
            transform: `rotateX(${-parallax.y * 8}deg) rotateY(${parallax.x * 10}deg)`,
          }}
        >
          {/* Floating Card 1: Real-Time POS Revenue Sparkline */}
          <div
            className="galaxy-float-a absolute top-2 left-0 w-[238px] rounded-2xl border border-sky-300/30 bg-slate-950/55 backdrop-blur-xl p-4 shadow-[0_20px_50px_rgba(14,165,233,0.22)]"
            style={{ transform: "translateZ(48px) rotateY(8deg)" }}
          >
            <div className="flex items-center justify-between text-[11px] text-sky-200/90 mb-2">
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <BarChart3 className="h-3.5 w-3.5 text-sky-400" />
                Live POS Sales
              </span>
              <span className="rounded-full bg-emerald-400/15 text-emerald-300 px-2 py-0.5 text-[10px] font-bold">
                +24.8%
              </span>
            </div>
            <div className="text-2xl font-bold font-mono tracking-tight text-white tabular-nums">
              $4,280.50
            </div>
            <div className="mt-3 flex items-end gap-1.5 h-12">
              {[38, 62, 48, 75, 58, 86, 72, 95, 82].map((h, i) => (
                <div
                  key={i}
                  className="galaxy-bar-pulse flex-1 rounded-t-sm bg-gradient-to-t from-sky-500/80 via-cyan-300/90 to-white"
                  style={{
                    height: `${h}%`,
                    animationDelay: `${i * 120}ms`,
                  }}
                />
              ))}
            </div>
          </div>

          {/* Floating Card 2: Virtual POS Folio Ticket Hologram */}
          <div
            className="galaxy-float-b absolute bottom-4 right-0 w-[215px] rounded-2xl border border-violet-300/35 bg-slate-950/60 backdrop-blur-xl p-3.5 shadow-[0_20px_55px_rgba(168,85,247,0.28)]"
            style={{ transform: "translateZ(72px) rotateY(-10deg)" }}
          >
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-dashed border-white/20">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold text-violet-200">
                <Receipt className="h-3.5 w-3.5 text-violet-300" />
                FOLIO #1042
              </span>
              <span className="inline-flex items-center gap-1 rounded bg-emerald-400/20 text-emerald-300 px-1.5 py-0.5 text-[9px] font-bold">
                <CheckCircle2 className="h-2.5 w-2.5" /> PAID
              </span>
            </div>
            <div className="space-y-1 text-[10.5px] font-mono text-slate-200/90">
              <div className="flex justify-between">
                <span>2× Artisan Coffee</span>
                <span>8.00</span>
              </div>
              <div className="flex justify-between">
                <span>1× Club Sandwich</span>
                <span>7.50</span>
              </div>
              <div className="flex justify-between">
                <span>1× Tropical Juice</span>
                <span>4.50</span>
              </div>
            </div>
            <div className="mt-2.5 pt-2 border-t border-white/20 flex justify-between text-xs font-mono font-bold text-white">
              <span>TOTAL</span>
              <span className="text-sky-300">$20.00</span>
            </div>
          </div>

          {/* Floating Card 3: Multi-Property Network Pill */}
          <div
            className="galaxy-float-c absolute top-14 right-4 rounded-xl border border-emerald-300/30 bg-slate-950/60 backdrop-blur-xl px-3.5 py-2.5 shadow-[0_14px_38px_rgba(16,185,129,0.2)] flex items-center gap-2.5"
            style={{ transform: "translateZ(60px)" }}
          >
            <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-emerald-400/30 to-sky-500/30 border border-emerald-300/30 flex items-center justify-center">
              <Building2 className="h-4 w-4 text-emerald-300" />
            </div>
            <div>
              <div className="text-[11px] font-bold text-white leading-tight">
                Multi-Property Hub
              </div>
              <div className="text-[10px] text-emerald-300/90 font-medium">
                Isolated Client Portals
              </div>
            </div>
          </div>

          {/* Floating Card 4: Daily Folios KPI */}
          <div
            className="galaxy-float-a absolute bottom-10 left-8 rounded-xl border border-amber-300/30 bg-slate-950/60 backdrop-blur-xl px-3.5 py-2.5 shadow-[0_14px_38px_rgba(251,191,36,0.18)] flex items-center gap-2.5"
            style={{ transform: "translateZ(38px)", animationDelay: "1.2s" }}
          >
            <div className="h-8 w-8 rounded-lg bg-amber-400/20 border border-amber-300/30 flex items-center justify-center">
              <TrendingUp className="h-4 w-4 text-amber-300" />
            </div>
            <div>
              <div className="text-[10px] text-amber-100/75 uppercase tracking-wider font-semibold">
                POS Folios Today
              </div>
              <div className="text-sm font-mono font-bold text-white tabular-nums">
                42 Bills · 100% Synced
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Executive Copy Overlay */}
      <div className="relative z-10 space-y-2 max-w-lg mt-auto pt-6 lg:pt-0">
        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white leading-tight">
          Command Every Property{" "}
          <span className="bg-gradient-to-r from-sky-300 via-cyan-200 to-violet-300 bg-clip-text text-transparent">
            in Real Time
          </span>
        </h2>
        <p className="text-xs sm:text-sm text-slate-300/90 leading-relaxed">
          Live InnGenius POS folio tracking, virtual thermal receipt tickets, Khmer-ready
          PDF &amp; Excel exports, and locked hotel-only portals for every client.
        </p>
      </div>
    </div>
  );
}
