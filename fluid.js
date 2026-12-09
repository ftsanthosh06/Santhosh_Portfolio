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
    tray: null,
    cursor: null
  };

  /* --------------------------------------------------------------------------
     1. INTERACTIVE WATER WAVE & SPLASH POOL (Hero & Footer)
     2D height-field wave equation + specular water ripples & splash droplets.
  -------------------------------------------------------------------------- */
  class FluidPool {
    constructor(canvas, seedVariant) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: false });
      this.seedVariant = seedVariant || 0;
      this.inView = true;

      this.cols = 196;
      this.rows = 122;
      const n = this.cols * this.rows;

      this.curr = new Float32Array(n);
      this.prev = new Float32Array(n);
      this.next = new Float32Array(n);

      this.off = document.createElement('canvas');
      this.off.width = this.cols;
      this.off.height = this.rows;
      this.offCtx = this.off.getContext('2d');
      this.imgData = this.offCtx.createImageData(this.cols, this.rows);

      this.rings = [];
      this.droplets = [];
      this.sparkles = Array.from({ length: 30 }, () => ({
        x: Math.random(),
        y: Math.random(),
        r: 0.7 + Math.random() * 1.2,
        phase: Math.random() * Math.PI * 2,
        speed: 0.02 + Math.random() * 0.03
      }));

      this.pointer = { x: 0.5, y: 0.5, px: 0.5, py: 0.5 };
      this.time = this.seedVariant * 14.7;
      this.lastAmbient = 0;

      this.resize();
      this.seedInitialWaves();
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

    seedInitialWaves() {
      const drops = this.seedVariant === 0
        ? [
            { x: 0.28, y: 0.38, r: 0.055, s: 1.4 },
            { x: 0.70, y: 0.58, r: 0.065, s: 1.6 }
          ]
        : [
            { x: 0.34, y: 0.52, r: 0.06, s: 1.5 },
            { x: 0.72, y: 0.36, r: 0.055, s: 1.4 }
          ];
      for (const d of drops) {
        this.disturb(d.x, d.y, d.r, d.s);
      }
    }

    disturb(nx, ny, radiusNorm, strength) {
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
            const falloff = Math.cos((Math.sqrt(d2) / rad) * Math.PI * 0.5);
            const idx = y * this.cols + x;
            this.curr[idx] += strength * falloff * falloff;
          }
        }
      }
    }

    spawnSplash(nx, ny, big) {
      this.disturb(nx, ny, big ? 0.055 : 0.032, big ? 2.6 : 0.85);

      const px = nx * this.width;
      const py = ny * this.height;
      if (this.rings.length < 18) {
        this.rings.push({
          x: px,
          y: py,
          r: big ? 6 : 3,
          maxR: big ? 175 : 68,
          alpha: big ? 0.42 : 0.22,
          speed: big ? 2.9 : 1.7
        });
      }

      if (big && this.droplets.length < 48) {
        const count = 12;
        for (let i = 0; i < count; i++) {
          const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
          const spd = 2.0 + Math.random() * 3.4;
          this.droplets.push({
            x: px,
            y: py,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 1.4,
            r: 1.4 + Math.random() * 2.2,
            alpha: 0.72
          });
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
        const dist = Math.hypot(p.x - this.pointer.px, p.y - this.pointer.py);
        this.pointer.px = p.x;
        this.pointer.py = p.y;
        this.pointer.x = p.x;
        this.pointer.y = p.y;

        if (dist > 0.004) {
          this.disturb(p.x, p.y, 0.028, Math.min(1.1, 0.28 + dist * 12));
          if (dist > 0.022 && this.rings.length < 16) {
            this.spawnSplash(p.x, p.y, false);
          }
        }
      }, { passive: true });

      host.addEventListener('pointerdown', (e) => {
        if (e.target.closest('a, button')) return;
        const p = toNorm(e);
        this.spawnSplash(p.x, p.y, true);
      });
    }

    step(dt) {
      if (!this.inView) return;
      this.time += dt;

      if (state.motion) {
        const cols = this.cols;
        const rows = this.rows;

        // Gentle rhythmic water droplet ripples
        if (this.time - this.lastAmbient > 2.1) {
          this.lastAmbient = this.time;
          const ax = 0.22 + 0.56 * (0.5 + 0.5 * Math.sin(this.time * 0.73 + this.seedVariant));
          const ay = 0.24 + 0.52 * (0.5 + 0.5 * Math.cos(this.time * 0.57 + this.seedVariant));
          this.disturb(ax, ay, 0.036, 0.95);
        }

        // 2D wave equation propagation
        const damping = 0.984;
        for (let y = 1; y < rows - 1; y++) {
          const r = y * cols;
          for (let x = 1; x < cols - 1; x++) {
            const idx = r + x;
            const avg = (this.curr[idx - 1] + this.curr[idx + 1] + this.curr[idx - cols] + this.curr[idx + cols]) * 0.5;
            this.next[idx] = (avg - this.prev[idx]) * damping;
          }
        }

        const tmp = this.prev;
        this.prev = this.curr;
        this.curr = this.next;
        this.next = tmp;
      }

      this.render();
    }

    render() {
      const cols = this.cols;
      const rows = this.rows;
      const data = this.imgData.data;
      const dark = state.dark;

      // Render surface wave normals & specular water crests
      for (let y = 0; y < rows; y++) {
        const r = y * cols;
        const yUp = y > 0 ? y - 1 : 0;
        const yDn = y < rows - 1 ? y + 1 : rows - 1;
        for (let x = 0; x < cols; x++) {
          const xLt = x > 0 ? x - 1 : 0;
          const xRt = x < cols - 1 ? x + 1 : cols - 1;
          const idx = r + x;

          const dx = this.curr[r + xRt] - this.curr[r + xLt];
          const dy = this.curr[yDn * cols + x] - this.curr[yUp * cols + x];
          const slope = dx * 0.7 + dy * 0.7;
          const p = idx * 4;

          if (!dark) {
            // Warm archival paper #E9E9E6 with gentle silver-water crests & troughs
            const shade = Math.max(-24, Math.min(24, slope * 54));
            data[p] = Math.max(0, Math.min(255, (233 + shade) | 0));
            data[p + 1] = Math.max(0, Math.min(255, (233 + shade) | 0));
            data[p + 2] = Math.max(0, Math.min(255, (230 + shade + (shade > 4 ? 3 : 0)) | 0));
            data[p + 3] = 255;
          } else {
            // Obsidian #0F0F11 with subtle champagne-silver water caustics
            const crest = Math.max(0, slope * 48);
            const trough = Math.max(0, -slope * 18);
            data[p] = Math.min(255, (15 + crest * 1.45 + trough * 0.3) | 0);
            data[p + 1] = Math.min(255, (15 + crest * 1.24 + trough * 0.25) | 0);
            data[p + 2] = Math.min(255, (17 + crest * 0.92 + trough * 0.2) | 0);
            data[p + 3] = 255;
          }
        }
      }

      this.offCtx.putImageData(this.imgData, 0, 0);
      this.ctx.save();
      this.ctx.imageSmoothingEnabled = true;
      this.ctx.imageSmoothingQuality = 'high';
      this.ctx.drawImage(this.off, 0, 0, this.width, this.height);

      const waveRgb = dark ? '245, 223, 178' : '17, 17, 17';

      // Expanding concentric water splash rings
      for (let i = this.rings.length - 1; i >= 0; i--) {
        const rg = this.rings[i];
        rg.r += rg.speed;
        rg.alpha *= 0.955;
        if (rg.alpha < 0.015 || rg.r > rg.maxR) {
          this.rings.splice(i, 1);
          continue;
        }
        this.ctx.strokeStyle = `rgba(${waveRgb}, ${rg.alpha.toFixed(3)})`;
        this.ctx.lineWidth = 1.1;
        this.ctx.beginPath();
        this.ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2);
        this.ctx.stroke();
      }

      // Splash water droplets
      for (let i = this.droplets.length - 1; i >= 0; i--) {
        const dr = this.droplets[i];
        dr.x += dr.vx;
        dr.y += dr.vy;
        dr.vy += 0.14;
        dr.vx *= 0.98;
        dr.alpha *= 0.935;
        if (dr.alpha < 0.02) {
          this.droplets.splice(i, 1);
          continue;
        }
        this.ctx.fillStyle = `rgba(${waveRgb}, ${dr.alpha.toFixed(3)})`;
        this.ctx.beginPath();
        this.ctx.arc(dr.x, dr.y, dr.r, 0, Math.PI * 2);
        this.ctx.fill();
      }

      if (dark) {
        for (const s of this.sparkles) {
          if (state.motion) s.phase += s.speed;
          const alpha = 0.22 + 0.48 * (0.5 + 0.5 * Math.sin(s.phase));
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
        syncResumeCanvas();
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
     3. WATER DROPLET & RIPPLE CURSOR
  -------------------------------------------------------------------------- */
  class InkCursor {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.x = -100;
      this.y = -100;
      this.tx = -100;
      this.ty = -100;
      this.radius = 10;
      this.targetRadius = 10;
      this.ripples = [];
      this.lastWakeAt = 0;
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

    spawnRipple(x, y, maxR = 34, alpha = 0.65, speed = 1.35) {
      if (this.ripples.length > 16) this.ripples.shift();
      this.ripples.push({ x, y, r: 4, maxR, alpha, speed });
    }

    bindEvents() {
      window.addEventListener('pointermove', (e) => {
        const dx = e.clientX - this.tx;
        const dy = e.clientY - this.ty;
        const speed = Math.hypot(dx, dy);
        this.tx = e.clientX;
        this.ty = e.clientY;
        if (!this.visible) {
          this.x = this.tx;
          this.y = this.ty;
          this.visible = true;
        }
        const now = performance.now();
        if (speed > 26 && now - this.lastWakeAt > 95) {
          this.lastWakeAt = now;
          this.spawnRipple(this.tx, this.ty, 22, 0.36, 0.95);
        }
        const hoverable = e.target.closest('a, button, .mp-card, .mp-btn, .jrn-panel, .ui-btn');
        this.targetRadius = hoverable ? 19 : 10;
      }, { passive: true });

      window.addEventListener('pointerdown', (e) => {
        if (!this.visible) return;
        this.spawnRipple(e.clientX, e.clientY, 44, 0.78, 1.85);
        this.spawnRipple(e.clientX, e.clientY, 26, 0.55, 1.35);
      }, { passive: true });

      document.addEventListener('mouseleave', () => {
        this.visible = false;
      });
    }

    render() {
      if (!this.visible) return;
      this.ctx.clearRect(0, 0, this.w, this.h);

      this.x += (this.tx - this.x) * 0.44;
      this.y += (this.ty - this.y) * 0.44;
      this.radius += (this.targetRadius - this.radius) * 0.26;

      for (let i = this.ripples.length - 1; i >= 0; i--) {
        const rp = this.ripples[i];
        rp.r += rp.speed;
        rp.alpha *= 0.92;
        if (rp.alpha < 0.03 || rp.r > rp.maxR) {
          this.ripples.splice(i, 1);
          continue;
        }
        this.ctx.beginPath();
        this.ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
        this.ctx.strokeStyle = `rgba(255, 255, 255, ${rp.alpha.toFixed(3)})`;
        this.ctx.lineWidth = 1.25;
        this.ctx.stroke();
      }

      // Outer water meniscus ring
      this.ctx.beginPath();
      this.ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
      this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      this.ctx.lineWidth = 1.5;
      this.ctx.stroke();

      // Inner water droplet bead
      this.ctx.beginPath();
      this.ctx.arc(this.x, this.y, 2.6, 0, Math.PI * 2);
      this.ctx.fillStyle = '#FFFFFF';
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

    observeVisibility();

    let resizeTimer = 0;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        state.pools.forEach((p) => p.resize());
        if (state.cursor) state.cursor.resize();
      }, 90);
    }, { passive: true });

    let last = performance.now();
    const tick = (now) => {
      if (!document.hidden) {
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;

        state.pools.forEach((p) => p.step(dt));
        if (state.tray) state.tray.render();
        if (state.cursor) state.cursor.render();
      } else {
        last = now;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  function syncResumeCanvas() {
    const c = document.getElementById('resPhotoCanvas');
    if (!c || !state.tray) return;
    c.width = state.tray.w;
    c.height = state.tray.h;
    const ctx = c.getContext('2d', { alpha: true });
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.drawImage(state.tray.art, 0, 0);
  }

  global.PortfolioFluid = {
    init: initFluid,
    syncResumePhoto: syncResumeCanvas,
    seedCursor(x, y) {
      if (!state.cursor) return;
      state.cursor.x = x;
      state.cursor.y = y;
      state.cursor.tx = x;
      state.cursor.ty = y;
      state.cursor.radius = 7;
      state.cursor.targetRadius = 7;
      state.cursor.trail.forEach((p) => { p.x = x; p.y = y; });
      state.cursor.visible = true;
      state.cursor.render();
    },
    setDark(isDark) {
      state.dark = !!isDark;
      if (state.tray) {
        state.tray.drawArtwork();
        state.tray.render();
      }
      syncResumeCanvas();
      state.pools.forEach((p) => p.render());
    },
    setMotion(enabled) {
      state.motion = !!enabled;
    }
  };
})(window);
