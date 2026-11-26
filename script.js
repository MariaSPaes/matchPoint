/* MatchPoint — comportamentos da landing (a base está em shared/mp.js) */
(() => {
  const MP = window.MP || {};
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Hero: a bola percorre a trajetória sob “oportunidades.” ---------- */
  const ball = document.querySelector('.swoosh-ball');
  const motion = ball?.querySelector('animateMotion');
  const heroCount = document.querySelector('.hcard-score [data-count]');
  const startHero = () => {
    if (heroCount) MP.countUp?.(heroCount, { delay: reduce ? 0 : 1400, duration: 1800 });
    if (!ball || !motion || reduce || typeof motion.beginElement !== 'function') return;
    setTimeout(() => {
      ball.removeAttribute('transform'); // a posição passa a vir do animateMotion
      ball.classList.add('is-flying');
      motion.beginElement();
      setTimeout(() => ball.classList.add('is-landed'), 1500);
    }, 1150);
  };
  if (document.documentElement.classList.contains('is-ready')) startHero();
  else document.addEventListener('mp:ready', startHero, { once: true });

  /* ---------- Match Score: anel, barras e número ---------- */
  const panel = document.querySelector('.score-panel');
  if (panel) {
    const run = () => {
      panel.classList.add('is-calculated');
      const number = panel.querySelector('.score-number');
      if (number) MP.countUp?.(number, { delay: 300, duration: 1900 });
    };
    if (panel.classList.contains('is-in')) run();
    else panel.addEventListener('mp:in', run, { once: true });
  }

  /* ---------- Formulário de interesse ---------- */
  const dialog = document.querySelector('#join-dialog');
  const form = document.querySelector('#interest-form');
  const formStep = dialog?.querySelector('.dialog-form-step');
  const successStep = dialog?.querySelector('.dialog-success-step');
  let lastTrigger = null;

  const openDialog = (role = '') => {
    if (!dialog) return;
    formStep.hidden = false;
    successStep.hidden = true;
    form.reset();
    if (role) {
      const input = form.querySelector(`input[value="${role}"]`);
      if (input) input.checked = true;
    }
    dialog.showModal();
    document.documentElement.style.overflow = 'hidden';
  };
  const closeDialog = () => dialog?.open && dialog.close();

  document.querySelectorAll('.js-open-dialog').forEach((btn) => {
    btn.addEventListener('click', () => {
      lastTrigger = btn;
      MP.closeMenu?.({ restoreFocus: false });
      openDialog(btn.dataset.role || '');
    });
  });
  dialog?.querySelector('.dialog-close').addEventListener('click', closeDialog);
  dialog?.querySelector('.dialog-done').addEventListener('click', closeDialog);
  dialog?.addEventListener('click', (e) => {
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closeDialog();
  });
  dialog?.addEventListener('close', () => {
    document.documentElement.style.overflow = '';
    lastTrigger?.focus({ preventScroll: true });
  });
  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    formStep.hidden = true;
    successStep.hidden = false;
    successStep.querySelector('.dialog-done').focus();
  });
})();
