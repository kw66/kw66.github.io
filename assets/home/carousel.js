(() => {
  const { $, all, watch, motion } = homeUI;
  const view = $('#featured-viewport');
  const track = $('#featured-track'),
    progress = $('.deck-meter i');
  const pause = $('#deck-pause'),
    nav = $('.deck-nav');
  const cards = all('[data-featured-item]');
  const images = cards.map((c) => $('img', c));
  const widths = new Map();
  let items = cards.slice(),
    offset = 0,
    total = 0,
    loop = false;
  let visible = false,
    hovering = false,
    manual = motion.matches,
    focused = false;
  let frame = 0,
    last = 0,
    resume = performance.now() + 1750,
    drag = null,
    velocity = 0,
    target = 0,
    suppress = false;
  function load(card) {
    const img = $('img', card);
    if (img.dataset.srcset) {
      img.srcset = img.dataset.srcset;
      delete img.dataset.srcset;
    }
  }
  // Observe the moving strip, not the whole document. Include a buffer on both sides.
  const loader = new IntersectionObserver(
    (entries) => {
      for (const e of entries)
        if (e.isIntersecting) {
          load(e.target);
          loader.unobserve(e.target);
        }
    },
    { root: view, rootMargin: '0px 300px' },
  );
  cards.forEach((c) => loader.observe(c));
  function paint() {
    const snap = Math.round(offset * devicePixelRatio) / devicePixelRatio;
    track.style.transform = 'translate3d(' + -snap + 'px,0,0)';
    const first = track.firstElementChild;
    const index = items.indexOf(first);
    progress.style.transform = 'translateX(' + (index + offset / widths.get(first)) * 100 + '%)';
  }
  function shift(distance) {
    if (!loop) return;
    offset += distance % total;
    while (offset >= widths.get(track.firstElementChild)) {
      const card = track.firstElementChild;
      offset -= widths.get(card);
      track.append(card);
    }
    while (offset < 0) {
      const card = track.lastElementChild;
      load(card);
      offset += widths.get(card);
      track.prepend(card);
    }
    paint();
  }
  function measure() {
    const height = Math.round(Math.min(174, Math.max(124, view.clientWidth * 0.22)));
    track.style.setProperty('--cover-h', height + 'px');
    const gap = parseFloat(getComputedStyle(track).columnGap);
    cards.forEach((card, i) => {
      const img = images[i];
      const width = Math.round(
        (height * Number(img.getAttribute('width'))) / Number(img.getAttribute('height')),
      );
      card.style.setProperty('--featured-item-width', width + 'px');
      widths.set(card, width + gap);
    });
    total = items.reduce((sum, c) => sum + widths.get(c), 0);
    // A pair cannot loop without exposing the end of the track during a drag.
    track.classList.toggle('is-pair', items.length === 2);
    loop = items.length > 2 && total - gap > view.clientWidth;
    nav.hidden = !loop;
    progress.parentElement.hidden = !loop;
    progress.style.width = 100 / items.length + '%';
    offset = target = velocity = 0;
    paint();
    wake();
  }
  function awake() {
    return (
      visible &&
      loop &&
      !drag &&
      (target || velocity || (!manual && !hovering && !focused && !motion.matches))
    );
  }
  function wake() {
    if (!awake() || frame) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }
  function tick(t) {
    frame = 0;
    if (!awake()) return;
    const dt = Math.min(Math.max(t - last, 0), 48);
    last = t;
    if (target) {
      const step = Math.abs(target) < 0.6 ? target : target * (1 - Math.exp(-dt / 75));
      target -= step;
      shift(step);
    } else if (velocity) {
      shift(velocity * dt);
      velocity *= Math.exp(-dt / 155);
      if (Math.abs(velocity) < 0.025) velocity = 0;
    } else if (t >= resume) shift(dt / 48);
    if (awake()) frame = requestAnimationFrame(tick);
  }
  function stopTravel() {
    velocity = target = 0;
    resume = performance.now() + 3000;
  }
  function navigate(direction) {
    stopTravel();
    const delta =
      direction > 0
        ? widths.get(track.firstElementChild) - offset
        : offset > 3
          ? -offset
          : -widths.get(track.lastElementChild) - offset;
    if (motion.matches) shift(delta);
    else target = delta;
    wake();
  }
  all('[data-step]').forEach((btn) => (btn.onclick = () => navigate(+btn.dataset.step)));
  all('[data-category-filter]').forEach(
    (btn) =>
      (btn.onclick = () => {
        const cat = btn.dataset.categoryFilter;
        all('[data-category-filter]').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
        items = cards.filter((card) => cat === 'all' || card.dataset.category === cat);
        track.replaceChildren(...items);
        items.slice(0, 4).forEach(load);
        view.scrollLeft = 0;
        stopTravel();
        measure();
      }),
  );
  function updatePause() {
    pause.textContent = manual ? '▶' : 'Ⅱ';
    pause.setAttribute('aria-label', manual ? '继续轮播' : '暂停轮播');
    pause.title = pause.getAttribute('aria-label');
    pause.hidden = motion.matches;
  }
  updatePause();
  pause.onclick = () => {
    manual = !manual;
    updatePause();
    wake();
  };
  motion.addEventListener('change', () => {
    manual = motion.matches;
    stopTravel();
    updatePause();
    wake();
  });
  view.addEventListener('pointerenter', (e) => {
    if (e.pointerType === 'mouse') hovering = true;
  });
  view.addEventListener('pointerleave', () => {
    hovering = false;
    wake();
  });
  view.addEventListener('focusin', (e) => {
    if (!e.target.matches(':focus-visible')) return;
    focused = true;
    stopTravel();
    const r = e.target.getBoundingClientRect(),
      v = view.getBoundingClientRect();
    const d = r.left < v.left ? r.left - v.left : r.right > v.right ? r.right - v.right : 0;
    shift(d + view.scrollLeft);
    view.scrollLeft = 0;
  });
  view.addEventListener('focusout', () => {
    focused = false;
    wake();
  });
  view.addEventListener('keydown', (e) => {
    if (loop && ['ArrowRight', 'ArrowLeft'].includes(e.key)) {
      e.preventDefault();
      navigate(e.key === 'ArrowRight' ? 1 : -1);
    }
  });
  view.addEventListener('dragstart', (e) => e.preventDefault());
  view.addEventListener('pointerdown', (e) => {
    suppress = false;
    if (!loop || e.button !== 0 || !e.isPrimary || e.target.closest('.featured-actions')) return;
    stopTravel();
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, v: 0 };
    // Preserve native link taps. Only transfer capture once a drag is confirmed.
    if (!e.target.closest('a')) view.setPointerCapture(e.pointerId);
  });
  view.addEventListener('pointermove', (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const dx = drag.x - e.clientX;
    if (!drag.started) {
      if (Math.max(Math.abs(dx), Math.abs(e.clientY - drag.y)) < 6) return;
      if (Math.abs(dx) < Math.abs(e.clientY - drag.y)) {
        drag = null;
        wake();
        return;
      }
      drag.started = suppress = true;
      view.setPointerCapture(e.pointerId);
      view.classList.add('is-dragging');
    }
    e.preventDefault();
    const dt = Math.max(8, e.timeStamp - drag.t);
    drag.v = 0.35 * drag.v + (0.65 * dx) / dt;
    drag.x = e.clientX;
    drag.t = e.timeStamp;
    shift(dx);
  });
  function finish(e) {
    if (!drag || drag.id !== e.pointerId) return;
    if (e.type === 'lostpointercapture' && e.target !== view) return;
    if (e.type === 'pointerup' && drag.started && !motion.matches && e.timeStamp - drag.t < 90) {
      velocity = Math.max(-1.65, Math.min(1.65, drag.v));
    }
    drag = null;
    resume = performance.now() + 3000;
    view.classList.remove('is-dragging');
    wake();
  }
  window.addEventListener('pointerup', finish);
  window.addEventListener('pointercancel', finish);
  view.addEventListener('lostpointercapture', finish);
  view.addEventListener(
    'click',
    (e) => {
      if (suppress && e.detail) {
        e.preventDefault();
        e.stopPropagation();
        suppress = false;
      }
    },
    true,
  );
  view.addEventListener(
    'wheel',
    (e) => {
      const d = e.deltaX || (e.shiftKey ? e.deltaY : 0);
      if (!loop || !d || (!e.shiftKey && Math.abs(d) < Math.abs(e.deltaY))) return;
      e.preventDefault();
      stopTravel();
      shift(d * (e.deltaMode === 1 ? 16 : 1));
      wake();
    },
    { passive: false },
  );
  homeUI.slider($('.categories'));
  measure();
  new ResizeObserver(measure).observe(view);
  watch($('#featured-carousel'), (active) => {
    visible = active;
    wake();
  });
})();
