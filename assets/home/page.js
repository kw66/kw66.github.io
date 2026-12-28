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
    const observer = new ResizeObserver(sync);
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
  return { $, all, motion, get, put, watch, button, show, toast, slider };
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
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    put('kw.theme', root.dataset.theme);
    paint();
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
  body.append(top);
  let last = 0;
  function onScroll() {
    const y = window.scrollY;
    top.hidden = y < 400;
    if (Math.abs(y - last) < 7 && y > 64) return;
    mast.classList.toggle('nav-hidden', narrow.matches && y > 100 && y > last);
    last = y;
  }
  window.addEventListener('scroll', onScroll, { passive: true });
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
