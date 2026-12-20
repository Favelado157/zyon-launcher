/* =====================================================================
 * Zyon Games Studios — Lightweight Neon-Blue Christmas Snowfall Canvas
 * ===================================================================== */
(function (global) {
  'use strict';

  const INTENSITY_MAP = {
    light: 42,
    medium: 78,
    heavy: 120
  };

  let canvas = null;
  let ctx = null;
  let flakes = [];
  let rafId = null;
  let width = 0;
  let height = 0;
  let enabled = true;
  let dpr = 1;
  let resizeBound = false;

  const prefersReduced = () =>
    global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function createFlake(initial) {
    const isCrystal = Math.random() > 0.72;
    return {
      x: Math.random() * width,
      y: initial ? Math.random() * height : -12 - Math.random() * 40,
      r: isCrystal ? 1.8 + Math.random() * 2.4 : 0.9 + Math.random() * 1.9,
      vy: 0.45 + Math.random() * 1.05,
      vx: -0.28 + Math.random() * 0.56,
      driftPhase: Math.random() * Math.PI * 2,
      driftSpeed: 0.008 + Math.random() * 0.015,
      alpha: 0.25 + Math.random() * 0.55,
      cyan: isCrystal
    };
  }

  function resize() {
    if (!canvas) return;
    dpr = Math.min(global.devicePixelRatio || 1, 2);
    width = global.innerWidth;
    height = global.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function populate(intensity) {
    const count = INTENSITY_MAP[intensity] || INTENSITY_MAP.medium;
    const adjusted = width < 700 ? Math.round(count * 0.55) : count;
    flakes = [];
    for (let i = 0; i < adjusted; i++) {
      flakes.push(createFlake(true));
    }
  }

  function draw() {
    if (!enabled || !ctx) {
      rafId = null;
      return;
    }
    ctx.clearRect(0, 0, width, height);

    for (let i = 0; i < flakes.length; i++) {
      const f = flakes[i];
      f.driftPhase += f.driftSpeed;
      f.x += f.vx + Math.sin(f.driftPhase) * 0.35;
      f.y += f.vy;

      if (f.y > height + 16) {
        flakes[i] = createFlake(false);
        continue;
      }
      if (f.x < -16) f.x = width + 14;
      if (f.x > width + 16) f.x = -14;

      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      if (f.cyan) {
        ctx.fillStyle = `rgba(116, 232, 255, ${f.alpha.toFixed(2)})`;
        ctx.shadowColor = 'rgba(24, 180, 255, 0.7)';
        ctx.shadowBlur = 7;
      } else {
        ctx.fillStyle = `rgba(232, 246, 255, ${f.alpha.toFixed(2)})`;
        ctx.shadowBlur = 0;
      }
      ctx.fill();
    }
    ctx.shadowBlur = 0;

    rafId = global.requestAnimationFrame(draw);
  }

  function init(canvasId, options) {
    canvas = document.getElementById(canvasId);
    if (!canvas) return;
    ctx = canvas.getContext('2d');
    if (!ctx) return;

    resize();
    if (!resizeBound) {
      resizeBound = true;
      global.addEventListener('resize', () => {
        resize();
        populate(options?.intensity || 'medium');
      });
    }

    const shouldRun = Boolean(options?.enabled !== false) && !prefersReduced();
    enabled = shouldRun;
    canvas.style.display = shouldRun ? 'block' : 'none';
    populate(options?.intensity || 'medium');

    if (shouldRun && !rafId) {
      rafId = global.requestAnimationFrame(draw);
    }
  }

  function setState(isEnabled, intensity) {
    if (!canvas) return;
    const allow = Boolean(isEnabled) && !prefersReduced();
    enabled = allow;
    canvas.style.display = allow ? 'block' : 'none';
    if (intensity) populate(intensity);
    if (allow && !rafId) {
      rafId = global.requestAnimationFrame(draw);
    } else if (!allow && rafId) {
      global.cancelAnimationFrame(rafId);
      rafId = null;
      if (ctx) ctx.clearRect(0, 0, width, height);
    }
  }

  global.ZyonSnow = { init, setState };
})(window);
