// Table-of-contents behaviour for rendered decks; renderDeck() inlines this file.
// Highlights the slide being read, and opens and closes the slide list on narrow screens.
(() => {
  const nav = document.querySelector('.toc');
  const toggle = nav?.querySelector('.toc-toggle');
  if (!nav || !toggle) return;

  const slides = [...document.querySelectorAll('main .slide')];
  const links = new Map([...nav.querySelectorAll('.toc-list a')].map((link) => [link.hash.slice(1), link]));
  let currentLink = null;

  // Narrow screens: the toggle in the top bar opens the list as a dropdown.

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
    if (event.key !== 'Escape' || !isOpen()) return;
    const focusInNav = nav.contains(document.activeElement);
    setOpen(false);
    if (focusInNav) toggle.focus();
  });

  // Highlight the topmost slide overlapping a band near the top of the viewport.
  // The band starts below the top bar that narrow screens show.

  const inBand = new Set();
  let atBottom = false;

  function isOnScreen(element) {
    const rect = element.getBoundingClientRect();
    return rect.bottom > 0 && rect.top < window.innerHeight;
  }

  function update() {
    let slide = slides.find((s) => inBand.has(s));
    if (atBottom) {
      // Slides near the end can be too short to reach the band. At the bottom of
      // the page, use the slide the reader jumped to if it's on screen, else the last.
      const target = document.getElementById(location.hash.slice(1));
      slide = slides.includes(target) && isOnScreen(target) ? target : slides[slides.length - 1];
    }
    const link = slide && links.get(slide.id);
    if (!link || link === currentLink) return;

    currentLink?.removeAttribute('aria-current');
    link.setAttribute('aria-current', 'true');
    link.scrollIntoView({ block: 'nearest' }); // keep it in view in a long sidebar
    currentLink = link;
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

  // Following a link while already at the bottom doesn't scroll, so nothing above fires.
  window.addEventListener('hashchange', update);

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
})();
