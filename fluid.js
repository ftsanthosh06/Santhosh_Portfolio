/**
 * Interactive Fluid Ink Pools, Transparent Portrait Cutout & Crisp Ink Cursor
 * Optimized with IntersectionObserver viewport culling & visibility pause.
 */
(function (global) {
  'use strict';

  const state = {
    dark: false,
    motion: !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    pools: [],
    fogs: [],
    tray: null,
    cursor: null
  };

  /* --------------------------------------------------------------------------
     1. FLUID INK POOL (Hero & Footer)
     Sharp liquid-ink threshold rendering with minimal cursor blur.
  -------------------------------------------------------------------------- */
  class FluidPool {
    constructor(canvas, seedVariant) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: false });
      this.seedVariant = seedVariant || 0;
      this.inView = true;

      this.cols = 220;
      this.rows = 136;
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

      this.sparkles = Array.from({ length: 42 }, () => ({
        x: Math.random(),
        y: Math.random(),
        r: 0.7 + Math.random() * 1.4,
        phase: Math.random() * Math.PI * 2,
        speed: 0.015 + Math.random() * 0.03
      }));

      this.pointer = { x: 0.5, y: 0.5, px: 0.5, py: 0.5 };
      this.time = this.seedVariant * 17.3;

      this.resize();
      this.seedInitialInk();
      this.bindEvents();
      this.render();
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
            { x: 0.24, y: 0.34, r: 0.15, a: 1.0 },
            { x: 0.68, y: 0.56, r: 0.20, a: 1.0 },
            { x: 0.45, y: 0.22, r: 0.11, a: 0.92 },
            { x: 0.80, y: 0.26, r: 0.13, a: 0.88 }
          ]
        : [
            { x: 0.30, y: 0.48, r: 0.18, a: 1.0 },
            { x: 0.72, y: 0.32, r: 0.15, a: 0.95 },
            { x: 0.52, y: 0.72, r: 0.14, a: 0.9 }
          ];
      for (const b of blobs) {
        this.addInk(b.x, b.y, b.r, b.a, (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.5);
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
            const w = Math.pow(1 - d2 / r2, 1.15);
            const idx = y * this.cols + x;
            this.dye[idx] = Math.min(1.4, this.dye[idx] + amount * w);
            this.vx[idx] += fx * w * 1.35;
            this.vy[idx] += fy * w * 1.35;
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
        if (!this.inView) return;
        const p = toNorm(e);
        const dx = (p.x - this.pointer.px) * 12;
        const dy = (p.y - this.pointer.py) * 12;
        this.pointer.px = p.x;
        this.pointer.py = p.y;
        this.pointer.x = p.x;
        this.pointer.y = p.y;

        // Tighter, crisper brush wake with minimal blur
        this.addInk(p.x, p.y, 0.052, 0.36, dx, dy);
      }, { passive: true });

      host.addEventListener('pointerdown', (e) => {
        if (e.target.closest('a, button')) return;
        const p = toNorm(e);
        for (let i = 0; i < 6; i++) {
          const ang = (Math.PI * 2 * i) / 6 + Math.random() * 0.45;
          const spd = 0.65 + Math.random() * 0.75;
          this.addInk(
            p.x + Math.cos(ang) * 0.02,
            p.y + Math.sin(ang) * 0.02,
            0.075 + Math.random() * 0.04,
            0.98,
            Math.cos(ang) * spd,
            Math.sin(ang) * spd
          );
        }
      });
    }

    step(dt) {
      if (!this.inView) return;
      this.time += dt;

      if (state.motion) {
        const cols = this.cols;
        const rows = this.rows;
        const sx = 0.5 + 0.28 * Math.sin(this.time * 0.42 + this.seedVariant);
        const sy = 0.5 + 0.24 * Math.cos(this.time * 0.33 + this.seedVariant * 2);
        this.addInk(
          sx,
          sy,
          0.052,
          0.03,
          Math.cos(this.time * 0.7) * 0.12,
          Math.sin(this.time * 0.6) * 0.12
        );

        const advect = (src, dst, damp) => {
          for (let y = 1; y < rows - 1; y++) {
            const rowOff = y * cols;
            for (let x = 1; x < cols - 1; x++) {
              const idx = rowOff + x;
              let px = x - this.vx[idx] * 0.72;
              let py = y - this.vy[idx] * 0.72;

              if (px < 0.5) px = 0.5;
              else if (px > cols - 1.5) px = cols - 1.5;
              if (py < 0.5) py = 0.5;
              else if (py > rows - 1.5) py = rows - 1.5;

              const x0 = px | 0;
              const y0 = py | 0;
              const tx = px - x0;
              const ty = py - y0;

              const i00 = y0 * cols + x0;
              const top = src[i00] * (1 - tx) + src[i00 + 1] * tx;
              const bot = src[i00 + cols] * (1 - tx) + src[i00 + cols + 1] * tx;
              dst[idx] = (top * (1 - ty) + bot * ty) * damp;
            }
          }
        };

        advect(this.vx, this.vxNext, 0.962);
        advect(this.vy, this.vyNext, 0.962);
        advect(this.dye, this.dyeNext, 0.9962);

        this.vx.set(this.vxNext);
        this.vy.set(this.vyNext);
        this.dye.set(this.dyeNext);
      }

      this.render();
    }

    render() {
      const data = this.imgData.data;
      const dark = state.dark;
      const len = this.dye.length;

      for (let i = 0; i < len; i++) {
        const v = this.dye[i];
        // Crisp ink threshold (eliminates muddy blurry edges)
        let edge = (v - 0.28) * 18.0;
        if (edge < 0) edge = 0;
        else if (edge > 1) edge = 1;
        const smooth = edge * edge * (3 - 2 * edge);
        const p = i * 4;

        if (!dark) {
          data[p] = (233 - smooth * 216) | 0;
          data[p + 1] = (233 - smooth * 216) | 0;
          data[p + 2] = (230 - smooth * 213) | 0;
          data[p + 3] = 255;
        } else {
          const glow = smooth * 0.48;
          data[p] = (15 + glow * 210) | 0;
          data[p + 1] = (15 + glow * 177) | 0;
          data[p + 2] = (17 + glow * 115) | 0;
          data[p + 3] = 255;
        }
      }

      this.offCtx.putImageData(this.imgData, 0, 0);
      this.ctx.save();
      this.ctx.imageSmoothingEnabled = true;
      this.ctx.imageSmoothingQuality = 'high';
      this.ctx.drawImage(this.off, 0, 0, this.width, this.height);

      if (dark) {
        for (const s of this.sparkles) {
          if (state.motion) s.phase += s.speed;
          const alpha = 0.28 + 0.55 * (0.5 + 0.5 * Math.sin(s.phase));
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
     2. TRANSPARENT PORTRAIT CUTOUT WITH DEVELOPING RIPPLES (#about)
     Removes the sunlit wall & rectangular borders into true alpha transparency.
  -------------------------------------------------------------------------- */
  class DevelopingTray {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: true });
      this.w = 600;
      this.h = 750;
      this.canvas.width = this.w;
      this.canvas.height = this.h;
      this.inView = true;

      this.art = document.createElement('canvas');
      this.art.width = this.w;
      this.art.height = this.h;

      this.mask = document.createElement('canvas');
      this.mask.width = this.w;
      this.mask.height = this.h;
      this.maskCtx = this.mask.getContext('2d');

      this.comp = document.createElement('canvas');
      this.comp.width = this.w;
      this.comp.height = this.h;
      this.compCtx = this.comp.getContext('2d');

      this.ripples = [];
      this.lastStir = performance.now();
      this.photo = new Image();
      this.photoLoaded = false;

      this.photo.onload = () => {
        this.photoLoaded = true;
        this.drawArtwork();
        this.render();
      };
      this.photo.src = 'santhosh-portrait.jpg';

      this.drawArtwork();
      this.fillMask(0.95);
      this.bindEvents();
      this.render();
    }

    drawArtwork() {
      const c = this.art.getContext('2d');
      const w = this.w;
      const h = this.h;
      const dark = state.dark;

      c.clearRect(0, 0, w, h);

      if (!this.photoLoaded) {
        c.fillStyle = dark ? '#E9E9E6' : '#111111';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.font = '400 148px "Uncut Sans", Helvetica, Arial, sans-serif';
        c.fillText('SK', w / 2, h * 0.48);
        return;
      }

      const iw = this.photo.naturalWidth || w;
      const ih = this.photo.naturalHeight || h;
      const scale = Math.max(w / iw, h / ih);
      const dw = iw * scale;
      const dh = ih * scale;
      const dx = (w - dw) / 2;
      const dy = (h - dh) / 2;

      c.save();
      c.filter = dark ? 'grayscale(1) contrast(1.12) brightness(1.04)' : 'grayscale(1) contrast(1.08)';
      c.drawImage(this.photo, dx, dy, dw, dh);
      c.restore();

      // Convert bright sunlit wall & outer edges into true transparent cutout alpha
      const img = c.getImageData(0, 0, w, h);
      const d = img.data;

      for (let y = 0; y < h; y++) {
        const ny = y / h;
        // Soft top/bottom organic fade (never a hard rectangle)
        const topFade = Math.min(1, Math.max(0, (ny - 0.04) / 0.14));
        const botFade = Math.min(1, Math.max(0, (0.99 - ny) / 0.14));

        for (let x = 0; x < w; x++) {
          const nx = x / w;
          const idx = (y * w + x) * 4;
          const luma = (d[idx] * 0.299 + d[idx + 1] * 0.587 + d[idx + 2] * 0.114);

          // Left/right organic edge fade
          const leftFade = Math.min(1, Math.max(0, (nx - 0.04) / 0.16));
          const rightFade = Math.min(1, Math.max(0, (0.97 - nx) / 0.14));

          // Protect inner torso/face drawstrings (x 0.38..0.72, y 0.24..0.95) from wall-keying
          const inCoreBody = nx > 0.36 && nx < 0.72 && ny > 0.25 && ny < 0.96;

          // Key out bright wall background (high luma) outside core subject
          let bgAlpha = 1;
          if (!inCoreBody && luma > 188) {
            bgAlpha = Math.max(0, Math.min(1, (226 - luma) / 38));
          } else if (inCoreBody && luma > 228 && ny < 0.48) {
            // Key bright sky/wall peeking beside hair/neck
            bgAlpha = Math.max(0, Math.min(1, (246 - luma) / 18));
          }

          // Smooth silhouette falloff near outer corners
          const ex = (nx - 0.54) / 0.48;
          const ey = (ny - 0.54) / 0.50;
          const radDist = Math.sqrt(ex * ex + ey * ey);
          const cornerFade = Math.max(0, Math.min(1, (1.16 - radDist) / 0.28));

          const alpha = topFade * botFade * leftFade * rightFade * bgAlpha * cornerFade;
          d[idx + 3] = Math.round(d[idx + 3] * alpha);
        }
      }

      c.putImageData(img, 0, 0);
    }

    fillMask(alpha) {
      this.maskCtx.clearRect(0, 0, this.w, this.h);
      this.maskCtx.fillStyle = `rgba(255,255,255,${alpha})`;
      this.maskCtx.fillRect(0, 0, this.w, this.h);
    }

    stir(nx, ny, burst) {
      this.lastStir = performance.now();
      const x = nx * this.w;
      const y = ny * this.h;
      const rad = burst ? 160 : 115;
      const grad = this.maskCtx.createRadialGradient(x, y, 8, x, y, rad);
      grad.addColorStop(0, burst ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.58)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      this.maskCtx.fillStyle = grad;
      this.maskCtx.beginPath();
      this.maskCtx.arc(x, y, rad, 0, Math.PI * 2);
      this.maskCtx.fill();

      if (state.motion && this.ripples.length < 14) {
        this.ripples.push({ x, y, r: 8, maxR: burst ? 130 : 84, alpha: burst ? 0.34 : 0.22 });
      }
    }

    bindEvents() {
      const box = this.canvas.parentElement;
      const toNorm = (e) => {
        const r = box.getBoundingClientRect();
        return {
          x: (e.clientX - r.left) / Math.max(1, r.width),
          y: (e.clientY - r.top) / Math.max(1, r.height)
        };
      };
      box.addEventListener('pointermove', (e) => {
        const p = toNorm(e);
        this.stir(p.x, p.y, false);
      }, { passive: true });
      box.addEventListener('pointerdown', (e) => {
        const p = toNorm(e);
        this.stir(p.x, p.y, true);
      });
    }

    render() {
      if (!this.inView) return;
      const w = this.w;
      const h = this.h;

      if (state.motion && performance.now() - this.lastStir > 3400) {
        this.maskCtx.globalCompositeOperation = 'destination-out';
        this.maskCtx.fillStyle = 'rgba(0,0,0,0.006)';
        this.maskCtx.fillRect(0, 0, w, h);
        this.maskCtx.globalCompositeOperation = 'source-over';
      }

      // Clear canvas completely so background remains 100% transparent
      this.ctx.clearRect(0, 0, w, h);

      // Baseline crisp cutout visibility (no rectangular box behind it)
      this.ctx.save();
      this.ctx.globalAlpha = 0.56;
      this.ctx.drawImage(this.art, 0, 0);
      this.ctx.restore();

      // Developed high-contrast cutout layer
      this.compCtx.clearRect(0, 0, w, h);
      this.compCtx.globalCompositeOperation = 'source-over';
      this.compCtx.drawImage(this.art, 0, 0);
      this.compCtx.globalCompositeOperation = 'destination-in';
      this.compCtx.drawImage(this.mask, 0, 0);
      this.compCtx.globalCompositeOperation = 'source-over';

      this.ctx.drawImage(this.comp, 0, 0);

      // Subtle silver-gelatin stir ripples
      if (this.ripples.length) {
        this.ctx.save();
        for (let i = this.ripples.length - 1; i >= 0; i--) {
          const rp = this.ripples[i];
          rp.r += 2.1;
          rp.alpha *= 0.935;
          if (rp.alpha < 0.015 || rp.r > rp.maxR) {
            this.ripples.splice(i, 1);
            continue;
          }
          this.ctx.strokeStyle = state.dark
            ? `rgba(245, 223, 178, ${rp.alpha.toFixed(3)})`
            : `rgba(17, 17, 17, ${rp.alpha.toFixed(3)})`;
          this.ctx.lineWidth = 1.15;
          this.ctx.beginPath();
          this.ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
          this.ctx.stroke();
        }
        this.ctx.restore();
      }
    }
  }

  /* --------------------------------------------------------------------------
     3. FOG STAGE CUTOUT (.fog-project .fog-canvas)
     Transparent drifting mist clouds + sparks around/behind the fog.
     On touch/hover: fog parts slightly (not too much) and reforms on exit.
  -------------------------------------------------------------------------- */
  class FogStage {
    constructor(canvas, host, seed) {
      this.canvas = canvas;
      this.host = host;
      this.ctx = canvas.getContext('2d', { alpha: true });
      this.inView = true;
      this.seed = seed || 0;
      this.time = this.seed * 9.4;
      this.density = 1;
      this.targetDensity = 1;

      this.puffs = Array.from({ length: 16 }, (_, i) => ({
        bx: 0.16 + (i % 4) * 0.22 + (Math.random() - 0.5) * 0.08,
        by: 0.16 + Math.floor(i / 4) * 0.22 + (Math.random() - 0.5) * 0.08,
        rx: 0.18 + Math.random() * 0.11,
        phase: Math.random() * Math.PI * 2,
        spd: 0.35 + Math.random() * 0.45
      }));

      // Sparks drifting around & behind the fog
      this.sparks = Array.from({ length: 30 }, (_, i) => {
        const ang = (Math.PI * 2 * i) / 30 + Math.random() * 0.4;
        const ring = 0.24 + Math.random() * 0.22;
        return {
          ang,
          ring,
          r: 1.0 + Math.random() * 2.1,
          phase: Math.random() * Math.PI * 2,
          spd: 0.14 + Math.random() * 0.28,
          twinkle: 1.4 + Math.random() * 2.2
        };
      });

      this.resize();
      this.render(0);
    }

    resize() {
      const r = this.host.getBoundingClientRect();
      this.w = Math.max(1, Math.floor(r.width * 1.16));
      this.h = Math.max(1, Math.floor(r.height * 1.16));
      this.canvas.width = Math.min(540, Math.max(360, this.w));
      this.canvas.height = Math.min(675, Math.max(450, this.h));
    }

    setRevealed(revealed) {
      // Vanish a little bit (not too much) so atmospheric fog stays visible
      this.targetDensity = revealed ? 0.46 : 1;
    }

    render(dt) {
      if (!this.inView) return;
      this.time += dt;
      this.density += (this.targetDensity - this.density) * 0.1;

      const w = this.canvas.width;
      const h = this.canvas.height;
      this.ctx.clearRect(0, 0, w, h);

      const dark = state.dark;
      const baseRgb = dark ? '26, 26, 30' : '220, 220, 215';
      const inkRgb = dark ? '245, 223, 178' : '17, 17, 17';

      // 1. Draw drifting sparks behind & around the fog
      for (const s of this.sparks) {
        const t = state.motion ? this.time : 0;
        const a = s.ang + t * s.spd * 0.25;
        const wobble = Math.sin(t * 0.9 + s.phase) * 0.03;
        const x = (0.5 + Math.cos(a) * (s.ring + wobble)) * w;
        const y = (0.5 + Math.sin(a) * (s.ring + wobble)) * h;
        const pulse = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * s.twinkle + s.phase));
        const boost = this.targetDensity < 0.8 ? 1.25 : 0.9;
        const alpha = Math.min(0.92, pulse * 0.72 * boost);

        // Soft spark halo
        const halo = this.ctx.createRadialGradient(x, y, 0, x, y, s.r * 5.2);
        halo.addColorStop(0, `rgba(${inkRgb}, ${(alpha * 0.55).toFixed(3)})`);
        halo.addColorStop(1, `rgba(${inkRgb}, 0)`);
        this.ctx.fillStyle = halo;
        this.ctx.beginPath();
        this.ctx.arc(x, y, s.r * 5.2, 0, Math.PI * 2);
        this.ctx.fill();

        // Crisp spark core
        this.ctx.fillStyle = `rgba(${inkRgb}, ${alpha.toFixed(3)})`;
        this.ctx.beginPath();
        this.ctx.arc(x, y, s.r, 0, Math.PI * 2);
        this.ctx.fill();
      }

      // 2. Draw organic transparent fog clouds over & around the sparks
      for (const p of this.puffs) {
        const t = state.motion ? this.time * p.spd + p.phase : p.phase;
        const cx = (p.bx + Math.sin(t) * 0.045) * w;
        const cy = (p.by + Math.cos(t * 0.8) * 0.04) * h;
        const rad = p.rx * Math.max(w, h);

        const g = this.ctx.createRadialGradient(cx, cy, rad * 0.08, cx, cy, rad);
        g.addColorStop(0, `rgba(${baseRgb}, ${(0.70 * this.density).toFixed(3)})`);
        g.addColorStop(0.58, `rgba(${inkRgb}, ${(0.08 * this.density).toFixed(3)})`);
        g.addColorStop(1, `rgba(${baseRgb}, 0)`);

        this.ctx.fillStyle = g;
        this.ctx.beginPath();
        this.ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        this.ctx.fill();
      }
    }
  }

  /* --------------------------------------------------------------------------
     4. CRISP INK CURSOR (Reduced trail blur)
  -------------------------------------------------------------------------- */
  class InkCursor {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.x = -100;
      this.y = -100;
      this.tx = -100;
      this.ty = -100;
      this.radius = 7;
      this.targetRadius = 7;
      this.trail = Array.from({ length: 4 }, () => ({ x: -100, y: -100 }));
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
        const hoverable = e.target.closest('a, button, .fog-project, .road-banner');
        this.targetRadius = hoverable ? 18 : 7;
      }, { passive: true });

      document.addEventListener('mouseleave', () => {
        this.visible = false;
      });
    }

    render() {
      if (!this.visible) return;
      this.ctx.clearRect(0, 0, this.w, this.h);

      this.x += (this.tx - this.x) * 0.42;
      this.y += (this.ty - this.y) * 0.42;
      this.radius += (this.targetRadius - this.radius) * 0.28;

      let prevX = this.x;
      let prevY = this.y;
      for (let i = 0; i < this.trail.length; i++) {
        const pt = this.trail[i];
        pt.x += (prevX - pt.x) * 0.56;
        pt.y += (prevY - pt.y) * 0.56;
        prevX = pt.x;
        prevY = pt.y;
      }

      this.ctx.fillStyle = '#FFFFFF';
      for (let i = this.trail.length - 1; i >= 0; i--) {
        const pt = this.trail[i];
        const r = this.radius * (1 - (i + 1) / (this.trail.length + 1.5)) * 0.55;
        this.ctx.beginPath();
        this.ctx.arc(pt.x, pt.y, Math.max(1.2, r), 0, Math.PI * 2);
        this.ctx.fill();
      }

      this.ctx.beginPath();
      this.ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
      this.ctx.fill();
    }
  }

  /* --------------------------------------------------------------------------
     4. VIEWPORT CULLING & RAF LOOP
  -------------------------------------------------------------------------- */
  function observeVisibility() {
    if (!('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const id = entry.target.id;
          if (id === 'top' && state.pools[0]) state.pools[0].inView = entry.isIntersecting;
          if (id === 'contact' && state.pools[1]) state.pools[1].inView = entry.isIntersecting;
          if (id === 'portraitTray' && state.tray) state.tray.inView = entry.isIntersecting;
        }
      },
      { rootMargin: '240px 0px' }
    );

    ['top', 'contact', 'portraitTray'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    });

    state.fogs.forEach((fog) => {
      const fogIo = new IntersectionObserver(
        (entries) => { fog.inView = entries[0].isIntersecting; },
        { rootMargin: '200px 0px' }
      );
      fogIo.observe(fog.host);
    });
  }

  function initFluid() {
    const topCanvas = document.getElementById('inkTop');
    const footCanvas = document.getElementById('inkFoot');
    const trayCanvas = document.getElementById('trayCanvas');
    const cursorCanvas = document.getElementById('inkCursor');

    if (topCanvas) state.pools.push(new FluidPool(topCanvas, 0));
    if (footCanvas) state.pools.push(new FluidPool(footCanvas, 1));
    if (trayCanvas) state.tray = new DevelopingTray(trayCanvas);
    if (cursorCanvas) state.cursor = new InkCursor(cursorCanvas);

    document.querySelectorAll('.fog-project').forEach((card, idx) => {
      const fc = card.querySelector('.fog-canvas');
      if (fc) {
        const fog = new FogStage(fc, card, idx);
        card._fogStage = fog;
        state.fogs.push(fog);
      }
    });

    observeVisibility();

    let resizeTimer = 0;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        state.pools.forEach((p) => p.resize());
        state.fogs.forEach((f) => f.resize());
        if (state.cursor) state.cursor.resize();
      }, 90);
    }, { passive: true });

    let last = performance.now();
    const tick = (now) => {
      if (!document.hidden) {
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;

        state.pools.forEach((p) => p.step(dt));
        state.fogs.forEach((f) => f.render(dt));
        if (state.tray) state.tray.render();
        if (state.cursor) state.cursor.render();
      } else {
        last = now;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  global.PortfolioFluid = {
    init: initFluid,
    setDark(isDark) {
      state.dark = !!isDark;
      if (state.tray) {
        state.tray.drawArtwork();
        state.tray.render();
      }
      state.pools.forEach((p) => p.render());
      state.fogs.forEach((f) => f.render(0));
    },
    setMotion(enabled) {
      state.motion = !!enabled;
    }
  };
})(window);
