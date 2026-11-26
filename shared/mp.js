/* ==========================================================================
   MatchPoint — comportamento compartilhado (landing + hotsite)
   Sem bibliotecas: IntersectionObserver + um único laço de rolagem (rAF).
   ========================================================================== */
(() => {
  const root = document.documentElement;
  const body = document.body;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const mobileQuery = window.matchMedia('(max-width: 900px)');
  const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v));
  const MP = (window.MP = window.MP || {});
  MP.reduceMotion = reduceMotion;

  /* ------------------------------------------------------------------
     1. Títulos divididos em palavras (antes de qualquer revelação)
     ------------------------------------------------------------------ */
  const splitHeading = (el) => {
    let i = 0;
    const walk = (node) => {
      [...node.childNodes].forEach((child) => {
        if (child.nodeType === Node.TEXT_NODE) {
          const parts = child.textContent.split(/(\s+)/);
          const frag = document.createDocumentFragment();
          parts.forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
            const w = document.createElement('span');
            w.className = 'w';
            const inner = document.createElement('span');
            inner.textContent = part;
            inner.style.setProperty('--i', i++);
            w.appendChild(inner);
            frag.appendChild(w);
          });
          child.replaceWith(frag);
        } else if (child.nodeName === 'EM') {
          child.style.setProperty('--i', i++);
        } else if (child.nodeType === Node.ELEMENT_NODE && !['BR', 'svg', 'SVG'].includes(child.nodeName) && !child.hasAttribute('data-nosplit')) {
          walk(child);
        }
      });
    };
    walk(el);
  };
  document.querySelectorAll('[data-split]').forEach(splitHeading);

  // índices para cascatas
  document.querySelectorAll('[data-stagger]').forEach((group) => {
    [...group.children].forEach((child, index) => child.style.setProperty('--i', index));
  });

  /* ------------------------------------------------------------------
     2. Revelação na rolagem
     ------------------------------------------------------------------ */
  const revealTargets = document.querySelectorAll('[data-reveal], [data-split], [data-stagger]');
  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-in');
      entry.target.dispatchEvent(new CustomEvent('mp:in'));
      revealObserver.unobserve(entry.target);
    });
  }, { threshold: 0.16, rootMargin: '0px 0px -6% 0px' });

  const startReveals = () => revealTargets.forEach((el) => {
    if (el.closest('[data-hero]')) return; // o hero tem coreografia própria
    revealObserver.observe(el);
  });
  MP.observeReveal = (el) => revealObserver.observe(el);

  /* ------------------------------------------------------------------
     3. Intro (transição de entrada)
     ------------------------------------------------------------------ */
  const intro = document.querySelector('.intro');
  let started = false;
  const startPage = () => {
    if (started) return;
    started = true;
    root.classList.add('is-ready');
    document.querySelectorAll('[data-hero] [data-reveal], [data-hero] [data-split], [data-hero] [data-stagger]').forEach((el) => el.classList.add('is-in'));
    document.dispatchEvent(new CustomEvent('mp:ready'));
    startReveals();
  };

  if (!intro || reduceMotion.matches) {
    intro?.remove();
    startPage();
  } else {
    let quick = false;
    try { quick = sessionStorage.getItem('mp-intro') === '1'; sessionStorage.setItem('mp-intro', '1'); } catch (e) { /* modo privado */ }
    if (quick) intro.classList.add('is-quick');
    const minTime = quick ? 520 : 1450;
    const t0 = performance.now();
    const fontsReady = document.fonts?.ready || Promise.resolve();
    const timeout = new Promise((r) => setTimeout(r, 2200));

    const leave = () => {
      if (intro.classList.contains('is-out')) return;
      intro.classList.add('is-out');
      setTimeout(startPage, 260); // o hero começa enquanto a cortina sobe
      setTimeout(() => intro.remove(), 1200);
    };
    Promise.race([fontsReady, timeout]).then(() => {
      setTimeout(leave, Math.max(0, minTime - (performance.now() - t0)));
    });
    intro.addEventListener('click', leave);
    window.addEventListener('keydown', leave, { once: true });
  }

  /* ------------------------------------------------------------------
     4. Cabeçalho + menu mobile
     ------------------------------------------------------------------ */
  const header = document.querySelector('.site-header');
  const toggle = document.querySelector('.menu-toggle');
  const menu = document.querySelector('.mnav');
  const pageParts = [...document.querySelectorAll('main, .site-footer, .skip-link')];
  let menuOpen = false;
  let savedScroll = 0;
  let closeTimer;

  const lockScroll = () => {
    savedScroll = window.scrollY;
    const gap = window.innerWidth - root.clientWidth;
    Object.assign(body.style, { position: 'fixed', top: `-${savedScroll}px`, left: '0', right: '0', width: '100%', paddingRight: gap ? `${gap}px` : '' });
  };
  const unlockScroll = () => {
    Object.assign(body.style, { position: '', top: '', left: '', right: '', width: '', paddingRight: '' });
    window.scrollTo({ top: savedScroll, left: 0, behavior: 'instant' });
  };

  const focusables = () => [toggle, ...menu.querySelectorAll('a, button')].filter((el) => el.offsetParent !== null || el === toggle);

  const openMenu = () => {
    if (menuOpen || !menu) return;
    menuOpen = true;
    clearTimeout(closeTimer);
    const r = toggle.getBoundingClientRect();
    menu.style.setProperty('--ox', `${r.left + r.width / 2}px`);
    menu.style.setProperty('--oy', `${r.top + r.height / 2}px`);
    menu.hidden = false;
    lockScroll();
    root.classList.add('menu-open');
    header.classList.remove('is-hidden');
    toggle.setAttribute('aria-expanded', 'true');
    toggle.setAttribute('aria-label', 'Fechar menu');
    pageParts.forEach((el) => { el.inert = true; });
    void menu.offsetWidth; // aplica o estado inicial antes de animar
    menu.classList.add('is-open');
    setTimeout(() => menu.querySelector('a')?.focus({ preventScroll: true }), reduceMotion.matches ? 0 : 350);
  };

  const closeMenu = ({ restoreFocus = true } = {}) => {
    if (!menuOpen) return;
    menuOpen = false;
    menu.classList.remove('is-open');
    root.classList.remove('menu-open');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', 'Abrir menu');
    pageParts.forEach((el) => { el.inert = false; });
    unlockScroll();
    if (restoreFocus) toggle.focus({ preventScroll: true });
    closeTimer = setTimeout(() => { if (!menuOpen) menu.hidden = true; }, reduceMotion.matches ? 0 : 800);
  };
  MP.closeMenu = closeMenu;

  if (toggle && menu) {
    menu.querySelectorAll('li').forEach((li, i) => li.querySelector('a')?.style.setProperty('--i', i));
    toggle.addEventListener('click', () => (menuOpen ? closeMenu() : openMenu()));

    menu.addEventListener('click', (event) => {
      const link = event.target.closest('a');
      if (!link) return;
      const href = link.getAttribute('href') || '';
      if (href.startsWith('#')) {
        const target = document.querySelector(href);
        event.preventDefault();
        closeMenu({ restoreFocus: false });
        if (target) {
          requestAnimationFrame(() => {
            target.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: 'start' });
            history.replaceState(null, '', href);
            target.setAttribute('tabindex', '-1');
            target.focus({ preventScroll: true });
          });
        }
      } else if (!link.classList.contains('js-open-dialog')) {
        // link para outra página: só fecha o visual, a navegação segue
        menu.classList.remove('is-open');
      }
    });

    document.addEventListener('keydown', (event) => {
      if (!menuOpen) return;
      if (event.key === 'Escape') { event.preventDefault(); closeMenu(); }
      if (event.key === 'Tab') { // mantém o foco dentro do menu
        const items = focusables();
        const first = items[0];
        const last = items[items.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    });

    mobileQuery.addEventListener('change', (e) => { if (!e.matches) closeMenu({ restoreFocus: false }); });
    window.addEventListener('pageshow', () => { if (menuOpen) closeMenu({ restoreFocus: false }); });
  }

  // item ativo no menu de desktop e no mobile
  const navLinks = [...document.querySelectorAll('.desktop-nav a[href^="#"], .mnav a[href^="#"]')];
  const sectionsForNav = [...new Set(navLinks.map((a) => a.getAttribute('href')))].map((h) => document.querySelector(h)).filter(Boolean);
  const navObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      const id = `#${entry.target.id}`;
      navLinks.forEach((a) => {
        const on = a.getAttribute('href') === id;
        a.classList.toggle('is-active', on && a.closest('.desktop-nav'));
        if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
      });
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  sectionsForNav.forEach((s) => navObserver.observe(s));

  /* ------------------------------------------------------------------
     5. Laço de rolagem único: cabeçalho, barra de progresso, parallax
     ------------------------------------------------------------------ */
  const parallaxEls = [...document.querySelectorAll('[data-speed]')];
  const progressEls = [...document.querySelectorAll('[data-progress]')];
  const visible = new Set();
  const visObserver = new IntersectionObserver((entries) => {
    entries.forEach((e) => (e.isIntersecting ? visible.add(e.target) : visible.delete(e.target)));
    requestTick();
  }, { rootMargin: '15% 0px 15% 0px' });
  [...parallaxEls, ...progressEls].forEach((el) => visObserver.observe(el));

  let lastY = window.scrollY;
  let ticking = false;
  let velocity = 0;
  MP.velocity = () => velocity;

  const update = () => {
    ticking = false;
    const y = window.scrollY;
    const vh = window.innerHeight;
    const max = Math.max(1, root.scrollHeight - vh);
    const delta = y - lastY;
    velocity = velocity * 0.8 + delta * 0.2;

    if (header) {
      header.classList.toggle('is-scrolled', y > 12);
      if (!menuOpen && !header.contains(document.activeElement)) {
        if (delta > 6 && y > vh * 0.6) header.classList.add('is-hidden');
        else if (delta < -6 || y < vh * 0.3) header.classList.remove('is-hidden');
      }
      header.style.setProperty('--scroll', (y / max).toFixed(4));
      root.classList.toggle('header-hidden', header.classList.contains('is-hidden'));
    }
    lastY = y;

    if (reduceMotion.matches) return;
    const factor = mobileQuery.matches ? 0.55 : 1;
    visible.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (el.hasAttribute('data-speed')) {
        const speed = parseFloat(el.dataset.speed) * factor;
        const offset = (rect.top + rect.height / 2 - vh / 2) * speed;
        el.style.translate = `0 ${offset.toFixed(1)}px`;
      }
      if (el.hasAttribute('data-progress')) {
        const mode = el.dataset.progress;
        let p;
        if (mode === 'exit') p = clamp(-rect.top / Math.max(1, rect.height));           // 0 no topo → 1 quando sai
        else if (mode === 'fill') p = clamp((vh * 0.62 - rect.top) / Math.max(1, rect.height)); // linha que acompanha a leitura
        else if (mode === 'enter') p = clamp((vh - rect.top) / Math.max(1, vh * 0.9));   // 0 entrando → 1 bem visível
        else p = clamp((vh - rect.top) / (vh + rect.height));                              // atravessando a tela
        el.style.setProperty('--p', p.toFixed(4));
      }
    });
  };
  const requestTick = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(update);
  };
  window.addEventListener('scroll', requestTick, { passive: true });
  window.addEventListener('resize', requestTick, { passive: true });
  update();

  /* ------------------------------------------------------------------
     6. Faixa em movimento: acelera com a rolagem
     ------------------------------------------------------------------ */
  document.querySelectorAll('.marquee').forEach((marquee) => {
    const track = marquee.querySelector('.marquee-track');
    const group = track?.querySelector('.marquee-group');
    if (!group) return;
    const fill = () => {
      track.querySelectorAll('[data-clone]').forEach((c) => c.remove());
      const w = group.getBoundingClientRect().width;
      const copies = Math.max(1, Math.ceil(window.innerWidth / Math.max(1, w)));
      for (let i = 0; i < copies; i++) {
        const c = group.cloneNode(true);
        c.setAttribute('aria-hidden', 'true');
        c.dataset.clone = '';
        track.appendChild(c);
      }
      return w;
    };
    let width = fill();
    let x = 0;
    let on = false;
    let last = performance.now();
    const dir = marquee.dataset.direction === 'right' ? 1 : -1;
    const loop = (now) => {
      if (!on) return;
      const dt = Math.min(64, now - last);
      last = now;
      const boost = Math.min(14, Math.abs(velocity) * 0.6);
      x += dir * (0.045 + boost * 0.02) * dt;
      if (x <= -width) x += width;
      if (x > 0) x -= width;
      track.style.transform = `translate3d(${x.toFixed(2)}px,0,0)`;
      requestAnimationFrame(loop);
    };
    new IntersectionObserver(([e]) => {
      on = e.isIntersecting && !reduceMotion.matches;
      if (on) { last = performance.now(); requestAnimationFrame(loop); }
    }).observe(marquee);
    let rt;
    window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { width = fill(); }, 200); });
  });

  /* ------------------------------------------------------------------
     7. Carrosséis no celular (rail): pontos + setas
     ------------------------------------------------------------------ */
  document.querySelectorAll('.rail').forEach((rail, n) => {
    const items = [...rail.children];
    if (items.length < 2) return;
    rail.setAttribute('role', 'region');
    rail.setAttribute('aria-roledescription', 'carrossel');
    rail.setAttribute('aria-label', rail.dataset.label || `Carrossel ${n + 1}`);
    const controls = document.createElement('div');
    controls.className = 'rail-controls';
    controls.innerHTML = `<div class="rail-dots">${items.map((_, i) => `<button type="button" aria-label="Ir para o item ${i + 1} de ${items.length}"></button>`).join('')}</div><div class="rail-arrows"><button type="button" class="prev" aria-label="Item anterior">←</button><button type="button" class="next" aria-label="Próximo item">→</button></div>`;
    rail.after(controls);
    const dots = [...controls.querySelectorAll('.rail-dots button')];
    const prev = controls.querySelector('.prev');
    const next = controls.querySelector('.next');
    let active = 0;
    const go = (i) => {
      const t = items[clamp(i, 0, items.length - 1)];
      const pad = parseFloat(getComputedStyle(rail).scrollPaddingLeft) || 0;
      rail.scrollTo({ left: t.offsetLeft - rail.offsetLeft - pad, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
    };
    const sync = () => {
      const start = rail.scrollLeft;
      active = items.reduce((best, item, i) => (Math.abs(item.offsetLeft - rail.offsetLeft - start - 20) < Math.abs(items[best].offsetLeft - rail.offsetLeft - start - 20) ? i : best), 0);
      if (rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 4) active = items.length - 1;
      dots.forEach((d, i) => d.setAttribute('aria-current', String(i === active)));
      prev.disabled = active === 0;
      next.disabled = active === items.length - 1;
    };
    dots.forEach((d, i) => d.addEventListener('click', () => go(i)));
    prev.addEventListener('click', () => go(active - 1));
    next.addEventListener('click', () => go(active + 1));
    let raf;
    rail.addEventListener('scroll', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(sync); }, { passive: true });
    sync();
  });

  /* Linha do tempo: cada etapa acende quando a linha chega nela */
  const stepObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      const step = entry.target.closest('.step');
      if (entry.isIntersecting) step.classList.add('is-passed');
      else if (entry.boundingClientRect.top > 0) step.classList.remove('is-passed');
    });
  }, { rootMargin: '0px 0px -38% 0px', threshold: 0 });
  document.querySelectorAll('.timeline .step-dot').forEach((dot) => stepObserver.observe(dot));

  /* ------------------------------------------------------------------
     8. Contadores numéricos
     ------------------------------------------------------------------ */
  MP.countUp = (el, { duration = 1600, delay = 0 } = {}) => {
    const target = parseFloat(el.dataset.count);
    const decimals = (el.dataset.count.split('.')[1] || '').length;
    const format = (v) => (el.dataset.format === 'brl'
      ? v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
      : v.toFixed(decimals));
    if (reduceMotion.matches) { el.textContent = format(target); return; }
    setTimeout(() => {
      const t0 = performance.now();
      const tick = (now) => {
        const p = clamp((now - t0) / duration);
        const eased = 1 - Math.pow(1 - p, 4);
        el.textContent = format(target * eased);
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }, delay);
  };
  const countObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      MP.countUp(entry.target, { delay: parseInt(entry.target.dataset.delay || '0', 10) });
      countObserver.unobserve(entry.target);
    });
  }, { threshold: 0.6 });
  document.querySelectorAll('[data-count]:not([data-manual])').forEach((el) => countObserver.observe(el));

  /* ------------------------------------------------------------------
     9. Detalhes no mouse: brilho que segue o cursor e botões magnéticos
     ------------------------------------------------------------------ */
  if (finePointer.matches && !reduceMotion.matches) {
    document.querySelectorAll('[data-glow]').forEach((card) => {
      card.addEventListener('pointermove', (e) => {
        const r = card.getBoundingClientRect();
        card.style.setProperty('--mx', `${((e.clientX - r.left) / r.width) * 100}%`);
        card.style.setProperty('--my', `${((e.clientY - r.top) / r.height) * 100}%`);
      });
    });
    document.querySelectorAll('.button, .socials a').forEach((btn) => {
      btn.addEventListener('pointermove', (e) => {
        const r = btn.getBoundingClientRect();
        const x = (e.clientX - r.left - r.width / 2) * 0.18;
        const y = (e.clientY - r.top - r.height / 2) * 0.28;
        btn.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
      });
      btn.addEventListener('pointerleave', () => { btn.style.translate = ''; });
    });
  }

  /* FAQ e <details>: abre/fecha com animação de altura */
  document.querySelectorAll('details.smooth').forEach((d) => {
    const summary = d.querySelector('summary');
    const content = d.querySelector('.details-body');
    if (!summary || !content) return;
    summary.addEventListener('click', (e) => {
      if (reduceMotion.matches) return;
      e.preventDefault();
      if (d.open) {
        const h = content.offsetHeight;
        d.classList.add('is-closing');
        content.animate([{ height: `${h}px`, opacity: 1 }, { height: '0px', opacity: 0 }], { duration: 420, easing: 'cubic-bezier(.16,1,.3,1)' })
          .onfinish = () => { d.open = false; d.classList.remove('is-closing'); };
      } else {
        d.open = true;
        const h = content.offsetHeight;
        content.animate([{ height: '0px', opacity: 0 }, { height: `${h}px`, opacity: 1 }], { duration: 560, easing: 'cubic-bezier(.16,1,.3,1)' });
      }
    });
  });

  const year = document.querySelector('[data-year]');
  if (year) year.textContent = new Date().getFullYear();
})();
