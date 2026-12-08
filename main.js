/**
 * Main Portfolio Controller
 * Smooth inertia scroll, criss-cross roadway SVG, scroll scrub & case study modal.
 */
(function () {
  'use strict';

  const docEl = document.documentElement;
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let motionEnabled = !prefersReduced;

  /* --------------------------------------------------------------------------
     1. THEME TOGGLE WITH VIEW TRANSITIONS RADIAL WIPE
  -------------------------------------------------------------------------- */
  const themeBtn = document.getElementById('themeToggle');
  const savedTheme = localStorage.getItem('sk-theme');

  function applyTheme(dark) {
    docEl.classList.toggle('dark', dark);
    if (themeBtn) themeBtn.setAttribute('aria-pressed', String(dark));
    if (window.PortfolioFluid) window.PortfolioFluid.setDark(dark);
    localStorage.setItem('sk-theme', dark ? 'dark' : 'light');
  }

  if (savedTheme === 'dark') {
    applyTheme(true);
  }

  if (themeBtn) {
    themeBtn.addEventListener('click', () => {
      const nextDark = !docEl.classList.contains('dark');
      const rect = themeBtn.getBoundingClientRect();
      docEl.style.setProperty('--vt-x', `${rect.left + rect.width / 2}px`);
      docEl.style.setProperty('--vt-y', `${rect.top + rect.height / 2}px`);

      if (document.startViewTransition && motionEnabled) {
        document.startViewTransition(() => applyTheme(nextDark));
      } else {
        applyTheme(nextDark);
      }
    });
  }

  /* --------------------------------------------------------------------------
     2. MOTION TOGGLE
  -------------------------------------------------------------------------- */
  const motionBtn = document.getElementById('motionToggle');
  if (motionBtn) {
    motionBtn.setAttribute('aria-pressed', String(motionEnabled));
    motionBtn.addEventListener('click', () => {
      motionEnabled = !motionEnabled;
      motionBtn.setAttribute('aria-pressed', String(motionEnabled));
      docEl.classList.toggle('smooth-scroll', motionEnabled);
      if (window.PortfolioFluid) window.PortfolioFluid.setMotion(motionEnabled);
    });
  }

  /* --------------------------------------------------------------------------
     3. SMOOTH INERTIA SCROLLING (Lenis-style lightweight RAF damper)
  -------------------------------------------------------------------------- */
  const modal = document.getElementById('caseModal');
  let targetY = window.scrollY;
  let currentY = window.scrollY;
  let isAnimatingScroll = false;

  if (motionEnabled) {
    docEl.classList.add('smooth-scroll');
  }

  function maxScrollY() {
    return Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  }

  function stepSmoothScroll() {
    if (!isAnimatingScroll) return;
    const diff = targetY - currentY;
    if (Math.abs(diff) < 0.6) {
      currentY = targetY;
      window.scrollTo(0, Math.round(currentY));
      isAnimatingScroll = false;
      scheduleScrollUpdate();
      return;
    }
    currentY += diff * 0.13;
    window.scrollTo(0, currentY);
    scheduleScrollUpdate();
    requestAnimationFrame(stepSmoothScroll);
  }

  function scrollToTarget(y) {
    targetY = Math.max(0, Math.min(maxScrollY(), y));
    if (!motionEnabled) {
      window.scrollTo(0, targetY);
      currentY = targetY;
      scheduleScrollUpdate();
      return;
    }
    if (!isAnimatingScroll) {
      currentY = window.scrollY;
      isAnimatingScroll = true;
      requestAnimationFrame(stepSmoothScroll);
    }
  }

  window.addEventListener(
    'wheel',
    (e) => {
      if (!motionEnabled || (modal && !modal.hidden) || e.ctrlKey) return;
      if (e.target.closest('.modal-sheet')) return;
      e.preventDefault();
      if (!isAnimatingScroll) {
        currentY = window.scrollY;
        targetY = currentY;
      }
      const multiplier = e.deltaMode === 1 ? 36 : e.deltaMode === 2 ? window.innerHeight : 1;
      scrollToTarget(targetY + e.deltaY * multiplier);
    },
    { passive: false }
  );

  // Sync smooth scroll target if user drags scrollbar or uses keyboard
  window.addEventListener(
    'scroll',
    () => {
      if (!isAnimatingScroll) {
        currentY = window.scrollY;
        targetY = currentY;
      }
      scheduleScrollUpdate();
    },
    { passive: true }
  );

  // Smooth anchor links
  document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener('click', (e) => {
      const id = anchor.getAttribute('href');
      if (!id || id === '#') return;
      const dest = document.querySelector(id);
      if (!dest) return;
      e.preventDefault();
      const top = dest.getBoundingClientRect().top + window.scrollY;
      scrollToTarget(top);
    });
  });

  /* --------------------------------------------------------------------------
     4. HERO ROLE MORPH
  -------------------------------------------------------------------------- */
  const roleLayers = Array.from(document.querySelectorAll('#heroRole .role-layer'));
  let roleIdx = 0;
  if (roleLayers.length > 1) {
    setInterval(() => {
      if (!motionEnabled) return;
      roleLayers[roleIdx].classList.remove('is-active');
      roleIdx = (roleIdx + 1) % roleLayers.length;
      roleLayers[roleIdx].classList.add('is-active');
    }, 4200);
  }

  /* --------------------------------------------------------------------------
     5. INTRO WORD-BY-WORD SCROLL SCRUB
  -------------------------------------------------------------------------- */
  const introEl = document.getElementById('intro');
  const stmtEl = document.getElementById('introStatement');
  const progEl = document.getElementById('introProgress');
  let wordSpans = [];

  if (stmtEl) {
    const raw = stmtEl.getAttribute('data-text') || stmtEl.textContent || '';
    const words = raw.trim().split(/\s+/);
    stmtEl.innerHTML = words.map((w) => `<span class="w">${w}</span>`).join(' ');
    wordSpans = Array.from(stmtEl.querySelectorAll('.w'));
  }

  /* --------------------------------------------------------------------------
     6. CRISS-CROSS MONOCHROME ROADWAY GENERATOR (2023 – 2027+)
  -------------------------------------------------------------------------- */
  const roadwayStage = document.getElementById('roadwayStage');
  const roadwaySvg = document.getElementById('roadwaySvg');
  const roadAsphalt = document.getElementById('roadAsphalt');
  const roadEdges = document.getElementById('roadEdges');
  const roadDashes = document.getElementById('roadDashes');
  const roadProgress = document.getElementById('roadProgress');
  const roadFuture = document.getElementById('roadFuture');
  const roadStops = Array.from(document.querySelectorAll('.road-stop'));
  let roadPathLength = 0;

  function buildRoadwayPath() {
    if (!roadwayStage || !roadwaySvg || !roadStops.length) return;
    const stageRect = roadwayStage.getBoundingClientRect();
    const w = stageRect.width;
    const h = stageRect.height;
    roadwaySvg.setAttribute('viewBox', `0 0 ${w} ${h}`);

    const isMobile = window.innerWidth <= 960;
    const pts = roadStops.map((stop, idx) => {
      const node = stop.querySelector('.road-node');
      const r = (node || stop).getBoundingClientRect();
      let x = r.left - stageRect.left + r.width / 2;
      const y = r.top - stageRect.top + r.height / 2;

      // Subtle criss-cross lateral sway on desktop while passing cleanly through nodes
      if (!isMobile && idx < roadStops.length - 1) {
        const offset = stop.classList.contains('is-left') ? -54 : 54;
        if (node) node.style.transform = `translateX(${offset}px)`;
        x += offset;
      } else if (node) {
        node.style.transform = '';
      }
      return { x, y };
    });

    // Main completed roadway path: 2023 -> 2024 -> 2025 -> 2026
    const mainEnd = Math.max(1, pts.length - 1);
    let mainD = `M ${pts[0].x.toFixed(1)} ${Math.max(0, pts[0].y - 36).toFixed(1)} L ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;

    for (let i = 0; i < mainEnd - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const midY = (a.y + b.y) / 2;
      // Wide criss-cross S-curve sweep
      const swing = isMobile ? 0 : (i % 2 === 0 ? -95 : 95);
      mainD += ` C ${(a.x + swing).toFixed(1)} ${midY.toFixed(1)}, ${(b.x - swing).toFixed(1)} ${midY.toFixed(1)}, ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
    }

    // Continuing horizon path: 2026 -> 2027 -> open forward road
    const lastMain = pts[mainEnd - 1];
    const horizon = pts[pts.length - 1];
    const hMidY = (lastMain.y + horizon.y) / 2;
    const futureD = `M ${lastMain.x.toFixed(1)} ${lastMain.y.toFixed(1)} C ${lastMain.x.toFixed(1)} ${hMidY.toFixed(1)}, ${horizon.x.toFixed(1)} ${hMidY.toFixed(1)}, ${horizon.x.toFixed(1)} ${horizon.y.toFixed(1)} L ${horizon.x.toFixed(1)} ${(horizon.y + 84).toFixed(1)}`;

    [roadAsphalt, roadEdges, roadDashes, roadProgress].forEach((el) => {
      if (el) el.setAttribute('d', mainD);
    });
    if (roadFuture) roadFuture.setAttribute('d', futureD);

    if (roadProgress) {
      roadPathLength = roadProgress.getTotalLength();
      roadProgress.style.strokeDasharray = `${roadPathLength}`;
      updateRoadProgress();
    }
  }

  function updateRoadProgress() {
    if (!roadwayStage || !roadProgress || !roadPathLength) return;
    const rect = roadwayStage.getBoundingClientRect();
    const vh = window.innerHeight || 900;
    const progress = Math.max(0, Math.min(1, (vh * 0.72 - rect.top) / Math.max(1, rect.height * 0.78)));
    roadProgress.style.strokeDashoffset = `${(roadPathLength * (1 - progress)).toFixed(1)}`;
  }

  // Reveal milestone banners as they enter viewport
  if ('IntersectionObserver' in window && roadStops.length) {
    const roadIo = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) entry.target.classList.add('is-in');
        });
      },
      { threshold: 0.18, rootMargin: '0px 0px -6% 0px' }
    );
    roadStops.forEach((s) => roadIo.observe(s));
  } else {
    roadStops.forEach((s) => s.classList.add('is-in'));
  }

  /* --------------------------------------------------------------------------
     7. UNIFIED SCROLL UPDATES (Dock, Intro Scrub, About Parallax, Roadway)
  -------------------------------------------------------------------------- */
  const dock = document.getElementById('dock');
  const dockToggle = document.getElementById('dockToggle');
  const heroSection = document.getElementById('top');
  const aboutStage = document.getElementById('aboutStage');

  if (dockToggle && dock) {
    dockToggle.addEventListener('click', () => {
      const open = dock.classList.toggle('is-open');
      dockToggle.setAttribute('aria-expanded', String(open));
    });
    dock.querySelectorAll('a').forEach((a) => {
      a.addEventListener('click', () => {
        dock.classList.remove('is-open');
        dockToggle.setAttribute('aria-expanded', 'false');
      });
    });
  }

  let lastScrollY = window.scrollY;
  let scrollBoost = 0;
  let scrollRafPending = false;

  function scheduleScrollUpdate() {
    if (scrollRafPending) return;
    scrollRafPending = true;
    requestAnimationFrame(() => {
      scrollRafPending = false;
      updateOnScroll();
    });
  }

  function updateOnScroll() {
    const sy = window.scrollY;
    const vh = window.innerHeight || 900;

    if (dock && heroSection) {
      const heroBottom = heroSection.offsetTop + heroSection.offsetHeight * 0.65;
      dock.classList.toggle('is-visible', sy > heroBottom || window.innerWidth <= 680);
    }

    if (introEl && wordSpans.length && progEl) {
      const start = introEl.offsetTop;
      const span = Math.max(1, introEl.offsetHeight - vh);
      const p = Math.max(0, Math.min(1, (sy - start) / span));
      progEl.style.transform = `scaleX(${p.toFixed(4)})`;

      const litCount = Math.floor(p * (wordSpans.length + 1));
      for (let i = 0; i < wordSpans.length; i++) {
        wordSpans[i].classList.toggle('is-lit', i < litCount);
      }
    }

    if (aboutStage) {
      const rect = aboutStage.getBoundingClientRect();
      const centerNorm = (rect.top + rect.height / 2 - vh / 2) / vh;
      const clamped = Math.max(-1.2, Math.min(1.2, centerNorm));
      aboutStage.style.setProperty('--s', clamped.toFixed(3));
    }

    updateRoadProgress();

    scrollBoost = Math.min(14, Math.abs(sy - lastScrollY) * 0.32);
    lastScrollY = sy;
  }

  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      buildRoadwayPath();
      updateOnScroll();
    }, 80);
  }, { passive: true });

  window.addEventListener('load', () => {
    buildRoadwayPath();
    updateOnScroll();
  });
  buildRoadwayPath();
  updateOnScroll();

  /* --------------------------------------------------------------------------
     8. VELOCITY-DRIVEN MARQUEE BAND (Viewport culled)
  -------------------------------------------------------------------------- */
  const bandSec = document.querySelector('.band');
  const marqueeTrack = document.getElementById('marqueeTrack');
  let marqueeX = 0;
  let marqueeInView = true;

  if ('IntersectionObserver' in window && bandSec) {
    new IntersectionObserver(
      (entries) => { marqueeInView = entries[0].isIntersecting; },
      { rootMargin: '180px 0px' }
    ).observe(bandSec);
  }

  function animateMarquee() {
    if (marqueeTrack && marqueeInView && !document.hidden) {
      const firstGroup = marqueeTrack.querySelector('.band-group');
      const groupWidth = firstGroup ? firstGroup.getBoundingClientRect().width : 0;
      if (motionEnabled && groupWidth > 0) {
        marqueeX -= 0.7 + scrollBoost;
        scrollBoost *= 0.92;
        if (Math.abs(marqueeX) >= groupWidth) {
          marqueeX += groupWidth;
        }
        marqueeTrack.style.transform = `translate3d(${marqueeX.toFixed(2)}px, 0, 0)`;
      }
    }
    requestAnimationFrame(animateMarquee);
  }
  requestAnimationFrame(animateMarquee);

  /* --------------------------------------------------------------------------
     9. PROJECT FILTERS & RESUMEFORGE 3-SCREEN SWITCHER
  -------------------------------------------------------------------------- */
  const filterBtns = Array.from(document.querySelectorAll('.w-filter'));
  const workCards = Array.from(document.querySelectorAll('.w-card'));

  filterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const filter = btn.getAttribute('data-filter');
      filterBtns.forEach((b) => {
        const active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', String(active));
      });

      workCards.forEach((card) => {
        const tags = (card.getAttribute('data-tags') || '').split(/\s+/);
        const match = filter === 'all' || tags.includes(filter);
        card.classList.toggle('is-hidden', !match);
      });
      setTimeout(buildRoadwayPath, 50);
    });
  });

  const rfMainImg = document.getElementById('rfMainImg');
  const rfMainBadge = document.getElementById('rfMainBadge');
  const rfThumbs = Array.from(document.querySelectorAll('.w-thumb'));

  rfThumbs.forEach((thumb) => {
    thumb.addEventListener('click', () => {
      rfThumbs.forEach((t) => t.classList.remove('is-active'));
      thumb.classList.add('is-active');
      if (rfMainImg) {
        rfMainImg.src = thumb.getAttribute('data-src');
        rfMainImg.alt = thumb.getAttribute('data-alt') || '';
      }
      if (rfMainBadge) {
        rfMainBadge.textContent = thumb.getAttribute('data-caption') || '';
      }
    });
  });

  /* --------------------------------------------------------------------------
     10. FOOTER LETTER ROLL WAVE
  -------------------------------------------------------------------------- */
  const footTitle = document.getElementById('footTitle');
  if (footTitle) {
    footTitle.querySelectorAll('.roll-line').forEach((line) => {
      const text = line.textContent;
      line.innerHTML = Array.from(text)
        .map((ch, i) =>
          ch === ' '
            ? ' '
            : `<span class="roll-char" style="transition-delay:${i * 22}ms">${ch}</span>`
        )
        .join('');
    });
  }

  /* --------------------------------------------------------------------------
     11. ONE-CLICK COPY BUTTONS
  -------------------------------------------------------------------------- */
  document.querySelectorAll('.js-copy').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const val = btn.getAttribute('data-copy');
      if (!val) return;
      try {
        await navigator.clipboard.writeText(val);
      } catch {
        const ta = document.createElement('textarea');
        ta.value = val;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      const prev = btn.textContent;
      btn.textContent = 'COPIED ✓';
      setTimeout(() => {
        btn.textContent = prev;
      }, 1800);
    });
  });

  /* --------------------------------------------------------------------------
     12. PROJECT CASE STUDY MODAL
  -------------------------------------------------------------------------- */
  const CASES = {
    moviemate: {
      index: '01 / SELECTED PROJECT',
      title: 'Movie-Mate',
      meta: 'Full-Stack Web Application · Orvionar Tech Internship (06/2026 – 08/2026)',
      objective:
        'To develop a user-friendly platform where users can explore movies, submit ratings and reviews, and discover movies based on community feedback.',
      application: [
        'Enables users to write reviews, and provide ratings based on their viewing experience.',
        'Calculates average movie ratings and supports search and filtering for easier movie discovery.',
        'Provides recommendations based on ratings and user preferences to help users discover relevant movies.'
      ],
      stack: ['HTML', 'CSS', 'JavaScript', 'React JS', 'Python', 'MySQL', 'REST API', 'Git & GitHub', 'Render & Vercel'],
      screens: [
        {
          src: 'moviemate-admin.jpg',
          caption: 'Admin Dashboard — User Management, Role Promotion (USER / ADMIN) & App Statistics (Total Users, Movies, Reviews)'
        }
      ]
    },
    resumeforge: {
      index: '02 / SELECTED PROJECT',
      title: 'ResumeForge',
      meta: 'Full-Stack Web Application · Flask, PostgreSQL (Neon), ReportLab & TF-IDF',
      objective:
        'ResumeForge is a full-stack web application that helps students and freshers build professional resumes and tailor them to specific job descriptions. It generates a clean PDF and gives a transparent match score showing which skills align with a role and which are missing.',
      application: [
        'Creates and saves multiple resume versions, so users can tailor each one for a different role.',
        'Provides a live preview and downloadable PDF of the resume.',
        'Compares a resume with a pasted job description, showing a match score, matched and missing skills, and improvement suggestions.',
        'Stores user accounts and resume data in a relational database, with secure password hashing.'
      ],
      stack: ['Flask', 'PostgreSQL (Neon)', 'JavaScript', 'ReportLab', 'TF-IDF', 'Render', 'Git & GitHub'],
      screens: [
        {
          src: 'resumeforge-hero.jpg',
          caption: '01 / Landing & Live Resume Builder — Real-time ATS-ready preview with instant formatting'
        },
        {
          src: 'resumeforge-ats.jpg',
          caption: '02 / ATS Screening & Optimizer — Transparent TF-IDF match score, skill coverage, matched & missing skills, and actionable suggestions'
        },
        {
          src: 'resumeforge-cv.jpg',
          caption: '03 / Curriculum Vitae (CV) Templates — Academic CV, Executive CV, and Research & Technical CV layouts'
        }
      ]
    }
  };

  const modalBody = document.getElementById('modalBody');
  const modalIndex = document.getElementById('modalIndex');
  const modalClose = document.getElementById('modalClose');
  const modalBackdrop = document.getElementById('modalBackdrop');

  function openCase(key) {
    const data = CASES[key];
    if (!data || !modal || !modalBody) return;

    modalIndex.textContent = data.index;
    modalBody.innerHTML = `
      <h2 id="modalTitle">${data.title}</h2>
      <p class="modal-meta">${data.meta}</p>
      <p class="w-desc"><b>Objective:</b> ${data.objective}</p>
      <p class="w-desc"><b>Application:</b></p>
      <ul class="w-bullets">
        ${data.application.map((item) => `<li>${item}</li>`).join('')}
      </ul>
      <div class="w-tech" style="margin-bottom: 24px;">
        ${data.stack.map((t) => `<span>${t}</span>`).join('')}
      </div>
      <div class="modal-screens">
        ${data.screens
          .map(
            (s) => `
          <figure class="modal-fig">
            <img src="${s.src}" alt="${s.caption}" />
            <figcaption>${s.caption}</figcaption>
          </figure>`
          )
          .join('')}
      </div>
    `;

    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    modalClose.focus();
  }

  function closeCase() {
    if (!modal) return;
    modal.hidden = true;
    document.body.style.overflow = '';
  }

  document.querySelectorAll('.js-open-case').forEach((btn) => {
    btn.addEventListener('click', () => openCase(btn.getAttribute('data-case')));
  });

  if (modalClose) modalClose.addEventListener('click', closeCase);
  if (modalBackdrop) modalBackdrop.addEventListener('click', closeCase);
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modal && !modal.hidden) closeCase();
  });

  /* --------------------------------------------------------------------------
     13. BOOT FLUID SIMULATIONS
  -------------------------------------------------------------------------- */
  if (window.PortfolioFluid) {
    window.PortfolioFluid.init();
    if (savedTheme === 'dark') {
      window.PortfolioFluid.setDark(true);
    }
  }
})();
