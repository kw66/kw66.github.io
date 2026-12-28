(() => {
  const { $, all, motion, slider, show, button } = homeUI;
  const tabs = $('.catalog-tabs');
  const cards = all('.catalog-card');
  const games = !!$('.game-room');
  const count = $('.catalog-count');
  let visible = cards;
  let recent = [];
  if (games) {
    const tab = button('最近', '最近游玩', () => {});
    tab.dataset.group = 'recent';
    tabs.append(tab);
    function update() {
      const paths = homeUI.get('kw.recent').split('|');
      recent = paths
        .map((path) => cards.find((c) => $('.catalog-cover', c).pathname === path))
        .filter(Boolean);
      tab.hidden = !recent.length;
      if (tab.getAttribute('aria-pressed') === 'true') filter(tab.hidden ? 'all' : 'recent', false);
    }
    update();
    window.addEventListener('recentgames', update);
    window.addEventListener('pageshow', update);
    window.addEventListener('storage', (e) => {
      if (e.key === 'kw.recent') update();
    });
    for (const card of cards) {
      const age = Date.now() - Date.parse(card.dataset.updated + 'T00:00:00+08:00');
      if (age >= 0 && age < 14 * 86400000) {
        const flag = document.createElement('span');
        flag.className = 'update-mark';
        flag.textContent = '近期更新';
        flag.title = card.dataset.updated;
        $('.catalog-cover', card).append(flag);
      }
      let frame = 0;
      card.onpointermove = (e) => {
        if (e.pointerType !== 'mouse' || motion.matches || frame || innerWidth < 769) return;
        frame = requestAnimationFrame(() => {
          const r = card.getBoundingClientRect();
          frame = 0;
          card.style.setProperty('--tilt-x', ((e.clientX - r.left) / r.width - 0.5) * 3 + 'deg');
          card.style.setProperty('--tilt-y', (0.5 - (e.clientY - r.top) / r.height) * 3 + 'deg');
        });
      };
      card.onpointerleave = () => {
        cancelAnimationFrame(frame);
        frame = 0;
        card.style.removeProperty('--tilt-x');
        card.style.removeProperty('--tilt-y');
      };
    }
  }
  function filter(value, animate = true) {
    visible = [];
    for (const tab of all('button', tabs))
      tab.setAttribute('aria-pressed', String(tab.dataset.group === value));
    for (const card of cards) {
      card.hidden =
        value === 'recent' ? !recent.includes(card) : value !== 'all' && card.dataset.kind !== value;
      card.style.order = value === 'recent' ? recent.indexOf(card) : '';
      if (card.hidden) continue;
      visible.push(card);
      if (animate && !motion.matches) {
        card.animate(
          [
            { transform: 'translateY(6px)', opacity: 0.4 },
            { transform: 'none', opacity: 1 },
          ],
          {
            duration: 190,
            delay: Math.min(visible.length - 1, 5) * 20,
            easing: 'ease-out',
            fill: 'backwards',
          },
        );
      }
    }
    count.textContent = visible.length + (games ? ' 款游戏' : ' 组资源');
    history.replaceState({ ...history.state, catalog: value }, '');
  }
  for (const tab of all('[data-group]', tabs)) tab.onclick = () => filter(tab.dataset.group);
  const initial = all('[data-group]', tabs).find(
    (tab) => !tab.hidden && tab.dataset.group === history.state?.catalog,
  );
  filter(initial?.dataset.group || 'all', false);
  slider(tabs);
  if (games) return;

  const modal = $('.home-dialog');
  const { stage, toolbar, pane, picture, reset, zoomed } = homeUI.viewer();
  const counter = document.createElement('span');
  counter.setAttribute('aria-live', 'polite');
  const downloads = document.createElement('div');
  downloads.className = 'catalog-actions';
  const prev = button('‹', '上一张', () => move(-1)),
    next = button('›', '下一张', () => move(1));
  let index = 0;
  toolbar.prepend(prev, counter, next);
  stage.append(downloads);
  document.addEventListener('click', (e) => {
    const link = e.target.closest('a.catalog-action.primary');
    if (!link) return;
    link.classList.add('sent');
    setTimeout(() => link.classList.remove('sent'), 650);
    homeUI.toast('已请求下载 PPT');
  });
  function move(by) {
    reset();
    index = (index + by + visible.length) % visible.length;
    const card = visible[index];
    const thumbnail = $('img', card);
    const url = fullImage(thumbnail);
    picture.alt = thumbnail.alt;
    picture.onerror = () => {
      picture.onerror = null;
      picture.src = thumbnail.src;
    };
    picture.src = url;
    counter.textContent = index + 1 + ' / ' + visible.length;
    prev.disabled = next.disabled = visible.length < 2;
    downloads.replaceChildren(...all('.catalog-action', card).map((a) => a.cloneNode(true)));
    modal.setAttribute('aria-label', picture.alt);
  }
  function fullImage(thumbnail) {
    return thumbnail.src
      .replace('/research-figures-cover-card.webp', '/research-figures-cover.jpg')
      .replace('-card.webp', '.png');
  }
  for (const card of cards) {
    const trigger = $('[data-zoom]', card);
    homeUI.warmImage(trigger, fullImage($('img', card)));
    trigger.onclick = () => {
      index = visible.indexOf(card);
      move(0);
      show(stage);
    };
  }
  modal.addEventListener('keydown', (e) => {
    if (zoomed()) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      move(e.key === 'ArrowLeft' ? -1 : 1);
    }
  });
  let start;
  pane.addEventListener(
    'touchstart',
    (e) => {
      start = e.touches.length === 1 ? e.touches[0] : null;
    },
    { passive: true },
  );
  pane.addEventListener('touchend', (e) => {
    if (!start || zoomed() || visible.length < 2) return;
    const dx = e.changedTouches[0].clientX - start.clientX,
      dy = e.changedTouches[0].clientY - start.clientY;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) move(dx > 0 ? -1 : 1);
    start = null;
  });
})();
