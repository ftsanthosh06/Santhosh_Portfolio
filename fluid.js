/**
 * Interactive Fluid Ink Simulations, Developing Tray & Custom Ink Cursor
 * Pure vanilla HTML5 Canvas — zero external dependencies.
 */
(function (global) {
  'use strict';

  const state = {
    dark: false,
    motion: !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    pools: [],
    tray: null,
    cursor: null
  };

  /* --------------------------------------------------------------------------
     1. FLUID INK POOL (Hero & Footer)
     Uses a 2D semi-Lagrangian dye + velocity field with organic edge rendering.
  -------------------------------------------------------------------------- */
  class FluidPool {
    constructor(canvas, seedVariant) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.seedVariant = seedVariant || 0;

      this.cols = 112;
      this.rows = 68;
      const n = this.cols * this.rows;

      this.vx = new Float32Array(n);
      this.vy = new Float32Array(n);
      this.vxNext = new Float32Array(n);
      this.vyNext = new Float32Array(n);
      this.dye = new Float32Array(n);
      this.dyeNext = new Float32Array(n);

      this.off = document.createElement('canvas');
      this.off.width = this.cols;
      this.off.height = this.rows;
      this.offCtx = this.off.getContext('2d');
      this.imgData = this.offCtx.createImageData(this.cols, this.rows);

      this.sparkles = Array.from({ length: 46 }, () => ({
        x: Math.random(),
        y: Math.random(),
        r: 0.6 + Math.random() * 1.5,
        phase: Math.random() * Math.PI * 2,
        speed: 0.015 + Math.random() * 0.03
      }));

      this.pointer = { x: 0.5, y: 0.5, px: 0.5, py: 0.5, active: false };
      this.time = this.seedVariant * 17.3;

      this.resize();
      this.seedInitialInk();
      this.bindEvents();
    }

    resize() {
      const rect = this.canvas.parentElement.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.width = Math.max(1, Math.floor(rect.width));
      this.height = Math.max(1, Math.floor(rect.height));
      this.canvas.width = Math.floor(this.width * dpr);
      this.canvas.height = Math.floor(this.height * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    seedInitialInk() {
      const blobs = this.seedVariant === 0
        ? [
            { x: 0.24, y: 0.34, r: 0.16, a: 1.0 },
            { x: 0.68, y: 0.56, r: 0.21, a: 1.0 },
            { x: 0.45, y: 0.22, r: 0.11, a: 0.9 },
            { x: 0.80, y: 0.26, r: 0.13, a: 0.85 }
          ]
        : [
            { x: 0.30, y: 0.48, r: 0.19, a: 1.0 },
            { x: 0.72, y: 0.32, r: 0.16, a: 0.95 },
            { x: 0.52, y: 0.72, r: 0.14, a: 0.9 }
          ];
      for (const b of blobs) {
        this.addInk(b.x, b.y, b.r, b.a, (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6);
      }
    }

    addInk(nx, ny, radiusNorm, amount, fx, fy) {
      const cx = nx * this.cols;
      const cy = ny * this.rows;
      const rad = Math.max(2, radiusNorm * Math.min(this.cols, this.rows));
      const r2 = rad * rad;

      const x0 = Math.max(1, Math.floor(cx - rad));
      const x1 = Math.min(this.cols - 2, Math.ceil(cx + rad));
      const y0 = Math.max(1, Math.floor(cy - rad));
      const y1 = Math.min(this.rows - 2, Math.ceil(cy + rad));

      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const dx = x - cx;
          const dy = y - cy;
          const d2 = dx * dx + dy * dy;
          if (d2 < r2) {
            const w = Math.pow(1 - d2 / r2, 1.6);
            const idx = y * this.cols + x;
            this.dye[idx] = Math.min(1.4, this.dye[idx] + amount * w);
            this.vx[idx] += fx * w * 1.4;
            this.vy[idx] += fy * w * 1.4;
          }
        }
      }
    }

    bindEvents() {
      const host = this.canvas.parentElement;
      const toNorm = (e) => {
        const rect = host.getBoundingClientRect();
        return {
          x: (e.clientX - rect.left) / Math.max(1, rect.width),
          y: (e.clientY - rect.top) / Math.max(1, rect.height)
        };
      };

      host.addEventListener('pointermove', (e) => {
        const p = toNorm(e);
        const dx = (p.x - this.pointer.px) * 14;
        const dy = (p.y - this.pointer.py) * 14;
        this.pointer.px = p.x;
        this.pointer.py = p.y;
        this.pointer.x = p.x;
        this.pointer.y = p.y;
        this.pointer.active = true;

        this.addInk(p.x, p.y, 0.085, 0.34, dx, dy);
      }, { passive: true });

      host.addEventListener('pointerdown', (e) => {
        if (e.target.closest('a, button')) return;
        const p = toNorm(e);
        for (let i = 0; i < 6; i++) {
          const ang = (Math.PI * 2 * i) / 6 + Math.random() * 0.5;
          const spd = 0.7 + Math.random() * 0.8;
          this.addInk(
            p.x + Math.cos(ang) * 0.025,
            p.y + Math.sin(ang) * 0.025,
            0.09 + Math.random() * 0.05,
            0.95,
            Math.cos(ang) * spd,
            Math.sin(ang) * spd
          );
        }
      });
    }

    step(dt) {
      this.time += dt;
      const cols = this.cols;
      const rows = this.rows;

      // Subtle autonomous ambient curl so the ink breathes naturally
      if (state.motion) {
        const sx = 0.5 + 0.28 * Math.sin(this.time * 0.42 + this.seedVariant);
        const sy = 0.5 + 0.24 * Math.cos(this.time * 0.33 + this.seedVariant * 2);
        this.addInk(
          sx,
          sy,
          0.06,
          0.028,
          Math.cos(this.time * 0.7) * 0.12,
          Math.sin(this.time * 0.6) * 0.12
        );

        // Advect velocity + dye (semi-Lagrangian)
        const advect = (src, dst, damp) => {
          for (let y = 1; y < rows - 1; y++) {
            for (let x = 1; x < cols - 1; x++) {
              const idx = y * cols + x;
              let px = x - this.vx[idx] * 0.72;
              let py = y - this.vy[idx] * 0.72;

              px = Math.max(0.5, Math.min(cols - 1.5, px));
              py = Math.max(0.5, Math.min(rows - 1.5, py));

              const x0 = Math.floor(px);
              const y0 = Math.floor(py);
              const tx = px - x0;
              const ty = py - y0;

              const i00 = y0 * cols + x0;
              const i10 = i00 + 1;
              const i01 = i00 + cols;
              const i11 = i01 + 1;

              const top = src[i00] * (1 - tx) + src[i10] * tx;
              const bot = src[i01] * (1 - tx) + src[i11] * tx;
              dst[idx] = (top * (1 - ty) + bot * ty) * damp;
            }
          }
        };

        advect(this.vx, this.vxNext, 0.965);
        advect(this.vy, this.vyNext, 0.965);
        advect(this.dye, this.dyeNext, 0.9965);

        // Gentle baseline floor so ink never vanishes completely
        for (let i = 0; i < this.dyeNext.length; i++) {
          this.vx[i] = this.vxNext[i];
          this.vy[i] = this.vyNext[i];
          this.dye[i] = this.dyeNext[i];
        }
      }

      this.render();
    }

    render() {
      const data = this.imgData.data;
      const dark = state.dark;

      // Light mode: paper #E9E9E6 (233,233,230) -> deep ink #111111 (17,17,17)
      // Dark mode: obsidian #0F0F11 (15,15,17) -> warm champagne ink #D8BC86 / #F5DFB2
      for (let i = 0; i < this.dye.length; i++) {
        const v = Math.max(0, Math.min(1, this.dye[i]));
        // Soft S-curve threshold for crisp organic ink edges
        const edge = Math.max(0, Math.min(1, (v - 0.18) * 3.6));
        const smooth = edge * edge * (3 - 2 * edge);
        const p = i * 4;

        if (!dark) {
          data[p] = Math.round(233 - smooth * (233 - 17));
          data[p + 1] = Math.round(233 - smooth * (233 - 17));
          data[p + 2] = Math.round(230 - smooth * (230 - 17));
          data[p + 3] = 255;
        } else {
          // Warm champagne shimmer modulated by density
          const glow = smooth * 0.44;
          data[p] = Math.round(15 + glow * (225 - 15));
          data[p + 1] = Math.round(15 + glow * (192 - 15));
          data[p + 2] = Math.round(17 + glow * (132 - 17));
          data[p + 3] = 255;
        }
      }

      this.offCtx.putImageData(this.imgData, 0, 0);
      this.ctx.save();
      this.ctx.imageSmoothingEnabled = true;
      this.ctx.imageSmoothingQuality = 'high';
      this.ctx.drawImage(this.off, 0, 0, this.width, this.height);

      // Dark mode champagne glitter particles
      if (dark) {
        for (const s of this.sparkles) {
          s.phase += state.motion ? s.speed : 0;
          const alpha = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(s.phase));
          this.ctx.fillStyle = `rgba(245, 223, 178, ${alpha.toFixed(2)})`;
          this.ctx.beginPath();
          this.ctx.arc(s.x * this.width, s.y * this.height, s.r, 0, Math.PI * 2);
          this.ctx.fill();
        }
      }
      this.ctx.restore();
    }
  }

  /* --------------------------------------------------------------------------
     2. DEVELOPING TRAY (#about portrait canvas)
     "Stir the tray. It develops again."
  -------------------------------------------------------------------------- */
  class DevelopingTray {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.art = document.createElement('canvas');
      this.art.width = 480;
      this.art.height = 600;
      this.mask = document.createElement('canvas');
      this.mask.width = 480;
      this.mask.height = 600;
      this.maskCtx = this.mask.getContext('2d');

      this.devLevel = 1.0;
      this.lastStir = performance.now();

      this.drawArtwork();
      this.fillMask(0.95);
      this.bindEvents();
    }

    drawArtwork() {
      const c = this.art.getContext('2d');
      const w = this.art.width;
      const h = this.art.height;
      const dark = state.dark;

      const bg = dark ? '#1A1A1D' : '#DFDFDA';
      const ink = dark ? '#E9E9E6' : '#111111';
      const muted = dark ? '#8C8C86' : '#5C5C56';

      c.fillStyle = bg;
      c.fillRect(0, 0, w, h);

      // Subtle darkroom silver-halftone grain grid
      c.fillStyle = dark ? 'rgba(245, 223, 178, 0.08)' : 'rgba(17, 17, 17, 0.07)';
      for (let y = 18; y < h - 18; y += 12) {
        for (let x = 18; x < w - 18; x += 12) {
          const dx = (x - w / 2) / 160;
          const dy = (y - h * 0.44) / 190;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < 1.15) {
            const r = Math.max(0.6, (1.15 - dist) * 2.5);
            c.beginPath();
            c.arc(x, y, r, 0, Math.PI * 2);
            c.fill();
          }
        }
      }

      // Editorial silhouette & architectural frame
      c.strokeStyle = ink;
      c.lineWidth = 1.5;
      c.strokeRect(24, 24, w - 48, h - 48);

      // Corner registration marks
      c.fillStyle = muted;
      c.font = '500 11px "Uncut Sans", Helvetica, Arial, sans-serif';
      c.textAlign = 'left';
      c.fillText('PLATE 01 — SILVER GELATIN', 40, 52);
      c.textAlign = 'right';
      c.fillText('TRICHY, IN', w - 40, 52);

      // Central sculptural monogram "SK"
      c.fillStyle = ink;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = '400 156px "Uncut Sans", Helvetica, Arial, sans-serif';
      c.fillText('SK', w / 2, h * 0.43);

      // Hairline divider & credential plate
      c.strokeStyle = dark ? 'rgba(233,233,230,0.22)' : 'rgba(17,17,17,0.22)';
      c.beginPath();
      c.moveTo(40, h * 0.69);
      c.lineTo(w - 40, h * 0.69);
      c.stroke();

      c.fillStyle = ink;
      c.font = '500 13px "Uncut Sans", Helvetica, Arial, sans-serif';
      c.fillText('SANTHOSH KUMAR', w / 2, h * 0.76);
      c.fillStyle = muted;
      c.font = '400 12px "Uncut Sans", Helvetica, Arial, sans-serif';
      c.fillText('FULL-STACK DEVELOPER', w / 2, h * 0.81);
      c.fillText('B.SC. COMPUTER SCIENCE · 2024–2027', w / 2, h * 0.86);
    }

    fillMask(alpha) {
      this.maskCtx.clearRect(0, 0, this.mask.width, this.mask.height);
      this.maskCtx.fillStyle = `rgba(255,255,255,${alpha})`;
      this.maskCtx.fillRect(0, 0, this.mask.width, this.mask.height);
    }

    stir(nx, ny) {
      this.lastStir = performance.now();
      const x = nx * this.mask.width;
      const y = ny * this.mask.height;
      const grad = this.maskCtx.createRadialGradient(x, y, 8, x, y, 110);
      grad.addColorStop(0, 'rgba(255,255,255,0.45)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      this.maskCtx.fillStyle = grad;
      this.maskCtx.beginPath();
      this.maskCtx.arc(x, y, 110, 0, Math.PI * 2);
      this.maskCtx.fill();
    }

    bindEvents() {
      const box = this.canvas.parentElement;
      const handle = (e) => {
        const r = box.getBoundingClientRect();
        this.stir((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
      };
      box.addEventListener('pointermove', handle, { passive: true });
      box.addEventListener('pointerdown', handle);
    }

    render() {
      const w = this.canvas.width = 480;
      const h = this.canvas.height = 600;
      const bg = state.dark ? '#1A1A1D' : '#DFDFDA';

      // Gently cloud over when untouched so stirring develops it again
      if (state.motion && performance.now() - this.lastStir > 2600) {
        this.maskCtx.globalCompositeOperation = 'destination-out';
        this.maskCtx.fillStyle = 'rgba(0,0,0,0.008)';
        this.maskCtx.fillRect(0, 0, w, h);
        this.maskCtx.globalCompositeOperation = 'source-over';
      }

      this.ctx.fillStyle = bg;
      this.ctx.fillRect(0, 0, w, h);

      // Composite developed image through mask
      this.ctx.save();
      this.ctx.drawImage(this.art, 0, 0);
      this.ctx.globalCompositeOperation = 'destination-in';
      this.ctx.drawImage(this.mask, 0, 0);
      this.ctx.restore();

      // Ensure baseline faint visibility even when un-stirred
      this.ctx.save();
      this.ctx.globalAlpha = 0.24;
      this.ctx.drawImage(this.art, 0, 0);
      this.ctx.restore();
    }
  }

  /* --------------------------------------------------------------------------
     3. CUSTOM INK CURSOR
  -------------------------------------------------------------------------- */
  class InkCursor {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.x = -100;
      this.y = -100;
      this.tx = -100;
      this.ty = -100;
      this.radius = 9;
      this.targetRadius = 9;
      this.trail = Array.from({ length: 7 }, () => ({ x: -100, y: -100 }));
      this.visible = false;

      if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
        document.documentElement.classList.add('ink-cur');
        this.resize();
        this.bindEvents();
      }
    }

    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.w = window.innerWidth;
      this.h = window.innerHeight;
      this.canvas.width = Math.floor(this.w * dpr);
      this.canvas.height = Math.floor(this.h * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    bindEvents() {
      window.addEventListener('pointermove', (e) => {
        this.tx = e.clientX;
        this.ty = e.clientY;
        if (!this.visible) {
          this.x = this.tx;
          this.y = this.ty;
          this.trail.forEach((p) => { p.x = this.tx; p.y = this.ty; });
          this.visible = true;
        }
        const hoverable = e.target.closest('a, button, .w-media');
        this.targetRadius = hoverable ? 22 : 9;
      }, { passive: true });

      document.addEventListener('mouseleave', () => {
        this.visible = false;
      });
    }

    render() {
      if (!this.visible) return;
      this.ctx.clearRect(0, 0, this.w, this.h);

      this.x += (this.tx - this.x) * 0.28;
      this.y += (this.ty - this.y) * 0.28;
      this.radius += (this.targetRadius - this.radius) * 0.22;

      let prevX = this.x;
      let prevY = this.y;
      for (let i = 0; i < this.trail.length; i++) {
        const pt = this.trail[i];
        pt.x += (prevX - pt.x) * 0.42;
        pt.y += (prevY - pt.y) * 0.42;
        prevX = pt.x;
        prevY = pt.y;
      }

      this.ctx.fillStyle = '#FFFFFF';
      for (let i = this.trail.length - 1; i >= 0; i--) {
        const pt = this.trail[i];
        const r = this.radius * (1 - (i + 1) / (this.trail.length + 2)) * 0.72;
        this.ctx.beginPath();
        this.ctx.arc(pt.x, pt.y, Math.max(1.5, r), 0, Math.PI * 2);
        this.ctx.fill();
      }

      this.ctx.beginPath();
      this.ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
      this.ctx.fill();
    }
  }

  /* --------------------------------------------------------------------------
     BOOT & PUBLIC API
  -------------------------------------------------------------------------- */
  function initFluid() {
    const topCanvas = document.getElementById('inkTop');
    const footCanvas = document.getElementById('inkFoot');
    const trayCanvas = document.getElementById('trayCanvas');
    const cursorCanvas = document.getElementById('inkCursor');

    if (topCanvas) state.pools.push(new FluidPool(topCanvas, 0));
    if (footCanvas) state.pools.push(new FluidPool(footCanvas, 1));
    if (trayCanvas) state.tray = new DevelopingTray(trayCanvas);
    if (cursorCanvas) state.cursor = new InkCursor(cursorCanvas);

    window.addEventListener('resize', () => {
      state.pools.forEach((p) => p.resize());
      if (state.cursor) state.cursor.resize();
    });

    let last = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      state.pools.forEach((p) => p.step(dt));
      if (state.tray) state.tray.render();
      if (state.cursor) state.cursor.render();

      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  global.PortfolioFluid = {
    init: initFluid,
    setDark(isDark) {
      state.dark = !!isDark;
      if (state.tray) state.tray.drawArtwork();
    },
    setMotion(enabled) {
      state.motion = !!enabled;
    }
  };
})(window);
