"use client";

/**
 * LandingEmbers — ambient forge-ember canvas behind the hero, plus
 * cursor-triggered sparks. Ported from the approved mockup 1:1: hard-cap
 * 44 particles, ambient floor refills to 22, cursor emitter throttled to
 * ~45ms, one shared rAF loop. Reads `--bcc-secondary` at paint time so it
 * tracks theme/accent changes without a re-render. Fully inert under
 * `prefers-reduced-motion` — no canvas draw loop, no listeners.
 *
 * Renders as an absolutely-positioned canvas (`inset-0`) — the parent
 * hero section must be `position: relative`. Cursor sparks listen on the
 * canvas's own parent element (matches the mockup's `.heroA` listener),
 * not the canvas itself, since the canvas is `pointer-events: none` so
 * it never blocks clicks on the CTAs layered above it.
 */

import { useEffect, useRef } from "react";

import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";

const CAP = 44;
const AMBIENT_FLOOR = 22;
const SPARK_THROTTLE_MS = 45;

interface Particle {
  x: number;
  y: number;
  r: number;
  s: number;
  a: number;
  dx: number;
}

export function LandingEmbers() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    if (reduced || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    const canvas = canvasRef.current;
    const parent = canvas?.parentElement;
    if (canvas === null || canvas === undefined || parent === null || parent === undefined) {
      return undefined;
    }
    const ctx = canvas.getContext("2d");
    if (ctx === null) return undefined;

    let particles: Particle[] = [];
    let raf = 0;
    let lastSpark = 0;
    let inView = typeof IntersectionObserver === "undefined";
    let disposed = false;
    let color = "";

    const readColor = () => {
      // Canvas needs a resolved token. Read it only when the theme changes.
      // color-token-guard:allow — defensive fallback for an empty token read
      color = getComputedStyle(document.documentElement).getPropertyValue("--bcc-secondary").trim() || "#f98a1c";
    };
    readColor();
    const themeObserver = new MutationObserver(readColor);
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme", "data-accent", "class", "style"],
    });

    const newParticle = (init: boolean): Particle => ({
      x: Math.random() * canvas.width,
      y: init ? Math.random() * canvas.height : canvas.height + 10,
      r: Math.random() * 2 + 1,
      s: Math.random() * 0.5 + 0.2,
      a: Math.random() * 0.5 + 0.25,
      dx: (Math.random() - 0.5) * 0.3,
    });

    const resize = () => {
      canvas.width = canvas.offsetWidth;
      canvas.height = canvas.offsetHeight;
    };
    resize();
    particles = Array.from({ length: 24 }, () => newParticle(true));

    const onResize = () => resize();
    window.addEventListener("resize", onResize);

    const onPointerMove = (e: PointerEvent) => {
      if (!inView || document.hidden) return;
      if (particles.length >= CAP) return;
      const now = performance.now();
      if (now - lastSpark < SPARK_THROTTLE_MS) return;
      lastSpark = now;
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      for (let i = 0; i < 2 && particles.length < CAP; i++) {
        particles.push({
          x,
          y,
          r: Math.random() * 2 + 1.2,
          s: Math.random() * 0.8 + 0.5,
          a: Math.random() * 0.5 + 0.45,
          dx: (Math.random() - 0.5) * 0.9,
        });
      }
    };
    parent.addEventListener("pointermove", onPointerMove, { passive: true });

    const loop = () => {
      raf = 0;
      if (disposed || !inView || document.hidden) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = color;
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        if (p === undefined) continue;
        p.y -= p.s;
        p.x += p.dx;
        p.a -= 0.002;
        if (p.y < -10 || p.a <= 0) {
          particles.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = p.a;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      while (particles.length < AMBIENT_FLOOR) particles.push(newParticle(false));
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(loop);
    };
    const updatePlayback = () => {
      if (disposed || !inView || document.hidden) {
        cancelAnimationFrame(raf);
        raf = 0;
      } else if (raf === 0) {
        raf = requestAnimationFrame(loop);
      }
    };
    const viewportObserver = typeof IntersectionObserver === "undefined"
      ? null
      : new IntersectionObserver(([entry]) => {
          inView = entry?.isIntersecting ?? false;
          updatePlayback();
        });
    viewportObserver?.observe(parent);
    document.addEventListener("visibilitychange", updatePlayback);
    updatePlayback();

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      viewportObserver?.disconnect();
      themeObserver.disconnect();
      document.removeEventListener("visibilitychange", updatePlayback);
      window.removeEventListener("resize", onResize);
      parent.removeEventListener("pointermove", onPointerMove);
    };
  }, [reduced]);

  if (reduced) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className="absolute inset-0 z-0 pointer-events-none"
      // Belt-and-suspenders inline fallback — `<canvas>` is a replaced
      // element, and in at least one host layout `inset-0` alone
      // wasn't enough to override its intrinsic 300x150 default (all
      // four insets were present in computed style, but width/height
      // still resolved to the intrinsic size, not a stretched box —
      // clustering every particle in the top-left corner). Explicit
      // 100%/100% forces it regardless; a no-op anywhere `inset-0`
      // was already resolving correctly on its own.
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
    />
  );
}
