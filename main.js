/**
 * Main Portfolio Controller
 * Scroll choreography, theme transitions, filters, marquee & case study modal.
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
    themeBtn.addEventListener('click', (e) => {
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
      if (window.PortfolioFluid) window.PortfolioFluid.setMotion(motionEnabled);
    });
  }

  /* --------------------------------------------------------------------------
     3. HERO ROLE MORPH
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
     4. INTRO WORD-BY-WORD SCROLL SCRUB
  -------------------------------------------------------------------------- */
  const introEl = document.getElementById('intro');
  const stmtEl = document.getElementById('introStatement');
  const progEl = document.getElementById('introProgress');
  let wordSpans = [];

  if (stmtEl) {
    const raw = stmtEl.getAttribute('data-text') || '';
    const words = raw.trim().split(/\s+/);
    stmtEl.innerHTML = words.map((w) => `<span class="w">${w}</span>`).join(' ');
    wordSpans = Array.from(stmtEl.querySelectorAll('.w'));
  }

  /* --------------------------------------------------------------------------
     5. ABOUT OPPOSING SCROLL & DOCK VISIBILITY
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

  function updateOnScroll() {
    const sy = window.scrollY;
    const vh = window.innerHeight || 900;

    // Dock visibility after scrolling past 65% of hero
    if (dock && heroSection) {
      const heroBottom = heroSection.offsetTop + heroSection.offsetHeight * 0.65;
      dock.classList.toggle('is-visible', sy > heroBottom || window.innerWidth <= 680);
    }

    // Intro scrub progress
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

    // About opposing display text
    if (aboutStage) {
      const rect = aboutStage.getBoundingClientRect();
      const centerNorm = (rect.top + rect.height / 2 - vh / 2) / vh;
      const clamped = Math.max(-1.2, Math.min(1.2, centerNorm));
      aboutStage.style.setProperty('--s', clamped.toFixed(3));
    }

    scrollBoost = Math.min(14, Math.abs(sy - lastScrollY) * 0.35);
    lastScrollY = sy;
  }

  window.addEventListener('scroll', updateOnScroll, { passive: true });
  window.addEventListener('resize', updateOnScroll);
  updateOnScroll();

  /* --------------------------------------------------------------------------
     6. VELOCITY-DRIVEN MARQUEE BAND
  -------------------------------------------------------------------------- */
  const marqueeTrack = document.getElementById('marqueeTrack');
  let marqueeX = 0;

  function animateMarquee() {
    if (marqueeTrack) {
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
     7. PROJECT FILTERS & RESUMEFORGE 3-SCREEN SWITCHER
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
     8. FOOTER LETTER ROLL WAVE
  -------------------------------------------------------------------------- */
  const footTitle = document.getElementById('footTitle');
  if (footTitle) {
    footTitle.querySelectorAll('.roll-line').forEach((line) => {
      const text = line.textContent;
      line.innerHTML = Array.from(text)
        .map((ch, i) =>
          ch === ' '
            ? ' '
            : `<span class="roll-char" style="transition-delay:${(i * 22)}ms">${ch}</span>`
        )
        .join('');
    });
  }

  /* --------------------------------------------------------------------------
     9. ONE-CLICK COPY BUTTONS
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
     10. PROJECT CASE STUDY MODAL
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
          src: 'assets/moviemate-admin.jpg',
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
          src: 'assets/resumeforge-hero.jpg',
          caption: '01 / Landing & Live Resume Builder — Real-time ATS-ready preview with instant formatting'
        },
        {
          src: 'assets/resumeforge-ats.jpg',
          caption: '02 / ATS Screening & Optimizer — Transparent TF-IDF match score, skill coverage, matched & missing skills, and actionable suggestions'
        },
        {
          src: 'assets/resumeforge-cv.jpg',
          caption: '03 / Curriculum Vitae (CV) Templates — Academic CV, Executive CV, and Research & Technical CV layouts'
        }
      ]
    }
  };

  const modal = document.getElementById('caseModal');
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
     11. BOOT FLUID SIMULATIONS
  -------------------------------------------------------------------------- */
  if (window.PortfolioFluid) {
    window.PortfolioFluid.init();
    if (savedTheme === 'dark') {
      window.PortfolioFluid.setDark(true);
    }
  }
})();
