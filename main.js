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
     0. PRELOADER: BLACK SCREEN -> TRANSFORMS INTO PORTFOLIO CURSOR
  -------------------------------------------------------------------------- */
  const preloader = document.getElementById('preloader');
  const preloaderCount = document.getElementById('preloaderCount');
  let preX = window.innerWidth / 2;
  let preY = window.innerHeight / 2;
  let pointerMovedDuringIntro = false;

  const trackIntroPointer = (e) => {
    if (e.pointerType === 'touch') return;
    preX = e.clientX;
    preY = e.clientY;
    pointerMovedDuringIntro = true;
  };
  const trackIntroTouch = (e) => {
    const t = e.touches && e.touches[0];
    if (!t) return;
    preX = t.clientX;
    preY = t.clientY;
  };
  window.addEventListener('pointermove', trackIntroPointer, { passive: true });
  window.addEventListener('mousemove', trackIntroPointer, { passive: true });
  window.addEventListener('touchstart', trackIntroTouch, { passive: true });

  function finishPreloader() {
    if (!preloader) {
      docEl.classList.remove('is-preloading');
      return;
    }
    docEl.style.setProperty('--pre-x', `${preX}px`);
    docEl.style.setProperty('--pre-y', `${preY}px`);
    docEl.style.setProperty('--pre-end', pointerMovedDuringIntro ? '7px' : '0px');

    if (prefersReduced) {
      docEl.classList.remove('is-preloading');
      preloader.classList.add('is-done');
      setTimeout(() => { preloader.style.display = 'none'; }, 280);
      window.removeEventListener('pointermove', trackIntroPointer);
      window.removeEventListener('mousemove', trackIntroPointer);
      window.removeEventListener('touchstart', trackIntroTouch);
      return;
    }

    // Trigger circular black-curtain collapse down to the live cursor (or 0px if idle)
    requestAnimationFrame(() => {
      preloader.classList.add('is-collapsing');
      docEl.classList.remove('is-preloading');
    });

    // At the exact collapse end, hand off to live #inkCursor only if pointer was tracked
    setTimeout(() => {
      if (window.PortfolioFluid && window.PortfolioFluid.seedCursor) {
        window.PortfolioFluid.seedCursor(preX, preY, pointerMovedDuringIntro);
      }
      preloader.classList.add('is-done');
      window.removeEventListener('pointermove', trackIntroPointer);
      window.removeEventListener('mousemove', trackIntroPointer);
      window.removeEventListener('touchstart', trackIntroTouch);
      setTimeout(() => { preloader.style.display = 'none'; }, 280);
    }, 1030);
  }

  if (preloader && preloaderCount) {
    if (prefersReduced) {
      preloaderCount.textContent = '100';
      finishPreloader();
    } else {
      const start = performance.now();
      const countDur = 520;
      const tickCount = (now) => {
        const p = Math.min(1, (now - start) / countDur);
        const eased = 1 - Math.pow(1 - p, 2);
        preloaderCount.textContent = String(Math.round(eased * 100)).padStart(2, '0');
        if (p < 1) {
          requestAnimationFrame(tickCount);
        } else {
          setTimeout(finishPreloader, 110);
        }
      };
      requestAnimationFrame(tickCount);
    }
  } else {
    docEl.classList.remove('is-preloading');
  }

  /* --------------------------------------------------------------------------
     1. THEME TOGGLE WITH VIEW TRANSITIONS RADIAL WIPE
  -------------------------------------------------------------------------- */
  const themeBtn = document.getElementById('themeToggle');
  const savedTheme = localStorage.getItem('sk-theme');

  const themeMeta = document.querySelector('meta[name="theme-color"]');

  function applyTheme(dark) {
    docEl.classList.toggle('dark', dark);
    if (themeBtn) themeBtn.setAttribute('aria-pressed', String(dark));
    if (themeMeta) themeMeta.setAttribute('content', dark ? '#0F0F11' : '#E9E9E6');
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
        document.startViewTransition(() => {
          applyTheme(nextDark);
          if (mpCharStates) mpCharStates.fill(-1);
          updateMotionpath();
        });
      } else {
        applyTheme(nextDark);
        if (mpCharStates) mpCharStates.fill(-1);
        updateMotionpath();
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
    if (Math.abs(diff) < 0.25) {
      currentY = targetY;
      window.scrollTo(0, Math.round(currentY));
      isAnimatingScroll = false;
      scheduleScrollUpdate();
      return;
    }
    currentY += diff * 0.095;
    window.scrollTo(0, currentY);
    scheduleScrollUpdate();
    requestAnimationFrame(stepSmoothScroll);
  }

  function scrollToTarget(y) {
    if (docEl.classList.contains('is-preloading')) return;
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

  const resumeModal = document.getElementById('resumeModal');

  window.addEventListener(
    'wheel',
    (e) => {
      if (docEl.classList.contains('is-preloading')) {
        e.preventDefault();
        return;
      }
      if (resumeModal && !resumeModal.hidden) return;
      if (!motionEnabled || e.ctrlKey) return;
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

  // Smooth keyboard scrolling (ArrowUp / ArrowDown / PageUp / PageDown / Space)
  window.addEventListener('keydown', (e) => {
    if (!motionEnabled || docEl.classList.contains('is-preloading')) return;
    if (resumeModal && !resumeModal.hidden) return;
    if (e.target.closest('input, textarea, select, [tabindex="0"]')) return;
    let delta = 0;
    if (e.key === 'ArrowDown') delta = 120;
    else if (e.key === 'ArrowUp') delta = -120;
    else if (e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey)) delta = window.innerHeight * 0.82;
    else if (e.key === 'PageUp' || (e.key === ' ' && e.shiftKey)) delta = -window.innerHeight * 0.82;
    else return;
    e.preventDefault();
    if (!isAnimatingScroll) {
      currentY = window.scrollY;
      targetY = currentY;
    }
    scrollToTarget(targetY + delta);
  });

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
     6. SELECTED WORK MOTIONPATH & GRADIENT WAVE (May Prosperi style)
  -------------------------------------------------------------------------- */
  const workSec = document.getElementById('work');
  const mpWaveTitle = document.getElementById('mpWaveTitle');
  const mpSvg = document.getElementById('mpSvg');
  const mpCurvePath = document.getElementById('mpCurvePath');
  const mpCards = Array.from(document.querySelectorAll('#mpCards .mp-card'));
  const mpAction = document.getElementById('mpAction');
  const mpBtnText = document.querySelector('#mpBtn .mp-btn-text');
  let mpChars = [];
  let mpCharStates = null;
  let mpTotalLen = 0;
  let mpCardDims = [];
  let mpActionShown = null;

  if (mpWaveTitle) {
    const raw = (mpWaveTitle.textContent || '').trim();
    const words = raw.split(/\s+/);
    mpWaveTitle.innerHTML = words
      .map(
        (word) =>
          `<span class="mp-word" aria-hidden="true">${Array.from(word)
            .map((ch) => `<span class="mp-ch">${ch}</span>`)
            .join('')}</span>`
      )
      .join(' ');
    mpChars = Array.from(mpWaveTitle.querySelectorAll('.mp-ch'));
    mpCharStates = new Int8Array(mpChars.length);
    mpCharStates.fill(-1);
  }

  if (mpBtnText) {
    const text = mpBtnText.getAttribute('data-split-text') || mpBtnText.textContent || '';
    mpBtnText.innerHTML = Array.from(text)
      .map((ch, i) =>
        ch === ' '
          ? `<span class="mp-split-char" style="--char:${i}">&nbsp;</span>`
          : `<span class="mp-split-char" style="--char:${i}">${ch}</span>`
      )
      .join('');
  }

  if (mpCurvePath) {
    mpTotalLen = mpCurvePath.getTotalLength();
  }

  let layoutCache = {
    vw: window.innerWidth,
    vh: window.innerHeight || 900,
    heroBottom: 600,
    introStart: 0,
    introSpan: 1,
    workSpan: 1
  };

  function refreshLayoutCache() {
    const vh = window.innerHeight || 900;
    const vw = window.innerWidth;
    layoutCache = {
      vw,
      vh,
      heroBottom: heroSection ? heroSection.offsetTop + heroSection.offsetHeight * 0.65 : vh * 0.65,
      introStart: introEl ? introEl.offsetTop : 0,
      introSpan: introEl ? Math.max(1, introEl.offsetHeight - vh) : 1,
      workSpan: workSec ? Math.max(1, workSec.offsetHeight - vh) : 1
    };
    mpCardDims = mpCards.map((card) => ({
      w: card.offsetWidth || 260,
      h: card.offsetHeight || 195
    }));
    if (mpSvg) {
      mpSvg.setAttribute('preserveAspectRatio', vw <= 680 ? 'none' : 'xMidYMid meet');
    }
    if (mpCharStates) mpCharStates.fill(-1);
  }

  function updateMotionpath() {
    if (!workSec) return;
    const vh = layoutCache.vh;
    const isMobile = layoutCache.vw <= 680;
    const rect = workSec.getBoundingClientRect();
    const dark = docEl.classList.contains('dark');

    // 1. Gradient Wave Sweep across split title characters (state-diffed to prevent DOM thrash)
    if (mpChars.length) {
      const waveStart = vh * 0.92;
      const waveEnd = vh * 0.25;
      const wp = Math.max(0, Math.min(1, (waveStart - rect.top) / Math.max(1, waveStart - waveEnd + vh * 0.65)));
      const head = wp * (mpChars.length + 10) - 4;
      const dimCol = dark ? 'rgba(233, 233, 230, 0.2)' : 'rgba(17, 17, 17, 0.2)';
      const crestCol = dark ? '#D4845E' : '#8C4A32';
      const litCol = dark ? '#E9E9E6' : '#111111';

      for (let i = 0; i < mpChars.length; i++) {
        const dist = head - i;
        const band = dist <= 0 ? 0 : dist < 6 ? 1 : 2;
        if (mpCharStates[i] !== band) {
          mpCharStates[i] = band;
          mpChars[i].style.color = band === 0 ? dimCol : band === 1 ? crestCol : litCol;
        }
      }
    }

    // 2. Curved Motionpath travel on both desktop & mobile viewports (zero interleaved reads/writes)
    const p = Math.max(0, Math.min(1, -rect.top / layoutCache.workSpan));
    const shownStr = p >= 0.68 ? 'true' : 'false';
    if (mpAction && mpActionShown !== shownStr) {
      mpActionShown = shownStr;
      mpAction.setAttribute('data-shown', shownStr);
    }

    if (!mpCurvePath || !mpSvg || !mpTotalLen) return;

    const svgRect = mpSvg.getBoundingClientRect();
    const visualRect = mpSvg.parentElement.getBoundingClientRect();
    const scaleX = svgRect.width / 1366;
    const scaleY = svgRect.height / 603;
    const offX = svgRect.left - visualRect.left;
    const offY = svgRect.top - visualRect.top;

    const frames = [];
    for (let idx = 0; idx < mpCards.length; idx++) {
      const tRaw = p * 1.45 - idx * 0.22;
      if (tRaw < -0.15 || tRaw > 1.15) {
        frames.push(null);
        continue;
      }
      const t = Math.max(0, Math.min(1, tRaw));
      const pt = mpCurvePath.getPointAtLength(t * mpTotalLen);
      const ptAhead = mpCurvePath.getPointAtLength(Math.min(1, t + 0.015) * mpTotalLen);
      const dim = mpCardDims[idx] || { w: 260, h: 195 };
      const cw = dim.w;
      const ch = dim.h;
      const rawX = offX + pt.x * scaleX - cw / 2;
      const rawY = offY + pt.y * scaleY - ch / 2;

      const focus = 1 - Math.min(1, Math.abs(t - 0.48) / 0.52);
      const centerX = (visualRect.width - cw) / 2;
      const centerPull = isMobile ? Math.pow(focus, 1.35) * 0.36 : 0;
      const x = isMobile
        ? Math.max(10, Math.min(visualRect.width - cw - 10, rawX * (1 - centerPull) + centerX * centerPull))
        : rawX;
      const y = isMobile
        ? Math.max(66, Math.min(vh - ch - 70, rawY))
        : rawY;

      const sc = isMobile ? 0.78 + focus * 0.24 : 0.72 + focus * 0.32;
      const op = Math.min(1, Math.max(0, (1 - Math.abs(t - 0.5) * 2.05) * 1.35));
      const blur = isMobile ? 0 : Math.max(0, (1 - focus) * 6.5);

      const deltaFromCenter = t - 0.48;
      const turnY = -deltaFromCenter * (isMobile ? 32 : 38);
      const bankZ = Math.max(-8, Math.min(8, (ptAhead.y - pt.y) * 0.18));

      frames.push({ x, y, sc, op, blur, turnY, bankZ, z: Math.round(focus * 10) + 1 });
    }

    for (let idx = 0; idx < mpCards.length; idx++) {
      const card = mpCards[idx];
      const f = frames[idx];
      if (!f) {
        card.style.opacity = '0';
        card.style.transform = 'translate3d(-9999px, 0, 0)';
        continue;
      }
      card.style.opacity = f.op.toFixed(3);
      card.style.zIndex = String(f.z);
      card.style.filter = f.blur > 0.2 ? `blur(${f.blur.toFixed(2)}px)` : 'none';
      card.style.transform = `translate3d(${f.x.toFixed(1)}px, ${f.y.toFixed(1)}px, 0) rotateY(${f.turnY.toFixed(2)}deg) rotateZ(${f.bankZ.toFixed(2)}deg) scale(${f.sc.toFixed(3)})`;
    }
  }

  /* --------------------------------------------------------------------------
     7. UNIFIED SCROLL UPDATES (Dock, Intro Scrub, Motionpath, About Parallax)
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
    const vh = layoutCache.vh;

    if (dock && heroSection) {
      dock.classList.toggle('is-visible', sy > layoutCache.heroBottom || layoutCache.vw <= 680);
    }

    if (introEl && wordSpans.length && progEl) {
      const p = Math.max(0, Math.min(1, (sy - layoutCache.introStart) / layoutCache.introSpan));
      progEl.style.transform = `scaleX(${p.toFixed(4)})`;

      const litCount = Math.floor(p * (wordSpans.length + 1));
      for (let i = 0; i < wordSpans.length; i++) {
        wordSpans[i].classList.toggle('is-lit', i < litCount);
      }
    }

    updateMotionpath();

    if (aboutStage) {
      const rect = aboutStage.getBoundingClientRect();
      const centerNorm = (rect.top + rect.height / 2 - vh / 2) / vh;
      const clamped = Math.max(-1.2, Math.min(1.2, centerNorm));
      aboutStage.style.setProperty('--s', clamped.toFixed(3));
    }

    scrollBoost = Math.min(14, Math.abs(sy - lastScrollY) * 0.32);
    lastScrollY = sy;
  }

  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      refreshLayoutCache();
      updateOnScroll();
    }, 80);
  }, { passive: true });

  window.addEventListener('load', () => {
    refreshLayoutCache();
    updateOnScroll();
  });
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      refreshLayoutCache();
      updateOnScroll();
    });
  }
  refreshLayoutCache();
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
     9. JOURNEY 3D CAROUSEL & ODOMETERS (Reva Prasetya @work method)
  -------------------------------------------------------------------------- */
  const MILESTONES = [
    {
      giant: 'GRADE 12 CS',
      tag: 'EDUCATION · MILE 01',
      period: '06/2023 – 05/2024',
      title: 'Grade: 12 — Computer Science',
      org: 'St. Little Flower Matriculation Higher Secondary School, Tiruchirappalli',
      bullets: [
        'Stream: <strong>Computer Science</strong> — built core programming and logical problem-solving foundations.',
        'Percentage achieved: <strong>76%</strong> across Higher Secondary examinations.'
      ],
      category: 'EDUCATION · FOUNDATION',
      desc: 'Completed Grade 12 (Computer Science stream) at St. Little Flower Matriculation Higher Secondary School, Tiruchirappalli.',
      stat1: '76%',
      cap1: 'Grade 12 Percentage',
      stat2: '2023',
      cap2: '06/2023 – 05/2024'
    },
    {
      giant: 'B.SC. COMP SCI',
      tag: 'EDUCATION · MILE 02',
      period: '06/2024 – 05/2027',
      title: 'B. Sc. Computer Science',
      org: 'St. Joseph’s College (Autonomous), Tiruchirappalli',
      bullets: [
        'Current standing: <strong>III B. Sc. Computer Science</strong> with <strong>CGPA: 7.36 / 10</strong>.',
        'Relevant Coursework: <strong>Python, Java, DBMS, Web Application Development</strong>.'
      ],
      category: 'EDUCATION · UNDERGRADUATE',
      desc: 'Pursuing B. Sc. Computer Science at St. Joseph’s College (Autonomous), Tiruchirappalli with hands-on DBMS and web coursework.',
      stat1: '7.36',
      cap1: 'CGPA / 10 Scale',
      stat2: '2024',
      cap2: '06/2024 – 05/2027'
    },
    {
      giant: 'ACHIEVEMENTS',
      tag: 'LEADERSHIP & BUILDS · MILE 03',
      period: '2024 – 2026',
      title: 'Full-Stack Builds, Team Leadership & Seminars',
      org: 'Academic & Self-Driven Projects',
      bullets: [
        '<strong>Project Team Member</strong> – Full Stack Development Projects & technical <strong>Seminar Participant</strong>.',
        'Developed & deployed <strong>Movie-Mate & ResumeForge</strong> using React, Python, MySQL, PostgreSQL, Git & Render.'
      ],
      category: 'ACHIEVEMENTS & LEADERSHIP',
      desc: 'Completed programming certifications, collaborated on full-stack teams, attended tech seminars, and deployed Movie-Mate & ResumeForge.',
      stat1: '02',
      cap1: 'Full-Stack Apps Deployed',
      stat2: '2025',
      cap2: 'Team & Seminar Milestones'
    },
    {
      giant: 'ORVIONAR TECH',
      tag: 'EXPERIENCE & CERT · MILE 04',
      period: '06/2026 – 08/2026',
      title: 'Full-Stack Development Intern',
      org: 'Orvionar Tech · Full Stack Development Certification (2026)',
      bullets: [
        'Developed <strong>Movie-Mate</strong> using HTML, CSS, JavaScript, React JS, Python, MySQL & REST APIs.',
        'Managed source code with <strong>Git & GitHub</strong>, deployed on <strong>Render & Vercel</strong> with debugging & testing.'
      ],
      category: 'PROFESSIONAL EXPERIENCE',
      desc: 'Completed Full-Stack Development Internship and Certification at Orvionar Tech, shipping Movie-Mate end-to-end.',
      stat1: '2026',
      cap1: 'Orvionar Tech Internship',
      stat2: '06-08',
      cap2: 'Full Stack Certification'
    },
    {
      giant: '2027 & BEYOND',
      tag: 'HORIZON · CONTINUING',
      period: '05/2027 → ONWARD',
      title: 'B. Sc. Graduation & Full-Stack Roles',
      org: 'Target Role: Full-Stack Developer · Trichy & Chennai',
      bullets: [
        'Completing B. Sc. Computer Science in <strong>05/2027</strong> as the engineering journey continues forward.',
        'Available for <strong>Live / Remote / Hybrid</strong> roles across <strong>Trichy & Chennai</strong> (English, Tamil).'
      ],
      category: 'CONTINUING HORIZON · 2027 →',
      desc: 'Continuing the journey toward 2027 graduation — ready to contribute to full-stack web teams in Live, Remote, or Hybrid setups.',
      stat1: '2027',
      cap1: 'Journey Continues',
      stat2: '05',
      cap2: 'B. Sc. CS Completion Month'
    }
  ];

  const jrnCarousel = document.getElementById('jrnCarousel');
  const jrnPanels = Array.from(document.querySelectorAll('#jrnPanels .jrn-panel'));
  const jrnCursor = document.getElementById('jrnCursor');
  const jrnGiantTitle = document.getElementById('jrnGiantTitle');
  const jrnCounterOdo = document.getElementById('jrnCounterOdo');
  const jrnInfoStack = document.getElementById('jrnInfoStack');
  const jrnCategory = document.getElementById('jrnCategory');
  const jrnDesc = document.getElementById('jrnDesc');
  const jrnStat1 = document.getElementById('jrnStat1');
  const jrnCap1 = document.getElementById('jrnCap1');
  const jrnStat2 = document.getElementById('jrnStat2');
  const jrnCap2 = document.getElementById('jrnCap2');
  const jrnNextBtn = document.getElementById('jrnNextBtn');
  const jrnPrevBtn = document.getElementById('jrnPrevBtn');

  let activeIdx = 0;

  function renderOdometer(el, valStr) {
    if (!el) return;
    const str = String(valStr);
    el.innerHTML = Array.from(str)
      .map((ch) => {
        if (ch >= '0' && ch <= '9') {
          const digit = Number(ch);
          return `<span class="odo-mask"><span class="odo-roller" style="transform:translateY(-${digit * 10}%)">${'0123456789'
            .split('')
            .map((d) => `<span>${d}</span>`)
            .join('')}</span></span>`;
        }
        return `<span>${ch}</span>`;
      })
      .join('');
  }

  function renderTitleMasked(text) {
    if (!jrnGiantTitle) return;
    jrnGiantTitle.innerHTML = Array.from(text)
      .map((ch, i) =>
        ch === ' '
          ? '<span class="jrn-char-mask">&nbsp;</span>'
          : `<span class="jrn-char-mask"><span class="jrn-char" style="transform:translateY(100%);transition-delay:${i * 18}ms">${ch}</span></span>`
      )
      .join('');
    requestAnimationFrame(() => {
      jrnGiantTitle.querySelectorAll('.jrn-char').forEach((c) => {
        c.style.transform = 'translateY(0%)';
      });
    });
  }

  function fillPanel(panelEl, data) {
    panelEl.innerHTML = `
      <div class="jrn-panel-top">
        <span>${data.tag}</span>
        <span>${data.period}</span>
      </div>
      <div>
        <h4>${data.title}</h4>
        <p class="jrn-panel-org">${data.org}</p>
        <ul class="jrn-panel-list">
          ${data.bullets.map((b) => `<li>${b}</li>`).join('')}
        </ul>
      </div>
    `;
  }

  const jrnPanelsWrap = document.getElementById('jrnPanels');

  function syncJrnStageHeight() {
    if (!jrnPanelsWrap || !jrnPanels.length) return;
    let maxH = 0;
    for (let i = 0; i < jrnPanels.length; i++) {
      maxH = Math.max(maxH, jrnPanels[i].offsetHeight);
    }
    if (maxH > 0) {
      jrnPanelsWrap.style.minHeight = `${maxH + 36}px`;
    }
  }

  // Populate all 5 persistent panels once so CSS 3D turning animates across slots
  if (jrnPanels.length === MILESTONES.length) {
    jrnPanels.forEach((panelEl, i) => fillPanel(panelEl, MILESTONES[i]));
    syncJrnStageHeight();
    window.addEventListener('resize', syncJrnStageHeight, { passive: true });
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(syncJrnStageHeight);
    }
  }

  function setMilestone(nextIdx, animateSwap) {
    const len = MILESTONES.length;
    activeIdx = ((nextIdx % len) + len) % len;

    jrnPanels.forEach((panelEl, i) => {
      const rel = (i - activeIdx + len) % len;
      let slot = 'far-next';
      if (rel === 0) slot = 'active';
      else if (rel === 1) slot = 'next';
      else if (rel === len - 1) slot = 'prev';
      else if (rel === len - 2) slot = 'far-prev';
      panelEl.setAttribute('data-slot', slot);
      if (slot !== 'active') {
        panelEl.style.transform = '';
      }
    });

    const m = MILESTONES[activeIdx];
    renderTitleMasked(m.giant);
    renderOdometer(jrnCounterOdo, activeIdx + 1);
    renderOdometer(jrnStat1, m.stat1);
    renderOdometer(jrnStat2, m.stat2);

    if (jrnCap1) jrnCap1.textContent = m.cap1;
    if (jrnCap2) jrnCap2.textContent = m.cap2;

    if (animateSwap && jrnInfoStack) {
      jrnInfoStack.classList.add('is-swapping');
      setTimeout(() => {
        if (jrnCategory) jrnCategory.textContent = m.category;
        if (jrnDesc) jrnDesc.textContent = m.desc;
        jrnInfoStack.classList.remove('is-swapping');
      }, 150);
    } else {
      if (jrnCategory) jrnCategory.textContent = m.category;
      if (jrnDesc) jrnDesc.textContent = m.desc;
    }
  }

  if (jrnCarousel) {
    setMilestone(0, false);

    function getCarouselZone(e) {
      const panel = e.target.closest('.jrn-panel');
      const slot = panel ? panel.getAttribute('data-slot') : '';
      if (slot === 'prev' || slot === 'next' || slot === 'active') return slot;
      const rect = jrnCarousel.getBoundingClientRect();
      const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
      if (relX < 0.28) return 'prev';
      if (relX > 0.72) return 'next';
      return '';
    }

    jrnCarousel.addEventListener('click', (e) => {
      const zone = getCarouselZone(e);
      if (!zone) return;
      if (zone === 'prev') setMilestone(activeIdx - 1, true);
      else setMilestone(activeIdx + 1, true);
    });

    // Custom circular arrow cursor over prev/next wings + 3D tilt on active card
    jrnCarousel.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      const zone = getCarouselZone(e);

      if (jrnCursor) {
        if (zone === 'prev' || zone === 'next') {
          const rect = jrnCarousel.getBoundingClientRect();
          jrnCursor.style.left = `${e.clientX - rect.left}px`;
          jrnCursor.style.top = `${e.clientY - rect.top}px`;
          jrnCursor.classList.add('is-visible');
          jrnCursor.classList.toggle('is-left', zone === 'prev');
          docEl.classList.add('jrn-arrow-cur');
        } else {
          jrnCursor.classList.remove('is-visible');
          docEl.classList.remove('jrn-arrow-cur');
        }
      }

      const activePanel = jrnPanels[activeIdx];
      if (activePanel && motionEnabled) {
        if (zone === 'active') {
          const r = activePanel.getBoundingClientRect();
          const nx = (e.clientX - r.left) / Math.max(1, r.width) - 0.5;
          const ny = (e.clientY - r.top) / Math.max(1, r.height) - 0.5;
          activePanel.style.transform = `translate3d(0, 0, 36px) rotateY(${(nx * 8).toFixed(2)}deg) rotateX(${(-ny * 6).toFixed(2)}deg) scale(1.01)`;
        } else {
          activePanel.style.transform = '';
        }
      }
    }, { passive: true });

    jrnCarousel.addEventListener('pointerleave', () => {
      if (jrnCursor) jrnCursor.classList.remove('is-visible');
      docEl.classList.remove('jrn-arrow-cur');
      if (jrnPanels[activeIdx]) jrnPanels[activeIdx].style.transform = '';
    });

    // Drag & touch swipe navigation (horizontal swipes only, preserves vertical scroll)
    let dragStartX = null;
    let dragStartY = null;
    jrnCarousel.addEventListener('pointerdown', (e) => {
      dragStartX = e.clientX;
      dragStartY = e.clientY;
    }, { passive: true });
    window.addEventListener('pointerup', (e) => {
      if (dragStartX === null) return;
      const dx = e.clientX - dragStartX;
      const dy = e.clientY - dragStartY;
      dragStartX = null;
      dragStartY = null;
      if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.15) {
        setMilestone(dx < 0 ? activeIdx + 1 : activeIdx - 1, true);
      }
    }, { passive: true });

    jrnCarousel.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        setMilestone(activeIdx + 1, true);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setMilestone(activeIdx - 1, true);
      }
    });
  }

  if (jrnNextBtn) jrnNextBtn.addEventListener('click', () => setMilestone(activeIdx + 1, true));
  if (jrnPrevBtn) jrnPrevBtn.addEventListener('click', () => setMilestone(activeIdx - 1, true));

  /* --------------------------------------------------------------------------
     10. FOOTER PER-LETTER JUMP & ABOUT BRUSH-WRITING REVEAL
  -------------------------------------------------------------------------- */
  const footTitle = document.getElementById('footTitle');
  if (footTitle) {
    footTitle.querySelectorAll('.roll-line').forEach((line) => {
      const text = line.textContent;
      line.innerHTML = Array.from(text)
        .map((ch) => (ch === ' ' ? ' ' : `<span class="roll-char">${ch}</span>`))
        .join('');
    });

    const triggerCharHop = (charEl) => {
      if (!charEl || !motionEnabled || prefersReduced) return;
      if (charEl.classList.contains('is-jumping')) return;
      charEl.classList.add('is-jumping');
    };

    footTitle.addEventListener('pointerover', (e) => {
      triggerCharHop(e.target.closest('.roll-char'));
    });

    footTitle.addEventListener('pointerdown', (e) => {
      triggerCharHop(e.target.closest('.roll-char'));
    });

    footTitle.addEventListener('animationend', (e) => {
      const charEl = e.target.closest('.roll-char');
      if (charEl) charEl.classList.remove('is-jumping');
    });

    if (!prefersReduced && 'IntersectionObserver' in window) {
      const footChars = Array.from(footTitle.querySelectorAll('.roll-char'));
      const footIo = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting && motionEnabled) {
              footChars.forEach((ch, idx) => {
                setTimeout(() => triggerCharHop(ch), idx * 55);
              });
              footIo.unobserve(footTitle);
            }
          });
        },
        { threshold: 0.45 }
      );
      footIo.observe(footTitle);
    }
  }

  const aboutStageEl = document.getElementById('aboutStage');
  if (aboutStageEl) {
    if (prefersReduced || !('IntersectionObserver' in window)) {
      aboutStageEl.classList.add('is-writing');
    } else {
      const writeIo = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              aboutStageEl.classList.add('is-writing');
              writeIo.unobserve(aboutStageEl);
            }
          });
        },
        { threshold: 0.22 }
      );
      writeIo.observe(aboutStageEl);
    }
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
     12. IN-PAGE FOG-REVEAL RESUME VIEWER (3D Bent + Transparent Cutout Photo)
  -------------------------------------------------------------------------- */
  const resClose = document.getElementById('resClose');
  const resBackdrop = document.getElementById('resBackdrop');
  const resViewport = document.getElementById('resViewport');
  let fogClearTimer = 0;
  let closeHideTimer = 0;

  function openResumeModal(e) {
    if (!resumeModal) return;
    if (e) e.preventDefault();
    clearTimeout(fogClearTimer);
    clearTimeout(closeHideTimer);

    resumeModal.classList.remove('is-open', 'is-fog-cleared');
    resumeModal.hidden = false;
    document.body.style.overflow = 'hidden';
    if (resViewport) resViewport.scrollTop = 0;

    if (window.PortfolioFluid && window.PortfolioFluid.syncResumePhoto) {
      window.PortfolioFluid.syncResumePhoto(true);
    }

    // Smoothly emerge from the fog, then vanish the fog completely
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        resumeModal.classList.add('is-open');
        fogClearTimer = setTimeout(() => {
          resumeModal.classList.add('is-fog-cleared');
        }, prefersReduced ? 0 : 280);
      });
    });

    if (resClose) resClose.focus();
  }

  function closeResumeModal() {
    if (!resumeModal) return;
    clearTimeout(fogClearTimer);
    clearTimeout(closeHideTimer);
    resumeModal.classList.remove('is-open', 'is-fog-cleared');
    document.body.style.overflow = '';
    if (window.PortfolioFluid && window.PortfolioFluid.syncResumePhoto) {
      window.PortfolioFluid.syncResumePhoto(false);
    }
    closeHideTimer = setTimeout(() => {
      if (!resumeModal.classList.contains('is-open')) {
        resumeModal.hidden = true;
      }
    }, prefersReduced ? 0 : 380);
  }

  document.querySelectorAll('.js-open-resume').forEach((trigger) => {
    trigger.addEventListener('click', openResumeModal);
  });

  if (resClose) resClose.addEventListener('click', closeResumeModal);
  if (resBackdrop) resBackdrop.addEventListener('click', closeResumeModal);
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && resumeModal && !resumeModal.hidden) {
      closeResumeModal();
    }
  });

  /* --------------------------------------------------------------------------
     13. SMOOTH SECTION REVEALS & BOOT FLUID SIMULATIONS
  -------------------------------------------------------------------------- */
  const revealTargets = document.querySelectorAll('.ab-lead, .ab-side, .comp-row, .jrn-shell');
  if ('IntersectionObserver' in window && revealTargets.length) {
    revealTargets.forEach((el) => el.classList.add('reveal-soft'));
    const revIo = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-shown');
            revIo.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -4% 0px' }
    );
    revealTargets.forEach((el) => revIo.observe(el));
  }

  if (window.PortfolioFluid) {
    window.PortfolioFluid.init();
    if (savedTheme === 'dark') {
      window.PortfolioFluid.setDark(true);
    }
  }
})();
