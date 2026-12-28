(() => {
  const { $, all, motion, button, toast, show } = homeUI;
  const entries = all('[data-paper-tags]'),
    chips = all('[data-filter-tag]');
  const year = $('#paper-year');
  const constraints = $('#constraints');
  const selected = new Set();
  let venue = '',
    panelTimer;
  const overview = document.createElement('aside');
  overview.className = 'paper-hover';
  overview.hidden = true;
  document.body.append(overview);
  const venues = {
    CVPR: 'Proceedings of the IEEE/CVF Conference on Computer Vision and Pattern Recognition',
    ICCV: 'Proceedings of the IEEE/CVF International Conference on Computer Vision',
    ECCV: 'European Conference on Computer Vision',
    PRCV: 'Chinese Conference on Pattern Recognition and Computer Vision',
    IJCAI: 'International Joint Conference on Artificial Intelligence',
    'IEEE TCSVT': 'IEEE Transactions on Circuits and Systems for Video Technology',
    AAAI: 'Proceedings of the AAAI Conference on Artificial Intelligence',
    ICPRAI: 'International Conference on Pattern Recognition and Artificial Intelligence',
  };
  function bib(p) {
    const isJournal = p.venue === 'IEEE TCSVT';
    const field = isJournal ? 'journal' : 'booktitle';
    const key =
      p.authors.split(',')[0].split(' ').pop() +
      p.year +
      p.title.replace('R²TUA', 'R2TUA').match(/[a-z0-9]+/i)[0];
    const title = p.title.replace('R²TUA', 'R$^2$TUA');
    const values = {
      title: '{' + title + '}',
      author: p.authors.split(', ').join(' and '),
      [field]: venues[p.venue] || p.venue,
      year: p.year,
    };
    if (p.url?.startsWith('https://doi.org/')) values.doi = p.url.split('doi.org/')[1];
    else if (p.url?.includes('10.1007/')) values.doi = p.url.slice(p.url.indexOf('10.1007/'));
    if (p.venue === 'IJCAI' && p.year === '2025') values.pages = '1467--1475';
    if (p.url) values.url = p.url;
    return (
      '@' +
      (isJournal ? 'article' : 'inproceedings') +
      '{' +
      key +
      ',\n' +
      Object.entries(values)
        .map(([k, v]) => '  ' + k + ' = {' + v + '}')
        .join(',\n') +
      '\n}'
    );
  }
  const viewer = homeUI.viewer();
  function openFigure(p) {
    dismiss();
    viewer.picture.alt = p.title + ' · 论文配图';
    viewer.picture.src =
      '/images/works/research-figures/' + p.figure + (p.figure === 'anfi' ? '-card.png' : '.png');
    show(viewer.stage);
  }
  async function copy(text, label, control) {
    try {
      await navigator.clipboard.writeText(text);
      toast(label + '已复制');
      if (control) {
        if (!control.classList.contains('done')) control.dataset.icon = control.innerHTML;
        control.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12l5 5L20 6"/></svg>';
        control.classList.add('done');
        clearTimeout(control.restore);
        control.restore = setTimeout(() => {
          control.innerHTML = control.dataset.icon;
          control.classList.remove('done');
        }, 1300);
      }
    } catch {
      const box = document.createElement('textarea');
      box.readOnly = true;
      box.value = text;
      box.setAttribute('aria-label', '请手动复制' + label);
      show(box);
      box.focus();
      box.select();
    }
  }
  function dismiss() {
    clearTimeout(panelTimer);
    overview.hidden = true;
  }
  function preview(p) {
    const div = document.createElement('div');
    div.className = 'paper-preview';
    if (p.figure) {
      const img = new Image();
      img.alt = p.title + ' · 论文配图';
      img.src =
        '/images/works/research-figures/' + p.figure + (p.figure === 'anfi' ? '-card.png' : '-card.webp');
      div.append(img);
    }
    return div;
  }
  function peek(p, el) {
    dismiss();
    if (!matchMedia('(hover:hover) and (min-width: 820px)').matches) return;
    panelTimer = setTimeout(() => {
      const r = el.getBoundingClientRect();
      overview.replaceChildren(preview(p));
      overview.hidden = false;
      const place = () => {
        const above = r.top - overview.offsetHeight - 10;
        const top = above > 65 ? above : Math.min(innerHeight - overview.offsetHeight - 10, r.bottom + 10);
        overview.style.top = Math.max(6, top) + 'px';
      };
      place();
      $('img', overview)?.addEventListener('load', place, { once: true });
      overview.style.left = Math.min(innerWidth - overview.offsetWidth - 24, r.left) + 'px';
    }, 400);
  }
  addEventListener('resize', dismiss);
  addEventListener('scroll', dismiss, { passive: true });
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') dismiss();
  });
  const papers = entries.map((el) => {
    const entry = $('.paper-entry', el),
      title = $('.work-title', el),
      meta = $('.work-meta', el);
    const authors = $('.work-authors', el),
      actions = $('.paper-actions', el);
    const link = $('a.paper-link-button', actions);
    const [, conference, date, honor] = meta.textContent.trim().match(/^(.+?) (\d{4})(.*)$/);
    const p = {
      el,
      venue: conference,
      year: date,
      authors: authors.textContent.trim(),
      title: title.textContent.trim().replace(/[“”]/g, '').replace('R2TUA', 'R²TUA'),
      url: link?.textContent.includes('论文') ? link.href : null,
      tags: el.dataset.paperTags.split(','),
      figure: el.dataset.figure,
    };
    const heading = document.createElement('a');
    heading.href = p.url || link.href;
    heading.target = '_blank';
    heading.rel = 'noopener noreferrer';
    heading.innerHTML = title.innerHTML.replace(/[“”]/g, '');
    if (!p.url) heading.title = '查看项目';
    title.replaceChildren(heading);
    if (p.figure) heading.onpointerenter = () => peek(p, heading);
    heading.onpointerleave = dismiss;
    heading.onblur = dismiss;
    heading.onclick = dismiss;
    const info = button(conference + ' ' + date, '按 ' + conference + ' 筛选', () => {
      venue = venue === conference ? '' : conference;
      apply(true);
      $('.publications-heading').scrollIntoView({ block: 'nearest' });
    });
    info.className = 'venue';
    meta.replaceChildren(info);
    if (honor.trim()) {
      const mark = document.createElement('span');
      mark.className = 'honor ' + (honor.includes('Oral') ? 'oral' : 'highlight');
      mark.textContent = honor.trim();
      meta.append(mark);
    }
    const copyTitle = button('', '复制标题', () => copy(p.title, '标题', copyTitle));
    copyTitle.innerHTML =
      '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="13" rx="2"/><path d="M15 5V4a1 1 0 0 0-1-1H5a2 2 0 0 0-2 2v10a1 1 0 0 0 1 1h1"/></svg>';
    const tools = [copyTitle, button('BibTeX', '复制 BibTeX', () => copy(bib(p), 'BibTeX'))];
    if (p.figure) {
      const zoom = button('', '预览论文配图', () => openFigure(p));
      homeUI.warmImage(
        zoom,
        '/images/works/research-figures/' + p.figure + (p.figure === 'anfi' ? '-card.png' : '.png'),
      );
      zoom.removeAttribute('title');
      zoom.innerHTML =
        '<svg aria-hidden="true" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="9" r="1.5"/><path d="M4 18l5-5 3 3 4-5 5 6"/></svg>';
      zoom.onpointerenter = () => peek(p, zoom);
      zoom.onpointerleave = dismiss;
      tools.unshift(zoom);
    }
    for (const tool of tools) {
      tool.className = 'paper-link-button';
      actions.append(tool);
    }
    const row = document.createElement('span');
    row.className = 'paper-tail';
    row.append(meta);
    const tags = $('.paper-tags', entry);
    if (tags) row.append(tags);
    row.append(actions);
    entry.replaceChildren(title, authors, row);
    return p;
  });
  for (const date of new Set(papers.map((p) => p.year))) year.add(new Option(date, date));
  for (const c of chips) {
    const tag = c.dataset.filterTag,
      scope = tag === 'all';
    if (scope) c.title = '清除所有条件';
    c.append(' ' + papers.filter((p) => tag === 'all' || p.tags.includes(tag)).length);
    c.onclick = () => {
      if (scope) {
        selected.clear();
        venue = '';
        year.value = '';
      } else {
        if (selected.has(tag)) selected.delete(tag);
        else selected.add(tag);
      }
      apply(true);
    };
  }
  year.onchange = () => {
    apply(true);
  };
  $('#reset-papers').onclick = () => $('[data-filter-tag="all"]').click();
  function apply(animate = false) {
    dismiss();
    let count = 0;
    const active = Array.from(selected);
    papers.forEach((p) => {
      const match =
        (!year.value || p.year === year.value) &&
        (!venue || p.venue === venue) &&
        active.every((t) => p.tags.includes(t));
      p.el.hidden = !match;
      if (match) {
        if (animate && !motion.matches)
          p.el.animate(
            [
              { opacity: 0.25, transform: 'translateY(5px)' },
              { opacity: 1, transform: 'none' },
            ],
            { duration: 175, delay: Math.min(5, count) * 16 },
          );
        count++;
      }
    });
    chips.forEach((c) => {
      const tag = c.dataset.filterTag;
      c.setAttribute(
        'aria-pressed',
        String((tag === 'all' && !year.value && !venue && !active.length) || selected.has(tag)),
      );
      c.classList.toggle(
        'is-active',
        (tag === 'all' && !year.value && !venue && !active.length) || selected.has(tag),
      );
    });
    constraints.replaceChildren();
    const labels = chips
      .filter((c) => selected.has(c.dataset.filterTag))
      .map((c) => c.textContent.replace(/ \d+$/, ''));
    const filters = [venue, year.value, ...labels].filter(Boolean);
    constraints.hidden = filters.length === 0;
    if (filters.length)
      constraints.append(
        '同时满足 ' + filters.join(' · '),
        button('清除 ×', '清除筛选', () => $('#reset-papers').click()),
      );
    $('#paper-filter-empty').hidden = count !== 0;
    $('#result-count').textContent = filters.length ? count + ' / ' + papers.length : '';
    history.replaceState({ ...history.state, papers: { venue, year: year.value, tags: active } }, '');
  }
  const saved = history.state?.papers;
  if (saved) {
    venue = saved.venue;
    year.value = saved.year;
    saved.tags.forEach((t) => selected.add(t));
  }
  apply();
  homeUI.slider($('#paper-filter-row'));
  // Native document scroll restoration retains the reading position on Back.
})();
