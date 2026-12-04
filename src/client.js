// Table-of-contents behaviour for rendered decks; renderDeck() inlines this file.
// - Narrow screens: the top-bar toggle opens and closes the slide panel.
// - Scroll spy: highlights the slide being read.
// - Deep links: keeps the URL's #slide-N on the slide being read.
// - Search: filters the slide list and marks matches in the slides.
(() => {
  const nav = document.querySelector('.toc');
  const toggle = nav?.querySelector('.toc-toggle');
  const panel = nav?.querySelector('.toc-panel');
  if (!nav || !toggle || !panel) return;

  const slides = [...document.querySelectorAll('main .slide')];
  const links = new Map([...nav.querySelectorAll('.toc-list a')].map((link) => [link.hash.slice(1), link]));
  let currentLink = null;

  // ---------------------------------------------------------------------------
  // Narrow screens: the toggle in the top bar opens the panel as a dropdown.

  const isOpen = () => toggle.getAttribute('aria-expanded') === 'true';

  function setOpen(open) {
    toggle.setAttribute('aria-expanded', String(open));
    if (open) currentLink?.scrollIntoView({ block: 'nearest' });
  }

  toggle.addEventListener('click', () => setOpen(!isOpen()));

  // Close the dropdown once a slide is chosen, or on a click outside the bar.
  document.addEventListener('click', (event) => {
    if (isOpen() && (!nav.contains(event.target) || event.target.closest('.toc-list a'))) {
      setOpen(false);
    }
  });

  document.addEventListener('keydown', (event) => {
    // defaultPrevented: the search box used this Escape to clear itself.
    if (event.key !== 'Escape' || event.defaultPrevented || !isOpen()) return;
    const focusInNav = nav.contains(document.activeElement);
    setOpen(false);
    if (focusInNav) toggle.focus();
  });

  // ---------------------------------------------------------------------------
  // Scroll spy: highlight the topmost slide overlapping a band near the top of the
  // viewport. The band starts below the top bar that narrow screens show.

  const inBand = new Set();
  let atBottom = false;

  /** The element the URL's #fragment points at, if any. */
  function hashTarget() {
    try {
      return document.getElementById(decodeURIComponent(location.hash.slice(1)));
    } catch {
      return null; // a malformed %-escape
    }
  }

  const slideOf = (element) => element?.closest('main .slide') ?? null;

  function isOnScreen(element) {
    const rect = element.getBoundingClientRect();
    return rect.bottom > 0 && rect.top < window.innerHeight;
  }

  // The slide the reader last jumped to with a link, the address bar or search. The
  // URL alone can't say, because it also changes to follow the reader's scrolling.
  let jumpTarget = slideOf(hashTarget());

  function update() {
    // A jump stops counting once its slide is scrolled out of view, but not while the
    // page loads: the browser may not have scrolled to the #fragment yet.
    if (jumpTarget && document.readyState === 'complete' && !isOnScreen(jumpTarget)) jumpTarget = null;

    let slide = slides.find((s) => inBand.has(s));
    if (atBottom) {
      // Slides near the end can be too short to reach the band. At the bottom of
      // the page, use the slide the reader jumped to if it's on screen, else the last.
      slide = jumpTarget && isOnScreen(jumpTarget) ? jumpTarget : slides[slides.length - 1];
    }
    const link = slide && links.get(slide.id);
    if (!link || link === currentLink) return;

    const previousLink = currentLink;
    previousLink?.removeAttribute('aria-current');
    link.setAttribute('aria-current', 'true');
    link.scrollIntoView({ block: 'nearest' }); // keep it in view in a long list
    currentLink = link;
    // The first highlight only reflects where the page opened. The URL follows moves.
    if (previousLink) scheduleUrlUpdate();
  }

  const band = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) inBand.add(entry.target);
        else inBand.delete(entry.target);
      }
      update();
    },
    { root: document, rootMargin: '-60px 0px -75% 0px' },
  );
  for (const slide of slides) band.observe(slide);

  // A link or the address bar moved to a new #fragment (replaceState doesn't fire
  // this). Following a link while already at the bottom doesn't scroll, so the
  // observers wouldn't notice.
  window.addEventListener('hashchange', () => {
    jumpTarget = slideOf(hashTarget());
    update();
  });

  // An empty marker at the very end of the page. It has no height, so the page
  // doesn't grow and push the sticky sidebar up at the bottom.
  const pageEnd = document.createElement('div');
  document.body.append(pageEnd);
  new IntersectionObserver(
    ([entry]) => {
      atBottom = entry.isIntersecting && window.scrollY > 0;
      update();
    },
    { root: document, rootMargin: '0px 0px 1px 0px' }, // slack for fractional scroll positions
  ).observe(pageEnd);

  // ---------------------------------------------------------------------------
  // Deep links. On load the browser scrolls to #slide-N itself (or, on reload,
  // restores the previous position), so all this does is keep the URL on the slide
  // being read afterwards, ready to copy and share. replaceState changes the URL
  // without scrolling, adding a history entry or firing hashchange.

  let urlTimer;

  function scheduleUrlUpdate() {
    if (document.readyState !== 'complete') return; // the browser is still positioning the page
    clearTimeout(urlTimer);
    urlTimer = setTimeout(updateUrl, 300); // once scrolling settles
  }

  function updateUrl() {
    const slide = currentLink && document.getElementById(currentLink.hash.slice(1));
    // Keep a #fragment that already points at this slide, or at something inside it.
    if (!slide || slideOf(hashTarget()) === slide) return;
    history.replaceState(history.state, '', `#${slide.id}`);
  }

  // ---------------------------------------------------------------------------
  // Search: an inverted index of the slides' text, built once at load. Each query
  // term matches any indexed token that contains it, and a slide matches when it
  // contains every term. Matches are wrapped in <mark> in the page only.

  const TOKEN = /[\p{L}\p{N}]+/gu; // a run of letters and digits
  const HIT = 'search-hit';

  /** The text nodes in `root`, skipping text readers don't see, such as <style> contents. */
  function textNodes(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (node.nodeType === Node.TEXT_NODE) return NodeFilter.FILTER_ACCEPT;
        return node.matches('script, style, svg, math, textarea') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_SKIP;
      },
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    return nodes;
  }

  // Tokens come from single text nodes, the same units the <mark>s are placed in, so a
  // slide the index matches always gets at least one mark per term.
  const index = new Map(); // lower-case token → positions in `slides` of the slides containing it
  slides.forEach((slide, position) => {
    for (const node of textNodes(slide)) {
      for (const [token] of node.data.toLowerCase().matchAll(TOKEN)) {
        if (!index.has(token)) index.set(token, new Set());
        index.get(token).add(position);
      }
    }
  });

  /** Positions of the slides that contain every term. */
  function slidesWithAll(terms) {
    let result = null;
    for (const term of terms) {
      const found = new Set();
      for (const [token, positions] of index) {
        if (token.includes(term)) for (const position of positions) found.add(position);
      }
      result = result ? new Set([...result].filter((position) => found.has(position))) : found;
    }
    return result ?? new Set();
  }

  function clearMarks() {
    const parents = new Set();
    for (const mark of document.querySelectorAll(`main mark.${HIT}`)) {
      parents.add(mark.parentNode);
      mark.replaceWith(mark.textContent);
    }
    for (const parent of parents) parent.normalize(); // rejoin the split text nodes
  }

  /** Wraps each match of `pattern` in the slide in <mark>, and returns how many there were. */
  function markMatches(slide, pattern) {
    let count = 0;
    for (const node of textNodes(slide)) {
      const matches = [...node.data.matchAll(pattern)];
      if (!matches.length) continue;
      const parts = document.createDocumentFragment();
      let end = 0;
      for (const match of matches) {
        const mark = document.createElement('mark');
        mark.className = HIT;
        mark.textContent = match[0];
        parts.append(node.data.slice(end, match.index), mark);
        end = match.index + match[0].length;
      }
      parts.append(node.data.slice(end));
      node.replaceWith(parts);
      count += matches.length;
    }
    return count;
  }

  // The search box and a status line go at the top of the panel. They're added here
  // rather than in the HTML so that pages without JavaScript don't show a dead box.
  const search = document.createElement('input');
  search.type = 'search';
  search.className = 'toc-search';
  search.placeholder = 'Search slides';
  search.autocomplete = 'off';
  search.spellcheck = false;
  search.setAttribute('aria-label', 'Search slides');
  search.setAttribute('enterkeyhint', 'search');
  const status = document.createElement('p');
  status.className = 'toc-status';
  status.setAttribute('role', 'status'); // screen readers announce the result count
  panel.prepend(search, status);

  // Each link gets a badge for its slide's match count.
  const entries = new Map(); // link → { title, badge }
  for (const link of links.values()) {
    const badge = document.createElement('span');
    badge.className = 'toc-count';
    badge.hidden = true;
    badge.setAttribute('aria-hidden', 'true'); // the link's aria-label carries the count
    entries.set(link, { title: link.textContent, badge });
    link.append(badge);
  }

  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

  /** Lists the slide with its match count, hides it (count 0), or resets it (count null). */
  function showCount(link, count) {
    const entry = link && entries.get(link);
    if (!entry) return;
    link.parentElement.hidden = count === 0;
    entry.badge.hidden = !count;
    entry.badge.textContent = count ? String(count) : '';
    if (count) link.setAttribute('aria-label', `${entry.title}, ${plural(count, 'match', 'matches')}`);
    else link.removeAttribute('aria-label');
  }

  function runSearch() {
    clearMarks();
    // One-letter terms such as "a" would match almost everything, so they're ignored.
    const terms = [...new Set(search.value.toLowerCase().match(TOKEN))].filter((term) => term.length > 1);
    if (!terms.length) {
      for (const link of links.values()) showCount(link, null);
      status.textContent = '';
      return;
    }

    const found = slidesWithAll(terms);
    // Longest first, so "decks" is marked whole rather than just its "deck". Terms are
    // letters and digits only, so they need no escaping.
    const pattern = new RegExp(terms.sort((a, b) => b.length - a.length).join('|'), 'giu');
    let total = 0;
    let slideCount = 0;
    slides.forEach((slide, position) => {
      const count = found.has(position) ? markMatches(slide, pattern) : 0;
      total += count;
      if (count) slideCount += 1;
      showCount(links.get(slide.id), count);
    });
    status.textContent = total
      ? `${plural(total, 'match', 'matches')} in ${plural(slideCount, 'slide', 'slides')}`
      : 'No matches';
  }

  function jumpToFirstMatch() {
    const mark = document.querySelector(`main mark.${HIT}`);
    const slide = mark?.closest('.slide');
    if (!slide) return;
    setOpen(false); // narrow screens: move the dropdown out of the way
    jumpTarget = slide;
    history.replaceState(history.state, '', `#${slide.id}`);
    slide.scrollIntoView();
    // In a long slide the match may still be off screen: bring it to the middle.
    const { top, bottom } = mark.getBoundingClientRect();
    if (top < 0 || bottom > window.innerHeight) mark.scrollIntoView({ block: 'center' });
    update();
  }

  search.addEventListener('input', runSearch);
  search.addEventListener('keydown', (event) => {
    if (event.isComposing) return; // this Enter confirms input-method text
    if (event.key === 'Enter') {
      event.preventDefault();
      jumpToFirstMatch();
    } else if (event.key === 'Escape' && search.value) {
      event.preventDefault(); // tells the dropdown's Escape handler to leave it open
      search.value = '';
      runSearch();
    }
  });
})();
