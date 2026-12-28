// User preferences and scores stay in this browser.
const homeUI = (() => {
  const $ = (s, el = document) => el.querySelector(s);
  const all = (s, el = document) => Array.from(el.querySelectorAll(s));
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  function get(key, fallback = '') {
    try {
      return localStorage.getItem(key) ?? fallback;
    } catch {
      return fallback;
    }
  }
  function put(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch {}
  }
  function watch(el, callback, margin = '0px') {
    let visible = false;
    const sync = () => callback(visible && !document.hidden);
    new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        sync();
      },
      { rootMargin: margin },
    ).observe(el);
    document.addEventListener('visibilitychange', sync);
    motion.addEventListener('change', sync);
    window.addEventListener('pageshow', sync);
  }
  function button(text, label, fn) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = text;
    b.title = label;
    b.setAttribute('aria-label', label);
    b.addEventListener('click', fn);
    return b;
  }
  // One moving plate follows the active tab. Multi-select keeps secondary
  // selections highlighted even as the plate travels to the next option.
  function slider(container) {
    let current;
    const plate = document.createElement('i');
    plate.setAttribute('aria-hidden', 'true');
    plate.className = 'tab-plate';
    container.classList.add('sliding-tabs');
    container.prepend(plate);
    function sync() {
      if (current?.getAttribute('aria-pressed') !== 'true') current = $('[aria-pressed=true]', container);
      plate.hidden = !current;
      if (!current) return;
      const x = current.offsetLeft,
        y = current.offsetTop;
      plate.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)';
      plate.style.width = current.offsetWidth + 'px';
      plate.style.height = current.offsetHeight + 'px';
    }
    function edges() {
      const end = container.scrollWidth - container.clientWidth;
      container.classList.toggle('fade-start', container.scrollLeft > 1);
      container.classList.toggle('fade-end', container.scrollLeft < end - 1);
    }
    container.addEventListener('scroll', edges, { passive: true });
    container.addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (!btn) return;
      current = btn;
      sync();
      if (container.scrollWidth > container.clientWidth) {
        container.scrollTo({
          left: btn.offsetLeft + (btn.offsetWidth - container.clientWidth) / 2,
          behavior: motion.matches ? 'instant' : 'smooth',
        });
      }
    });
    new MutationObserver(sync).observe(container, {
      subtree: true,
      attributes: true,
      attributeFilter: ['aria-pressed'],
    });
    const observer = new ResizeObserver(() => {
      sync();
      edges();
    });
    [container, ...all('button', container)].forEach((el) => observer.observe(el));
    sync();
  }
  const dialog = document.createElement('dialog');
  dialog.className = 'home-dialog';
  dialog.setAttribute('aria-label', '查看详情');
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close();
  });
  document.body.append(dialog);
  function show(content) {
    const close = button('×', '关闭', () => dialog.close());
    close.className = 'close-popup';
    dialog.replaceChildren(close, content);
    dialog.showModal();
  }
  const notice = document.createElement('div');
  notice.className = 'home-notice';
  notice.setAttribute('role', 'status');
  document.body.append(notice);
  let timer;
  function toast(text) {
    clearTimeout(timer);
    notice.textContent = text;
    timer = setTimeout(() => {
      notice.textContent = '';
    }, 1800);
  }
  // Warm only the image the visitor has paused over, and honour Data Saver.
  function warmImage(trigger, url) {
    if (navigator.connection?.saveData || !matchMedia('(hover:hover)').matches) return;
    let timer, cached;
    function start() {
      clearTimeout(timer);
      if (cached) return;
      timer = setTimeout(() => {
        cached = new Image();
        cached.fetchPriority = 'low';
        cached.src = url;
        cached.onerror = () => {
          cached = null;
        };
      }, 300);
    }
    trigger.addEventListener('pointerenter', start);
    trigger.addEventListener('pointerleave', () => clearTimeout(timer));
  }
  function viewer() {
    const stage = document.createElement('div'),
      toolbar = document.createElement('div'),
      pane = document.createElement('div'),
      picture = new Image();
    stage.className = 'figure-viewer';
    toolbar.className = 'figure-tools';
    pane.className = 'figure-pane';
    picture.draggable = false;
    pane.append(picture);
    stage.append(toolbar, pane);
    let scale = 1,
      drag,
      baseWidth = 0;
    const less = button('−', '缩小', () => resize(scale / 1.55)),
      more = button('＋', '放大', () => resize(scale * 1.55)),
      fit = button('⤢', '还原大小', () => resize(1));
    toolbar.append(less, more, fit);
    function resize(next, x, y) {
      const before = picture.getBoundingClientRect(),
        r = pane.getBoundingClientRect();
      if (scale === 1) baseWidth = before.width;
      scale = baseWidth ? Math.max(1, Math.min(6, next)) : 1;
      const fx = ((x ?? r.left + r.width / 2) - before.left) / (before.width || 1);
      const fy = ((y ?? r.top + r.height / 2) - before.top) / (before.height || 1);
      pane.classList.toggle('magnified', scale > 1);
      pane.style.setProperty('--zoom-width', baseWidth * scale + 'px');
      less.disabled = fit.disabled = scale === 1;
      more.disabled = scale === 6;
      if (scale === 1) {
        pane.scrollTo(0, 0);
        return;
      }
      const rect = pane.getBoundingClientRect();
      pane.scrollLeft = picture.offsetWidth * fx - (x === undefined ? pane.clientWidth / 2 : x - rect.left);
      pane.scrollTop = picture.offsetHeight * fy - (y === undefined ? pane.clientHeight / 2 : y - rect.top);
    }
    resize(1);
    pane.addEventListener(
      'wheel',
      (e) => {
        if (e.ctrlKey || !e.deltaY) return;
        e.preventDefault();
        resize(scale * Math.exp(-Math.sign(e.deltaY) * 0.2), e.clientX, e.clientY);
      },
      { passive: false },
    );
    picture.onpointerdown = (e) => {
      if (scale === 1 || e.pointerType === 'touch' || e.button !== 0) return;
      drag = [e.clientX, e.clientY, pane.scrollLeft, pane.scrollTop];
      picture.setPointerCapture(e.pointerId);
      pane.classList.add('dragging');
    };
    picture.onpointermove = (e) => {
      if (!drag) return;
      pane.scrollTo(drag[2] + drag[0] - e.clientX, drag[3] + drag[1] - e.clientY);
    };
    picture.onlostpointercapture = () => {
      drag = null;
      pane.classList.remove('dragging');
    };
    picture.onclick = (e) => {
      if (scale === 1 && e.detail < 2) resize(2.3, e.clientX, e.clientY);
    };
    picture.ondblclick = () => resize(1);
    dialog.addEventListener('close', () => resize(1));
    window.addEventListener('resize', () => {
      if (dialog.open) resize(1);
    });
    return { stage, pane, picture, toolbar, reset: () => resize(1), zoomed: () => scale > 1 };
  }
  return { $, all, motion, get, put, watch, button, show, toast, slider, viewer, warmImage };
})();

(() => {
  const { $, motion, get, put, button, toast, watch } = homeUI;
  const root = document.documentElement;
  const body = document.body;
  const mast = $('.masthead');
  const deco = document.createElement('div');
  deco.className = 'ink-view';
  deco.setAttribute('aria-hidden', 'true');
  deco.innerHTML = '<i></i><b></b>';
  body.prepend(deco);
  const season = Math.floor(((new Date().getMonth() + 10) % 12) / 3);
  root.dataset.season = ['spring', 'summer', 'autumn', 'winter'][season];
  const theme = button('', '切换昼夜', () => {
    const flip = () => {
      root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
      put('kw.theme', root.dataset.theme);
      paint();
    };
    if (!document.startViewTransition || motion.matches || root.classList.contains('theme-reveal'))
      return flip();
    const rect = theme.getBoundingClientRect(),
      x = rect.left + rect.width / 2,
      y = rect.top + rect.height / 2;
    root.style.setProperty('--cx', x + 'px');
    root.style.setProperty('--cy', y + 'px');
    root.style.setProperty(
      '--reach',
      Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 'px',
    );
    root.classList.add('theme-reveal');
    document.startViewTransition(flip).finished.finally(() => root.classList.remove('theme-reveal'));
  });
  const paint = () => {
    const dark = root.dataset.theme === 'dark';
    theme.textContent = dark ? '☀' : '☾';
    theme.title = dark ? '切换日间' : '切换夜间';
    theme.setAttribute('aria-label', theme.title);
    $('meta[name=theme-color]').content = dark ? '#151722' : '#f8f8f4';
  };
  theme.className = 'daylight';
  $('.masthead__inner-wrap').append(theme);
  paint();
  // The layout follows window width without scaling text or click targets.
  const narrow = matchMedia('(max-width: 768px)');
  function layout() {
    body.classList.toggle('is-mobile-home-layout', narrow.matches);
    root.style.setProperty('--nav-h', mast.offsetHeight + 'px');
  }
  layout();
  narrow.addEventListener('change', layout);
  new ResizeObserver(layout).observe(mast);
  let frame = 0;
  document.addEventListener(
    'pointermove',
    (event) => {
      if (motion.matches || narrow.matches || frame || event.pointerType !== 'mouse') return;
      frame = requestAnimationFrame(() => {
        deco.style.transform =
          'translate3d(' +
          (event.clientX / innerWidth - 0.5) * 7 +
          'px,' +
          (event.clientY / innerHeight - 0.5) * 7 +
          'px,0)';
        frame = 0;
      });
    },
    { passive: true },
  );
  const top = button('↑', '返回顶部', () =>
    window.scrollTo({ top: 0, behavior: motion.matches ? 'instant' : 'smooth' }),
  );
  top.className = 'home-top';
  const docked = matchMedia('(max-width:1300px)');
  function dock() {
    if (docked.matches) theme.after(top);
    else body.append(top);
  }
  docked.addEventListener('change', dock);
  dock();
  document.addEventListener('visibilitychange', () => body.toggleAttribute('data-resting', document.hidden));
  // Keep only the most recent distinct game launches from this browser.
  function remember(event) {
    if (event.defaultPrevented || event.button > 1) return;
    const a = event.target.closest('.game-room a.catalog-cover,.game-room a.primary,[data-category=games] a');
    if (!a || a.origin !== location.origin) return;
    put(
      'kw.recent',
      [...new Set([a.pathname, ...get('kw.recent').split('|').filter(Boolean)])].slice(0, 3).join('|'),
    );
    window.dispatchEvent(new Event('recentgames'));
  }
  document.addEventListener('click', remember);
  document.addEventListener('auxclick', remember);
  function onScroll() {
    const y = window.scrollY;
    top.hidden = y < 400;
    mast.classList.toggle('has-progress', !top.hidden);
    top.style.setProperty(
      '--read',
      Math.min(
        100,
        Math.round((100 * y) / Math.max(1, document.documentElement.scrollHeight - innerHeight)),
      ) + '%',
    );
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  new ResizeObserver(onScroll).observe(body);
  onScroll();

  let taps = 0,
    lastTap = 0;
  // A tiny seasonal surprise, triggered only by deliberate interaction.
  theme.addEventListener('click', () => {
    const now = performance.now();
    taps = now - lastTap < 720 ? taps + 1 : 1;
    lastTap = now;
    if (taps === 4) {
      taps = 0;
      toast(['🌱 春有新题', '🪷 夏有灵感', '🍂 秋有收获', '❄ 冬有回音'][season]);
    }
  });
  const nav = $('#site-nav');
  const active = $('a[aria-current]', nav);
  const indicator = document.createElement('i');
  indicator.setAttribute('aria-hidden', 'true');
  nav.prepend(indicator);
  function moveTo(tab) {
    if (!tab) return;
    indicator.style.width = tab.offsetWidth + 'px';
    indicator.style.transform = 'translateX(' + tab.offsetLeft + 'px)';
    nav.querySelectorAll('a').forEach((a) => a.classList.toggle('is-lit', a === tab));
  }
  moveTo(active);
  requestAnimationFrame(() => nav.classList.add('ready'));
  nav.querySelectorAll('a').forEach((a) => {
    a.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'mouse') moveTo(a);
    });
    a.addEventListener('focus', () => moveTo(a));
    a.addEventListener('pointerdown', () => moveTo(a));
  });
  nav.addEventListener('pointerleave', () => moveTo(active));
  nav.addEventListener('focusout', () => moveTo(active));
  new ResizeObserver(() => moveTo(active)).observe(nav);
  function restore() {
    moveTo(active);
    root.dataset.theme = get('kw.theme') === 'dark' ? 'dark' : 'light';
    paint();
  }
  window.addEventListener('pageshow', restore);
  window.addEventListener('storage', (event) => {
    if (event.key === 'kw.theme') restore();
  });
  if (!body.classList.contains('is-fixed-scale-home')) return;
  const player = $('#author-avatar-turntable');
  const disc = $('.author__avatar-disc');
  const toggle = $('#author-avatar-slot');
  const audio = $('#author-avatar-audio');
  const volume = document.createElement('input');
  volume.type = 'range';
  volume.min = '0';
  volume.max = '100';
  volume.value = get('kw.volume', '42');
  volume.setAttribute('aria-label', '唱片音量');
  const volumeBox = document.createElement('label');
  volumeBox.className = 'volume';
  volumeBox.append('♪', volume);
  player.append(volumeBox);
  volume.oninput = () => {
    audio.volume = Number(volume.value) / 100;
    put('kw.volume', volume.value);
  };
  audio.volume = Number(volume.value) / 100;
  let angle = 0,
    speed = 0,
    previous = 0,
    anim = 0;
  function spin(now) {
    const dt = Math.min(now - previous, 60);
    previous = now;
    speed += ((audio.paused ? 0 : 1) - speed) * (1 - Math.exp(-dt / 320));
    angle = (angle + dt * 0.048 * speed) % 360;
    disc.style.transform = 'rotate(' + angle + 'deg)';
    anim = !motion.matches && (speed > 0.005 || !audio.paused) ? requestAnimationFrame(spin) : 0;
  }
  function state() {
    const playing = !audio.paused;
    player.classList.toggle('is-playing', playing);
    toggle.setAttribute('aria-pressed', String(playing));
    toggle.title = playing ? '暂停头像唱片' : '播放头像唱片';
    toggle.setAttribute('aria-label', toggle.title);
    if (!motion.matches && !anim && playing) anim = requestAnimationFrame(spin);
  }
  audio.addEventListener('play', state);
  audio.addEventListener('pause', state);
  motion.addEventListener('change', state);
  toggle.onclick = async () => {
    if (!audio.paused) return audio.pause();
    try {
      await audio.play();
    } catch {
      state();
      toast('暂时无法播放，请稍后再试');
    }
  };
  watch(player, (on) => {
    if (!on && anim) {
      cancelAnimationFrame(anim);
      anim = 0;
    }
    if (on) state();
  });
  state();
  const name = $('.author__name');
  if (name.textContent.trim() === 'Xulin Li') {
    name.classList.add('author-name');
    name.innerHTML =
      '<span class="author-name__xu">Xu</span><span class="author-name__lin">lin</span> <span class="author-name__li">Li</span>';
  }
})();
