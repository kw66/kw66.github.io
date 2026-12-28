(() => {
  const { $, all, motion, slider, show, button } = homeUI;
  const tabs = $('.catalog-tabs');
  const cards = all('.catalog-card');
  const games = !!$('.game-room');
  const count = $('.catalog-count');
  let visible = cards;
  function filter(value, animate = true) {
    visible = [];
    for (const tab of all('button', tabs))
      tab.setAttribute('aria-pressed', String(tab.dataset.group === value));
    for (const card of cards) {
      card.hidden = value !== 'all' && card.dataset.kind !== value;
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
  const initial = all('[data-group]', tabs).find((tab) => tab.dataset.group === history.state?.catalog);
  filter(initial?.dataset.group || 'all', false);
  slider(tabs);
  if (games) return;

  const modal = $('.home-dialog');
  const stage = document.createElement('div');
  stage.className = 'figure-viewer';
  const toolbar = document.createElement('div');
  toolbar.className = 'figure-tools';
  const counter = document.createElement('span');
  counter.setAttribute('aria-live', 'polite');
  const pane = document.createElement('div');
  pane.className = 'figure-pane';
  const picture = new Image();
  picture.draggable = false;
  pane.append(picture);
  const downloads = document.createElement('div');
  downloads.className = 'catalog-actions';
  let index = 0,
    magnified = false;
  const prev = button('‹', '上一张', () => move(-1));
  const next = button('›', '下一张', () => move(1));
  const zoom = button('＋', '放大', () => magnify());
  function magnify(x = 0.5, y = 0.5) {
    magnified = !magnified;
    pane.classList.toggle('magnified', magnified);
    zoom.textContent = magnified ? '−' : '＋';
    zoom.title = magnified ? '还原' : '放大';
    zoom.setAttribute('aria-label', zoom.title);
    if (magnified) {
      pane.scrollLeft = pane.scrollWidth * x - pane.clientWidth / 2;
      pane.scrollTop = pane.scrollHeight * y - pane.clientHeight / 2;
    } else pane.scrollTo(0, 0);
  }
  picture.onclick = (e) => {
    const r = picture.getBoundingClientRect();
    magnify((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
  };
  toolbar.append(prev, counter, next, zoom);
  stage.append(toolbar, pane, downloads);
  function move(by) {
    if (magnified) magnify();
    index = (index + by + visible.length) % visible.length;
    const card = visible[index];
    const thumbnail = $('img', card);
    const url = thumbnail.src
      .replace('/research-figures-cover-card.webp', '/research-figures-cover.jpg')
      .replace('-card.webp', '.png');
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
  for (const card of cards) {
    $('[data-zoom]', card).onclick = () => {
      index = visible.indexOf(card);
      move(0);
      show(stage);
    };
  }
  modal.addEventListener('keydown', (e) => {
    if (magnified) return;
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
    if (!start || magnified || visible.length < 2) return;
    const dx = e.changedTouches[0].clientX - start.clientX,
      dy = e.changedTouches[0].clientY - start.clientY;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) move(dx > 0 ? -1 : 1);
    start = null;
  });
})();
