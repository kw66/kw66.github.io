(() => {
  const { $, all, motion, show, get, put, watch, toast } = homeUI;
  const container = $('#sidebar-home-tools');
  const reels = all('[data-slot-reel]'),
    tracks = all('[data-slot-track]');
  const lever = $('#slot-machine-lever'),
    machine = $('#mascot-slot-machine');
  const fortune = $('#slot-machine-fortune'),
    score = $('#linkup-fortune');
  const mascotSources = Array.from(
    { length: 91 },
    (_, i) => '/images/mascots-webp/mascot-' + String(i + 1).padStart(2, '0') + '.webp',
  ).filter((s) => !s.endsWith('-43.webp'));
  const authorAvatarReelId = 'author-avatar-reel';
  const avatarState = {};
  let prefersReducedMotion = motion.matches,
    visible = false,
    initialized = false;
  const toolKey = 'kw66_home_sidebar_tool_v1';
  const isLinkupToolVisible = () => document.body.dataset.homeTool === 'linkup';
  const slotFortunes = [
    '适合改图',
    '适合投稿',
    '适合做实验',
    '适合写代码',
    '适合写稿',
    '适合看论文',
    '适合交流',
    '适合审稿',
  ];
  const slotVisual = { gapPx: 12 };
  // Existing reel geometry, avatar animation, and the six-pair game.
  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }

  function randomFrom(items) {
    return items[Math.floor(Math.random() * items.length)];
  }

  function shuffleInPlace(items) {
    for (let index = items.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(Math.random() * (index + 1));
      [items[index], items[swapIndex]] = [items[swapIndex], items[index]];
    }
    return items;
  }

  function getMascotIndex(src) {
    const match = /mascot-(\d+)\.(?:png|webp)$/i.exec(src || '');
    if (!match) return 0;
    return Math.max(Number.parseInt(match[1], 10) - 1, 0);
  }
  function finishAuthorAvatarSpin() {
    const reel = document.getElementById(authorAvatarReelId);
    if (!reel) return;
    reel.style.transition = 'none';
    reel.style.transform = 'translateX(0)';
    reel.offsetWidth;
    reel.style.transition = '';
  }

  function spinAuthorAvatar() {
    const turntable = document.getElementById('author-avatar-turntable');
    const reel = document.getElementById(authorAvatarReelId);
    if (!reel || turntable?.classList.contains('is-playing')) return;

    if (avatarState.timerId) {
      window.clearTimeout(avatarState.timerId);
      avatarState.timerId = null;
    }
    if (avatarState.animation) {
      avatarState.animation.cancel();
      avatarState.animation = null;
    }

    const frameCount = Math.max(reel.children.length, 1);
    const finalOffset = `${-(((frameCount - 1) / frameCount) * 100).toFixed(4)}%`;
    if (prefersReducedMotion || typeof reel.animate !== 'function') {
      const fallbackDuration = 720;
      reel.style.transition = `transform ${fallbackDuration}ms cubic-bezier(0.2, 0.9, 0.24, 1)`;
      reel.style.transform = `translateX(${finalOffset})`;
      avatarState.timerId = window.setTimeout(() => {
        finishAuthorAvatarSpin();
        avatarState.timerId = null;
      }, fallbackDuration + 40);
      return;
    }

    const positions = Array.from({ length: frameCount }, (_, index) => -((index / frameCount) * 100));
    const keyframes = positions.map((translate, index) => {
      const offsets = [0, 0.17, 0.34, 0.51, 0.68, 0.84, 1];
      const frame = {
        transform: `translateX(${translate.toFixed(4)}%)`,
        offset: offsets[Math.min(index, offsets.length - 1)],
      };
      if (index === 0) {
        frame.easing = 'cubic-bezier(0.42, 0, 0.88, 0.46)';
      } else if (index === frameCount - 2) {
        frame.easing = 'cubic-bezier(0.22, 0.9, 0.32, 1)';
      } else {
        frame.easing = 'linear';
      }
      return frame;
    });

    const animation = reel.animate(keyframes, {
      duration: 900,
      fill: 'forwards',
    });

    avatarState.animation = animation;
    animation.onfinish = () => {
      if (avatarState.animation !== animation) return;
      avatarState.animation = null;
      finishAuthorAvatarSpin();
    };
    animation.oncancel = () => {
      if (avatarState.animation === animation) {
        avatarState.animation = null;
      }
    };
  }
  function createSlotItem(src) {
    const item = document.createElement('div');
    item.className = 'slot-machine-item';
    const img = document.createElement('img');
    img.alt = '✦';
    img.decoding = 'async';
    img.loading = 'eager';
    img.src = src;
    // Keep an identifiable result if a request fails, without redrawing the prize.
    img.addEventListener(
      'error',
      () => {
        item.textContent = '🎲 ' + (getMascotIndex(src) + 1);
      },
      { once: true },
    );
    item.appendChild(img);
    return item;
  }

  function getSlotMetrics(reel) {
    const minReelWidth = 1;
    const reelWidth = Math.max(reel.clientWidth, minReelWidth);
    const gap = clamp(reelWidth * 0.035, 7, slotVisual.gapPx);
    const itemWidth = Math.min(reelWidth * 0.48, reelWidth - gap * 2 - 10);
    const pitch = itemWidth + gap;
    const centerOffset = (reelWidth - itemWidth) / 2;
    return {
      itemWidth,
      gap,
      pitch,
      centerOffset,
    };
  }

  function getSlotTranslate(metrics, targetIndex) {
    return metrics.centerOffset - targetIndex * metrics.pitch;
  }

  function applySlotMetrics(reel, track) {
    const metrics = getSlotMetrics(reel);
    reel.style.setProperty('--slot-item-width', `${metrics.itemWidth}px`);
    reel.style.setProperty('--slot-gap', `${metrics.gap}px`);
    return metrics;
  }

  function renderSlotTrack(track, sources) {
    const fragment = document.createDocumentFragment();
    track.innerHTML = '';
    sources.forEach((src) => {
      fragment.appendChild(createSlotItem(src));
    });
    track.appendChild(fragment);
  }
  function celebrate(icon, count) {
    if (prefersReducedMotion || !visible) return;
    for (let i = 0; i < count; i++) {
      const star = document.createElement('span');
      star.className = 'fortune-spark';
      star.setAttribute('aria-hidden', 'true');
      star.textContent = icon;
      star.style.left = 15 + Math.random() * 65 + '%';
      container.append(star);
      const x = Math.random() * 90 - 45;
      star.animate(
        [
          { opacity: 0, transform: 'translateY(10px)' },
          { opacity: 1, offset: 0.35 },
          { opacity: 0, transform: 'translate(' + x + 'px,-80px) rotate(18deg)' },
        ],
        { duration: 1000, delay: i * 55 },
      ).onfinish = () => star.remove();
    }
  }
  // Keep the original three-of-a-kind and pair rules. Flavor text is cosmetic.
  function outcome(picks) {
    const duplicate = picks.find((v, i) => picks.indexOf(v) !== i);
    const jackpot = new Set(picks).size === 1;
    const id = getMascotIndex(duplicate);
    let label = duplicate ? slotFortunes[id % slotFortunes.length] : '适合摸鱼';
    if (jackpot) label = '喜提 Accept';
    else if (duplicate && id % 9 === 1) label = '天选之人';
    else if (duplicate && id % 8 === 2) label = '实验突破';
    else if (!duplicate && Math.random() < 0.08) label = '慎跑实验';
    const icon =
      { '喜提 Accept': '🎉', 适合摸鱼: '🐟', 适合投稿: '✈', 实验突破: '🔥', 慎跑实验: '🌧', 天选之人: '✨' }[
        label
      ] || '✦';
    const text = icon + ' ' + label;
    fortune.textContent = text;
    fortune.dataset.luck = jackpot ? 'gold' : duplicate ? 'warm' : label === '慎跑实验' ? 'cloud' : 'water';
    reels.forEach((r, i) => r.classList.toggle('lucky', picks[i] === duplicate));
    celebrate(icon, jackpot ? 16 : duplicate ? 6 : 2);
    if (jackpot) toast('三连！今日科研运势满格');
    const today = new Date().toLocaleDateString('sv-SE');
    if (get('kw.draw.day') !== today) {
      put('kw.draw.day', today);
      put('kw.draw.first', text);
    }
    fortune.title = '今日首抽 · ' + get('kw.draw.first', text) + '，点击查看';
  }
  fortune.setAttribute('role', 'button');
  fortune.tabIndex = 0;
  fortune.setAttribute('aria-live', 'polite');
  fortune.title = '查看今天第一次的科研运势';
  fortune.onclick = () =>
    toast(
      get('kw.draw.day') === new Date().toLocaleDateString('sv-SE')
        ? '今日首抽 · ' + get('kw.draw.first')
        : '拉动摇杆，试试今天的科研运势',
    );
  fortune.onkeydown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fortune.click();
    }
  };
  let shapes = [],
    idle = 0,
    previous = 0,
    spinning = false,
    resumeTimer = 0;
  const positions = [0, 0, 0];
  const picks = tracks.map(() => randomFrom(mascotSources));
  const center = 2;
  function render(i) {
    const track = tracks[i];
    const sources = Array.from({ length: 6 }, () => randomFrom(mascotSources));
    sources[center] = picks[i];
    renderSlotTrack(track, sources);
    track.style.transition = 'none';
    track.style.transform = 'translateX(' + getSlotTranslate(shapes[i], center) + 'px)';
    positions[i] = 0;
  }
  function measure() {
    if (isLinkupToolVisible() || spinning || !reels[0].clientWidth) return;
    shapes = tracks.map((track, i) => applySlotMetrics(reels[i], track));
    tracks.forEach((t, i) => {
      if (t.children.length !== 6) render(i);
      else t.style.transform = 'translateX(' + (getSlotTranslate(shapes[i], center) + positions[i]) + 'px)';
    });
    start();
  }
  function drift(t) {
    const dt = previous ? Math.min(64, t - previous) : 0;
    previous = t;
    tracks.forEach((track, i) => {
      const m = shapes[i];
      positions[i] -= dt * 0.065;
      if (-positions[i] >= m.pitch) {
        track.firstElementChild.remove();
        track.append(createSlotItem(randomFrom(mascotSources)));
        positions[i] += m.pitch;
      }
      track.style.transform = 'translateX(' + (getSlotTranslate(m, center) + positions[i]) + 'px)';
    });
    idle = requestAnimationFrame(drift);
  }
  function stop() {
    cancelAnimationFrame(idle);
    idle = previous = 0;
  }
  function start() {
    if (
      !visible ||
      prefersReducedMotion ||
      isLinkupToolVisible() ||
      !shapes.length ||
      spinning ||
      resumeTimer ||
      idle
    )
      return;
    idle = requestAnimationFrame(drift);
  }
  reels.forEach((r, i) => {
    r.tabIndex = 0;
    r.setAttribute('role', 'button');
    r.setAttribute('aria-label', '放大第 ' + (i + 1) + ' 个表情');
    r.onclick = (e) => {
      if (spinning) return;
      const selected = e.target.closest('img') || $('img', tracks[i].children[center]);
      if (!selected) return;
      stop();
      const img = new Image();
      img.src = selected.src;
      img.alt = '科研运势表情';
      img.className = 'lucky-face';
      show(img);
      $('.home-dialog').addEventListener('close', start, { once: true });
    };
    r.onkeydown = (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        r.click();
      }
    };
  });
  lever.onclick = async () => {
    if (spinning || !shapes.length) return;
    spinning = true;
    stop();
    clearTimeout(resumeTimer);
    lever.classList.add('is-pulled');
    machine.classList.add('is-spinning');
    if (!prefersReducedMotion) spinAuthorAvatar();
    fortune.textContent = '抽取运势中…';
    await Promise.all(
      tracks.map(async (track, i) => {
        reels[i].classList.remove('lucky');
        const m = shapes[i],
          pool = Array.from({ length: 14 + i * 3 }, () => randomFrom(mascotSources));
        picks[i] = pool[pool.length - 2];
        renderSlotTrack(track, pool);
        const anim = track.animate(
          [1, pool.length - 2].map((index) => ({
            transform: 'translateX(' + getSlotTranslate(m, index) + 'px)',
          })),
          { duration: prefersReducedMotion ? 1 : 960 + 410 * i, easing: 'cubic-bezier(.12,.72,.15,1)' },
        );
        await anim.finished.catch(() => {});
        // Keep the loaded winning tile and its immediate neighbours in place.
        const winner = track.children[pool.length - 2];
        const tiles = [
          winner.previousElementSibling.previousElementSibling,
          winner.previousElementSibling,
          winner,
          winner.nextElementSibling,
        ];
        while (tiles.length < 6) tiles.push(createSlotItem(randomFrom(mascotSources)));
        track.replaceChildren(...tiles);
        positions[i] = 0;
        track.style.transform = 'translateX(' + getSlotTranslate(m, center) + 'px)';
      }),
    );
    spinning = false;
    lever.classList.remove('is-pulled');
    machine.classList.remove('is-spinning');
    outcome(picks);
    resumeTimer = setTimeout(() => {
      resumeTimer = 0;
      start();
    }, 10000);
    measure();
  };
  new ResizeObserver(measure).observe(reels[0]);
  const linkupConfig = {
    rows: 4,
    cols: 3,
  };
  const linkupPreviewTiming = {
    initialDelay: 680,
    faceUpDuration: 620,
    betweenDelay: 240,
  };
  const linkupState = {
    board: [],
    cells: [],
    matchedIndices: [],
    faceUpIndices: [],
    solved: false,
    busy: false,
    shuffling: false,
    hideTimerId: 0,
    matchTimerId: 0,
    restartLeverTimerId: 0,
    shuffleTimerIds: [],
    shuffleFrameIds: [],
    previewTimerIds: [],
    previewActive: false,
    previewIndex: -1,
    previewToken: 0,
    playerStarted: false,
  };
  function getLinkupPairCount() {
    return (linkupConfig.rows * linkupConfig.cols) / 2;
  }

  function getRemainingLinkupPairs() {
    return Math.max(Math.floor((linkupState.board.length - linkupState.matchedIndices.length) / 2), 0);
  }

  function buildLinkupDeck() {
    const sourcePool = mascotSources.slice();
    shuffleInPlace(sourcePool);
    const selectedSources = sourcePool.slice(0, getLinkupPairCount());
    const deck = selectedSources.concat(selectedSources);
    shuffleInPlace(deck);
    return deck;
  }

  function getLinkupShuffleMetrics(cellWidth) {
    const normalizedWidth = Math.max(cellWidth, 56);
    const gap = clamp(normalizedWidth * 0.08, 4, 8);
    const itemWidth = Math.min(normalizedWidth * 0.9, normalizedWidth - gap * 2 - 4);
    const pitch = itemWidth + gap;
    const centerOffset = (normalizedWidth - itemWidth) / 2;
    return {
      itemWidth,
      gap,
      pitch,
      centerOffset,
    };
  }

  function getLinkupShuffleTranslate(metrics, targetIndex) {
    return metrics.centerOffset - targetIndex * metrics.pitch;
  }

  function createLinkupShuffleItem(src) {
    const item = document.createElement('span');
    item.className = 'linkup-shuffle-item';
    const image = document.createElement('img');
    image.alt = '';
    image.decoding = 'async';
    image.loading = 'eager';
    image.src = src;
    item.appendChild(image);
    return item;
  }

  function renderLinkupShuffleTrack(track, sources) {
    const fragment = document.createDocumentFragment();
    track.innerHTML = '';
    sources.forEach((src) => {
      fragment.appendChild(createLinkupShuffleItem(src));
    });
    track.appendChild(fragment);
  }

  function clearLinkupTimers() {
    clearLinkupPreviewTimers();
    linkupState.previewActive = false;
    linkupState.previewIndex = -1;
    linkupState.previewToken += 1;
    if (linkupState.hideTimerId) {
      window.clearTimeout(linkupState.hideTimerId);
      linkupState.hideTimerId = 0;
    }
    if (linkupState.matchTimerId) {
      window.clearTimeout(linkupState.matchTimerId);
      linkupState.matchTimerId = 0;
    }
    if (linkupState.restartLeverTimerId) {
      window.clearTimeout(linkupState.restartLeverTimerId);
      linkupState.restartLeverTimerId = 0;
    }
    if (linkupState.shuffleTimerIds.length) {
      linkupState.shuffleTimerIds.forEach((timerId) => {
        window.clearTimeout(timerId);
      });
      linkupState.shuffleTimerIds = [];
    }
    if (linkupState.shuffleFrameIds.length) {
      linkupState.shuffleFrameIds.forEach((frameId) => {
        window.cancelAnimationFrame(frameId);
      });
      linkupState.shuffleFrameIds = [];
    }
    cleanupLinkupShuffleLayers();
  }

  function cleanupLinkupShuffleLayers() {
    const boardEl = document.getElementById('linkup-board');
    if (!boardEl) return;
    boardEl.querySelectorAll('.linkup-shuffle-layer').forEach((layer) => {
      layer.remove();
    });
    boardEl.querySelectorAll('.linkup-cell.is-shuffling').forEach((cell) => {
      cell.classList.remove('is-shuffling');
    });
  }

  function buildLinkupCard() {
    const card = document.createElement('span');
    card.className = 'linkup-card';

    const front = document.createElement('span');
    front.className = 'linkup-face linkup-face--front';
    const image = document.createElement('img');
    image.alt = '';
    image.decoding = 'async';
    image.loading = 'eager';
    front.appendChild(image);

    const back = document.createElement('span');
    back.className = 'linkup-face linkup-face--back';

    card.appendChild(front);
    card.appendChild(back);
    return card;
  }

  function createLinkupCell(index) {
    const cell = document.createElement('button');
    cell.type = 'button';
    cell.className = 'linkup-cell';
    cell.setAttribute('role', 'gridcell');
    cell.dataset.linkupIndex = String(index);
    const card = buildLinkupCard();
    cell.appendChild(card);
    cell._linkupFrontImage = card.querySelector('.linkup-face--front img');
    return cell;
  }

  function ensureLinkupBoardStructure(boardEl) {
    if (!boardEl) return [];
    if (boardEl.dataset.linkupBound !== 'true') {
      boardEl.dataset.linkupBound = 'true';
      boardEl.addEventListener('click', (event) => {
        const cell = event.target.closest('.linkup-cell');
        if (!cell || !boardEl.contains(cell)) return;
        handleLinkupCellClick(Number(cell.dataset.linkupIndex || 0));
      });
    }

    const expectedCount = linkupConfig.rows * linkupConfig.cols;
    let cells = Array.from(boardEl.querySelectorAll('.linkup-cell'));
    if (cells.length !== expectedCount) {
      const fragment = document.createDocumentFragment();
      for (let index = 0; index < expectedCount; index += 1) {
        fragment.appendChild(createLinkupCell(index));
      }
      boardEl.innerHTML = '';
      boardEl.appendChild(fragment);
      cells = Array.from(boardEl.querySelectorAll('.linkup-cell'));
    }
    linkupState.cells = cells;
    return cells;
  }

  function syncLinkupCell(cell, index) {
    const src = linkupState.board[index] || '';
    const isMatched = linkupState.matchedIndices.includes(index);
    const isSelected = linkupState.faceUpIndices.includes(index);
    const isFaceUp = isMatched || isSelected;
    cell.dataset.linkupIndex = String(index);
    cell.dataset.linkupSource = src;
    cell.setAttribute(
      'aria-label',
      '第 ' +
        (index + 1) +
        ' 张，' +
        (isMatched ? '已配对' : isFaceUp ? '表情 ' + (getMascotIndex(src) + 1) : '未翻开'),
    );
    cell.classList.toggle('is-faceup', isFaceUp);
    cell.classList.toggle('is-matched', isMatched);
    cell.classList.toggle('is-selected', !isMatched && isSelected);
    cell.classList.remove('is-cleared', 'is-shuffling');
    if (cell._linkupFrontImage && cell._linkupFrontImage.getAttribute('src') !== src) {
      cell._linkupFrontImage.setAttribute('src', src);
    }
  }

  function renderLinkupBoard() {
    const boardEl = document.getElementById('linkup-board');
    if (!boardEl) return;
    const cells = ensureLinkupBoardStructure(boardEl);
    cells.forEach((cell, index) => {
      syncLinkupCell(cell, index);
    });
  }

  function canRunLinkupPreview() {
    const previewOwnsFace =
      linkupState.previewActive &&
      linkupState.previewIndex >= 0 &&
      linkupState.faceUpIndices.length === 1 &&
      linkupState.faceUpIndices[0] === linkupState.previewIndex;
    const allCardsCovered = linkupState.faceUpIndices.length === 0 || previewOwnsFace;

    return (
      visible &&
      isLinkupToolVisible() &&
      !prefersReducedMotion &&
      !document.hidden &&
      linkupState.board.length > 0 &&
      !linkupState.playerStarted &&
      !linkupState.solved &&
      !linkupState.busy &&
      !linkupState.shuffling &&
      linkupState.matchedIndices.length === 0 &&
      allCardsCovered
    );
  }

  function clearLinkupPreviewTimers() {
    if (linkupState.previewTimerIds.length) {
      linkupState.previewTimerIds.forEach((timerId) => {
        window.clearTimeout(timerId);
      });
      linkupState.previewTimerIds = [];
    }
  }

  function stopLinkupPreview(resetPreviewFace = false) {
    const hadPreviewFace = linkupState.previewActive && linkupState.previewIndex >= 0;
    linkupState.previewToken += 1;
    clearLinkupPreviewTimers();
    linkupState.previewActive = false;
    linkupState.previewIndex = -1;

    if (resetPreviewFace && hadPreviewFace && !linkupState.playerStarted) {
      linkupState.faceUpIndices = [];
      renderLinkupBoard();
    }
  }

  function queueLinkupPreviewStep(token, index, delay) {
    const timerId = window.setTimeout(() => {
      linkupState.previewTimerIds = linkupState.previewTimerIds.filter((item) => item !== timerId);
      runLinkupPreviewStep(token, index);
    }, delay);
    linkupState.previewTimerIds.push(timerId);
  }

  function runLinkupPreviewStep(token, index) {
    if (!linkupState.previewActive || linkupState.previewToken !== token) return;
    if (!canRunLinkupPreview()) {
      stopLinkupPreview(true);
      return;
    }

    const normalizedIndex = index % linkupState.board.length;
    linkupState.previewIndex = normalizedIndex;
    linkupState.faceUpIndices = [normalizedIndex];
    renderLinkupBoard();

    const revealTimerId = window.setTimeout(() => {
      linkupState.previewTimerIds = linkupState.previewTimerIds.filter((item) => item !== revealTimerId);
      if (!linkupState.previewActive || linkupState.previewToken !== token || linkupState.playerStarted)
        return;
      linkupState.faceUpIndices = [];
      linkupState.previewIndex = -1;
      renderLinkupBoard();
      queueLinkupPreviewStep(token, normalizedIndex + 1, linkupPreviewTiming.betweenDelay);
    }, linkupPreviewTiming.faceUpDuration);
    linkupState.previewTimerIds.push(revealTimerId);
  }

  function startLinkupPreview() {
    if (linkupState.previewActive || !canRunLinkupPreview()) return;
    linkupState.previewActive = true;
    linkupState.previewToken += 1;
    const token = linkupState.previewToken;
    queueLinkupPreviewStep(token, 0, linkupPreviewTiming.initialDelay);
  }

  function applyLinkupDeck(nextDeck) {
    const shell = document.getElementById('mascot-linkup-shell');
    clearScore();
    linkupState.board = nextDeck.slice();
    linkupState.matchedIndices = [];
    linkupState.faceUpIndices = [];
    linkupState.solved = false;
    linkupState.busy = false;
    linkupState.shuffling = false;
    linkupState.playerStarted = false;
    if (shell) {
      shell.classList.remove('is-solved', 'is-shuffling');
    }
    cleanupLinkupShuffleLayers();
    renderLinkupBoard();
    startLinkupPreview();
  }

  function animateLinkupShuffle(nextDeck) {
    const shell = document.getElementById('mascot-linkup-shell');
    const boardEl = document.getElementById('linkup-board');
    const cells = boardEl ? Array.from(boardEl.querySelectorAll('.linkup-cell')) : [];

    if (!shell || !boardEl || cells.length !== nextDeck.length || !cells.length) {
      applyLinkupDeck(nextDeck);
      return;
    }

    stopLinkupPreview(true);
    linkupState.faceUpIndices = [];
    linkupState.matchedIndices = [];
    linkupState.solved = false;
    linkupState.busy = true;
    linkupState.shuffling = true;
    linkupState.playerStarted = false;
    shell.classList.remove('is-solved');
    shell.classList.add('is-shuffling');
    spinAuthorAvatar();

    const baseMetrics = getLinkupShuffleMetrics(cells[0].clientWidth);
    const preparedTracks = [];
    let settledCount = 0;
    cells.forEach((cell, index) => {
      cell.classList.remove('is-faceup', 'is-selected', 'is-matched', 'is-cleared');
      cell.classList.add('is-shuffling');

      const layer = document.createElement('span');
      layer.className = 'linkup-shuffle-layer';
      const track = document.createElement('span');
      track.className = 'linkup-shuffle-track';
      layer.appendChild(track);
      cell.appendChild(layer);

      layer.style.setProperty('--linkup-shuffle-item-width', `${baseMetrics.itemWidth}px`);
      layer.style.setProperty('--linkup-shuffle-gap', `${baseMetrics.gap}px`);

      const sequenceLength = 6 + (index % 3);
      const sequence = [];
      for (let pointer = 0; pointer < sequenceLength; pointer += 1) {
        sequence.push(randomFrom(mascotSources));
      }

      const target = nextDeck[index];
      const finalSideSources = [randomFrom(mascotSources), randomFrom(mascotSources)];
      sequence.push(finalSideSources[0], target, finalSideSources[1]);
      renderLinkupShuffleTrack(track, sequence);

      track.style.transition = 'none';
      track.style.transform = `translate3d(${getLinkupShuffleTranslate(baseMetrics, 1)}px, 0, 0)`;

      const duration = prefersReducedMotion ? 150 : 760 + (index % 3) * 110 + Math.floor(index / 3) * 85;
      const targetIndex = sequence.length - 2;
      preparedTracks.push(() => {
        track.style.transition = `transform ${duration}ms cubic-bezier(0.08, 0.86, 0.18, 1)`;
        track.style.transform = `translate3d(${getLinkupShuffleTranslate(baseMetrics, targetIndex)}px, 0, 0)`;
      });

      let settled = false;
      const settle = () => {
        if (settled) return;
        settled = true;
        track.removeEventListener('transitionend', handleSettle);
        if (layer.parentNode === cell) {
          cell.removeChild(layer);
        }
        cell.classList.remove('is-shuffling');
        settledCount += 1;
        if (settledCount === cells.length) {
          linkupState.shuffleTimerIds.forEach((timerId) => {
            window.clearTimeout(timerId);
          });
          linkupState.shuffleTimerIds = [];
          applyLinkupDeck(nextDeck);
        }
      };

      const handleSettle = (event) => {
        if (event.target !== track) return;
        settle();
      };

      track.addEventListener('transitionend', handleSettle);
      const fallbackTimer = window.setTimeout(settle, duration + 180);
      linkupState.shuffleTimerIds.push(fallbackTimer);
    });

    const startFrameId = window.requestAnimationFrame(() => {
      const playFrameId = window.requestAnimationFrame(() => {
        linkupState.shuffleFrameIds = [];
        preparedTracks.forEach((startTrackAnimation) => {
          startTrackAnimation();
        });
      });
      linkupState.shuffleFrameIds.push(playFrameId);
    });
    linkupState.shuffleFrameIds.push(startFrameId);
  }

  function finishLinkupGame() {
    const shell = document.getElementById('mascot-linkup-shell');
    linkupState.solved = true;
    gameOver();
    linkupState.busy = false;
    linkupState.faceUpIndices = [];
    if (shell) {
      shell.classList.add('is-solved');
    }
    renderLinkupBoard();
  }

  function resolveMatchedLinkupPair(firstIndex, secondIndex) {
    linkupState.matchTimerId = window.setTimeout(
      () => {
        linkupState.matchTimerId = 0;
        linkupState.matchedIndices = linkupState.matchedIndices.concat([firstIndex, secondIndex]);
        linkupState.faceUpIndices = [];
        linkupState.busy = false;

        if (getRemainingLinkupPairs() === 0) {
          finishLinkupGame();
          return;
        }

        renderLinkupBoard();
      },
      prefersReducedMotion ? 120 : 530,
    );
  }

  function handleLinkupCellClick(index) {
    if (linkupState.previewActive) {
      stopLinkupPreview(true);
    }
    if (
      linkupState.solved ||
      linkupState.busy ||
      linkupState.shuffling ||
      linkupState.matchedIndices.includes(index)
    )
      return;
    if (linkupState.faceUpIndices.includes(index)) return;

    if (!linkupState.playerStarted) {
      linkupState.playerStarted = true;
      clockState();
      displayScore();
    }
    linkupState.faceUpIndices = linkupState.faceUpIndices.concat(index);
    renderLinkupBoard();

    if (linkupState.faceUpIndices.length < 2) {
      return;
    }

    turns++;
    const [firstIndex, secondIndex] = linkupState.faceUpIndices;
    linkupState.busy = true;

    if (linkupState.board[firstIndex] === linkupState.board[secondIndex]) {
      combo++;
      displayScore();
      combine(firstIndex, secondIndex);
      if (combo > 1) celebrate('✦', combo);
      resolveMatchedLinkupPair(firstIndex, secondIndex);
      return;
    }

    combo = 0;
    displayScore();
    if (!prefersReducedMotion)
      for (const i of [firstIndex, secondIndex])
        linkupState.cells[i].animate(
          [
            { transform: 'translateX(0)' },
            { transform: 'translateX(-3px)' },
            { transform: 'translateX(3px)' },
            { transform: 'translateX(0)' },
          ],
          { delay: 280, duration: 210 },
        );
    linkupState.hideTimerId = window.setTimeout(
      () => {
        linkupState.hideTimerId = 0;
        linkupState.faceUpIndices = [];
        linkupState.busy = false;
        renderLinkupBoard();
      },
      prefersReducedMotion ? 120 : 680,
    );
  }

  function resetLinkupGame(options = {}) {
    clearScore();
    const nextDeck = buildLinkupDeck();
    clearLinkupTimers();
    if (options.animate && !prefersReducedMotion) {
      animateLinkupShuffle(nextDeck);
      return;
    }
    applyLinkupDeck(nextDeck);
  }

  function initLinkupGame() {
    const boardEl = document.getElementById('linkup-board');
    const restartButton = document.getElementById('linkup-restart');
    if (!boardEl || !restartButton) return;

    restartButton.addEventListener('click', () => {
      if (linkupState.shuffling) return;
      restartButton.classList.add('is-pulled');
      resetLinkupGame({ animate: true });
      if (linkupState.restartLeverTimerId) {
        window.clearTimeout(linkupState.restartLeverTimerId);
      }
      linkupState.restartLeverTimerId = window.setTimeout(
        () => {
          restartButton.classList.remove('is-pulled');
          linkupState.restartLeverTimerId = 0;
        },
        prefersReducedMotion ? 40 : 220,
      );
    });
    resetLinkupGame();
  }
  let turns = 0,
    combo = 0,
    elapsed = 0,
    since = 0,
    clock = 0;
  const seconds = () => Math.floor((elapsed + (since ? performance.now() - since : 0)) / 1000);
  function displayScore() {
    score.textContent = turns + ' 步 · ' + seconds() + ' 秒' + (combo > 1 ? ' · ' + combo + ' 连击' : '');
  }
  function clockState() {
    clearInterval(clock);
    if (since) elapsed += performance.now() - since;
    since = 0;
    if (visible && isLinkupToolVisible() && linkupState.playerStarted && !linkupState.solved) {
      since = performance.now();
      clock = setInterval(displayScore, 1000);
    }
  }
  function clearScore() {
    clearInterval(clock);
    turns = combo = elapsed = since = 0;
    score.textContent = get('kw.pairs.best')
      ? '最佳 ' + get('kw.pairs.best') + ' 步 · ' + get('kw.pairs.time') + ' 秒'
      : '翻开两张，找出相同表情';
  }
  function gameOver() {
    clockState();
    const best = Number(get('kw.pairs.best')) || Infinity;
    if (turns < best || (turns === best && seconds() < Number(get('kw.pairs.time')))) {
      put('kw.pairs.best', turns);
      put('kw.pairs.time', seconds());
    }
    score.textContent = '通关 · ' + turns + ' 步 · ' + seconds() + ' 秒';
    toast('历史最佳 ' + get('kw.pairs.best', turns) + ' 步 · ' + get('kw.pairs.time', seconds()) + ' 秒');
    celebrate('✦', 10);
  }
  function combine(a, b) {
    if (prefersReducedMotion) return;
    const pair = [linkupState.cells[a], linkupState.cells[b]];
    const [x, y] = pair.map((c) => c.getBoundingClientRect());
    pair.forEach((cell, i) => {
      const sign = i ? -1 : 1;
      cell.animate(
        [
          { transform: 'none', opacity: 1 },
          {
            transform:
              'translate(' + ((y.x - x.x) * sign) / 2 + 'px,' + ((y.y - x.y) * sign) / 2 + 'px) scale(.3)',
            opacity: 0,
          },
        ],
        { delay: 250, duration: 270, easing: 'ease-in' },
      );
    });
  }
  function activate() {
    stop();
    stopLinkupPreview(true);
    clockState();
    if (!visible) return;
    if (isLinkupToolVisible()) {
      if (!initialized) {
        initLinkupGame();
        initialized = true;
      } else startLinkupPreview();
    } else measure();
  }
  function choose(tool) {
    document.body.dataset.homeView = 'home';
    document.body.dataset.homeTool = tool;
    container.dataset.selectedTool = tool;
    all('[data-home-tool]', container).forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.homeTool === tool));
      b.classList.toggle('is-active', b.dataset.homeTool === tool);
    });
    activate();
  }
  all('[data-home-tool]', container).forEach(
    (b) =>
      (b.onclick = () => {
        put(toolKey, b.dataset.homeTool);
        choose(b.dataset.homeTool);
      }),
  );
  choose(get(toolKey) === 'linkup' ? 'linkup' : 'slot');
  watch(container, (on) => {
    visible = on;
    prefersReducedMotion = motion.matches;
    activate();
  });
})();
