/* MatchPoint — comportamentos do hotsite (a base está em ../shared/mp.js) */
(() => {
  const MP = window.MP || {};
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Placar do hero: números sobem quando a página abre ---------- */
  const startScoreboard = () => {
    document.querySelectorAll('.scoreboard [data-count]').forEach((el, i) => {
      MP.countUp?.(el, { delay: reduce ? 0 : 1300 + i * 140, duration: 1200 });
    });
  };
  if (document.documentElement.classList.contains('is-ready')) startScoreboard();
  else document.addEventListener('mp:ready', startScoreboard, { once: true });

  /* ---------- Capítulos: destaca o atual e o mantém visível no celular ---------- */
  const chapterLinks = [...document.querySelectorAll('.chapter-inner a')];
  const chapterBar = document.querySelector('.chapter-inner');
  const sections = chapterLinks.map((a) => document.querySelector(a.getAttribute('href'))).filter(Boolean);
  const setActive = (id) => {
    chapterLinks.forEach((a) => {
      const on = a.getAttribute('href') === `#${id}`;
      a.classList.toggle('is-active', on);
      if (on && chapterBar) {
        const left = a.offsetLeft - (chapterBar.clientWidth - a.offsetWidth) / 2;
        chapterBar.scrollTo({ left, behavior: reduce ? 'auto' : 'smooth' });
      }
    });
  };
  const chapterObserver = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) setActive(e.target.id); });
  }, { rootMargin: '-40% 0px -55% 0px' });
  sections.forEach((s) => chapterObserver.observe(s));

  /* ---------- Galeria de telas: distância do deslize horizontal ---------- */
  const gallery = document.querySelector('.screen-gallery');
  const measure = () => {
    if (!gallery) return;
    const dist = Math.max(0, gallery.scrollWidth - window.innerWidth);
    gallery.style.setProperty('--dist', `${dist}px`);
  };
  measure();
  window.addEventListener('resize', measure, { passive: true });
  window.addEventListener('load', measure);
})();
