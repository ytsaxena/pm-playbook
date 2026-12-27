/* =========================================================
   PM Playbook — carousel interactions
   - Native scroll-snap track with mouse-drag support
   - Page dots, live counter, prev/next & keyboard controls
   - Category filters
   - Pausable auto-play (only while in view; pauses on hover,
     keyboard focus, drag, hidden tab, and reduced-motion)
   ========================================================= */

(() => {
  'use strict';

  const AUTOPLAY_MS = 5600;

  const playlist = document.getElementById('playlist');
  const shell = document.getElementById('carouselShell');
  const carousel = document.getElementById('carousel');
  const track = document.getElementById('track');
  const dotsEl = document.getElementById('dots');
  const prevBtn = document.getElementById('prevBtn');
  const nextBtn = document.getElementById('nextBtn');
  const autoplayToggle = document.getElementById('autoplayToggle');
  const counterCurrent = document.getElementById('counterCurrent');
  const counterTotal = document.getElementById('counterTotal');
  const filterBtns = Array.from(document.querySelectorAll('.filter-chip'));
  const allCards = Array.from(track.querySelectorAll('.video-card'));

  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const hoverQuery = window.matchMedia('(hover: hover) and (pointer: fine)');

  const state = {
    filter: 'all',
    visible: allCards.slice(),
    pages: [],
    page: 0,
    step: 0,
    cardWidth: 0,
    contentWidth: 0,
    maxScroll: 0,
    shellWidth: 0,
    hovered: false,
    keyboardFocus: false,
    dragging: false,
    inView: false,
    tabVisible: !document.hidden,
    autoplay: !motionQuery.matches,
    timer: 0,
    scrollTimer: 0,
    suppressClick: false,
  };

  const pad2 = (n) => String(n).padStart(2, '0');
  const clamp = (value, min, max) => Math.min(Math.max(value, min), max);
  const scrollBehavior = () => (motionQuery.matches ? 'auto' : 'smooth');

  /* ---------------------------------------------------------
     Measurement & pages
     --------------------------------------------------------- */

  function measure() {
    if (state.visible.length === 0) {
      state.step = 0;
      state.cardWidth = 0;
      state.contentWidth = 0;
      state.maxScroll = 0;
      return;
    }

    const styles = window.getComputedStyle(carousel);
    const padLeft = parseFloat(styles.paddingLeft) || 0;
    const padRight = parseFloat(styles.paddingRight) || 0;
    const trackStyles = window.getComputedStyle(track);
    const gap = parseFloat(trackStyles.columnGap || trackStyles.gap) || 0;

    // All visible cards share the same basis, so one measurement is enough.
    const cardWidth = state.visible[0].getBoundingClientRect().width;
    state.cardWidth = cardWidth;
    state.step = cardWidth + gap;
    state.contentWidth = carousel.clientWidth - padLeft - padRight;
    state.maxScroll = Math.max(0, carousel.scrollWidth - carousel.clientWidth);
  }

  function rangeForPosition(position) {
    let first = -1;
    let last = -1;

    state.visible.forEach((_, index) => {
      const left = index * state.step - position;
      const right = left + state.cardWidth;
      const fullyVisible = left >= -1.5 && right <= state.contentWidth + 1.5;
      if (fullyVisible) {
        if (first === -1) first = index;
        last = index;
      }
    });

    if (first === -1) {
      // Fallback for unusual widths where no card fits completely.
      const nearest = clamp(Math.round(position / Math.max(state.step, 1)), 0, state.visible.length - 1);
      first = nearest;
      last = nearest;
    }

    return { first, last };
  }

  function buildPages() {
    measure();

    const positions = [0];
    if (state.maxScroll > 2) {
      let next = state.step;
      while (next < state.maxScroll - 2) {
        positions.push(next);
        next += state.step;
      }
      positions.push(state.maxScroll);
    }

    state.pages = positions.map((pos) => ({
      pos,
      ...rangeForPosition(pos),
    }));

    buildDots();
  }

  function nearestPageIndex(position) {
    let bestIndex = 0;
    let bestDistance = Infinity;
    state.pages.forEach((page, index) => {
      const distance = Math.abs(page.pos - position);
      if (distance < bestDistance) {
        bestDistance = distance;
        bestIndex = index;
      }
    });
    return bestIndex;
  }

  /* ---------------------------------------------------------
     Rendering
     --------------------------------------------------------- */

  function pageLabel(page) {
    const { first, last } = page;
    return first === last ? pad2(first + 1) : `${pad2(first + 1)}–${pad2(last + 1)}`;
  }

  function buildDots() {
    const fragment = document.createDocumentFragment();
    state.pages.forEach((page, index) => {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'dot';
      dot.dataset.page = String(index);
      const range = page.first === page.last
        ? `video ${page.first + 1}`
        : `videos ${page.first + 1} to ${page.last + 1}`;
      dot.setAttribute('aria-label', `Go to page ${index + 1} of ${state.pages.length}: ${range}`);
      dot.title = range.charAt(0).toUpperCase() + range.slice(1);
      dot.addEventListener('click', () => {
        goToPage(index);
        scheduleAutoplay();
      });
      fragment.appendChild(dot);
    });
    dotsEl.replaceChildren(fragment);
  }

  function renderState() {
    if (state.pages.length === 0) return;

    const page = state.pages[clamp(state.page, 0, state.pages.length - 1)];
    const multiple = state.pages.length > 1;

    counterCurrent.textContent = pageLabel(page);
    counterTotal.textContent = pad2(state.visible.length);

    dotsEl.querySelectorAll('.dot').forEach((dot, index) => {
      const active = index === state.page;
      dot.classList.toggle('is-active', active);
      if (active) {
        dot.setAttribute('aria-current', 'true');
      } else {
        dot.removeAttribute('aria-current');
      }
    });

    prevBtn.disabled = !multiple || state.page <= 0;
    nextBtn.disabled = !multiple || state.page >= state.pages.length - 1;

    autoplayToggle.disabled = !multiple;
    autoplayToggle.classList.toggle('is-paused', !state.autoplay || !multiple);
    const label = state.autoplay && multiple ? 'Pause auto-play' : 'Play auto-play';
    autoplayToggle.setAttribute('aria-label', label);
    autoplayToggle.title = label;
  }

  /* ---------------------------------------------------------
     Navigation
     --------------------------------------------------------- */

  function goToPage(index) {
    if (state.pages.length === 0) return;

    const nextIndex = clamp(index, 0, state.pages.length - 1);
    state.page = nextIndex;
    renderState();

    carousel.scrollTo({
      left: state.pages[nextIndex].pos,
      behavior: scrollBehavior(),
    });
  }

  function syncFromScroll() {
    if (state.dragging || state.pages.length === 0) return;
    const nearest = nearestPageIndex(carousel.scrollLeft);
    if (nearest !== state.page) {
      state.page = nearest;
      renderState();
    }
  }

  function goPrev() {
    if (state.page <= 0) return;
    goToPage(state.page - 1);
    scheduleAutoplay();
  }

  function goNext() {
    if (state.page >= state.pages.length - 1) return;
    goToPage(state.page + 1);
    scheduleAutoplay();
  }

  /* ---------------------------------------------------------
     Auto-play
     --------------------------------------------------------- */

  function clearAutoplay() {
    if (state.timer) {
      window.clearTimeout(state.timer);
      state.timer = 0;
    }
  }

  function canAutoplay() {
    return (
      state.autoplay &&
      state.pages.length > 1 &&
      state.inView &&
      state.tabVisible &&
      !state.hovered &&
      !state.keyboardFocus &&
      !state.dragging
    );
  }

  function scheduleAutoplay() {
    clearAutoplay();
    if (!canAutoplay()) return;

    state.timer = window.setTimeout(() => {
      state.timer = 0;
      if (!canAutoplay()) return;

      const nextIndex = state.page >= state.pages.length - 1 ? 0 : state.page + 1;
      goToPage(nextIndex);
      scheduleAutoplay();
    }, AUTOPLAY_MS);
  }

  function updateAutoplay() {
    if (canAutoplay()) {
      if (!state.timer) scheduleAutoplay();
    } else {
      clearAutoplay();
    }
  }

  /* ---------------------------------------------------------
     Filters
     --------------------------------------------------------- */

  function applyFilter(filter) {
    state.filter = filter;
    state.visible = allCards.filter((card) => filter === 'all' || card.dataset.category === filter);

    allCards.forEach((card) => {
      card.hidden = !state.visible.includes(card);
    });

    state.visible.forEach((card, index) => {
      card.setAttribute('aria-label', `${index + 1} of ${state.visible.length}`);
    });

    filterBtns.forEach((btn) => {
      const active = btn.dataset.filter === filter;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });

    state.page = 0;
    buildPages();
    renderState();
    carousel.scrollTo({ left: 0, behavior: 'auto' });
    scheduleAutoplay();

    // Keep the first visible card reachable from the keyboard.
    if (document.activeElement && document.activeElement.closest('.carousel-shell')) {
      carousel.focus({ preventScroll: true });
    }
  }

  /* ---------------------------------------------------------
     Layout changes
     --------------------------------------------------------- */

  function handleResize() {
    if (state.pages.length === 0) return;

    const previousFirst = state.pages[state.page] ? state.pages[state.page].first : 0;
    buildPages();

    const targetPos = clamp(previousFirst * state.step, 0, state.maxScroll);
    state.page = nearestPageIndex(targetPos);
    renderState();
    carousel.scrollTo({ left: state.pages[state.page].pos, behavior: 'auto' });
    updateAutoplay();
  }

  /* ---------------------------------------------------------
     Pointer drag (mouse / trackpad users without horizontal scroll)
     --------------------------------------------------------- */

  let drag = null;

  carousel.addEventListener('pointerdown', (event) => {
    // On touch, native scrolling handles the swipe. Just hold auto-play while the finger is down.
    if (event.pointerType === 'touch') {
      clearAutoplay();
      return;
    }
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    if (state.pages.length <= 1) return;
    drag = {
      id: event.pointerId,
      startX: event.clientX,
      startScroll: carousel.scrollLeft,
      moved: false,
    };
  });

  carousel.addEventListener('pointermove', (event) => {
    if (!drag || event.pointerId !== drag.id) return;

    const deltaX = event.clientX - drag.startX;
    if (!drag.moved) {
      if (Math.abs(deltaX) < 6) return;
      drag.moved = true;
      state.dragging = true;
      carousel.classList.add('is-dragging');
      clearAutoplay();
      try {
        carousel.setPointerCapture(event.pointerId);
      } catch (_) {
        /* Pointer capture is a progressive enhancement */
      }
    }

    carousel.scrollLeft = drag.startScroll - deltaX;
  });

  function endDrag(event) {
    if (!drag) return;
    if (event && event.pointerId !== undefined && event.pointerId !== drag.id) return;

    const wasDragging = drag.moved;
    const pointerId = drag.id;
    drag = null;

    if (!wasDragging) return;

    state.dragging = false;
    carousel.classList.remove('is-dragging');
    try {
      carousel.releasePointerCapture(pointerId);
    } catch (_) {
      /* no-op */
    }

    // Swallow the click that follows a drag, so cards don't open by accident.
    state.suppressClick = true;
    window.setTimeout(() => {
      state.suppressClick = false;
    }, 80);

    const nearest = nearestPageIndex(carousel.scrollLeft);
    state.page = nearest;
    renderState();
    carousel.scrollTo({ left: state.pages[nearest].pos, behavior: scrollBehavior() });
    scheduleAutoplay();
  }

  function resumeAfterTouch(event) {
    if (event.pointerType !== 'touch') return;
    scheduleAutoplay();
  }

  carousel.addEventListener('pointerup', (event) => {
    endDrag(event);
    resumeAfterTouch(event);
  });
  carousel.addEventListener('pointercancel', (event) => {
    endDrag(event);
    resumeAfterTouch(event);
  });
  carousel.addEventListener('lostpointercapture', endDrag);

  carousel.addEventListener('dragstart', (event) => event.preventDefault());

  carousel.addEventListener(
    'click',
    (event) => {
      if (!state.suppressClick) return;
      event.preventDefault();
      event.stopPropagation();
    },
    true
  );

  /* ---------------------------------------------------------
     Events
     --------------------------------------------------------- */

  prevBtn.addEventListener('click', goPrev);
  nextBtn.addEventListener('click', goNext);

  autoplayToggle.addEventListener('click', () => {
    if (state.pages.length <= 1) return;
    state.autoplay = !state.autoplay;
    renderState();
    if (state.autoplay) {
      scheduleAutoplay();
    } else {
      clearAutoplay();
    }
  });

  filterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const filter = btn.dataset.filter || 'all';
      if (filter === state.filter) {
        goToPage(0);
        scheduleAutoplay();
        return;
      }
      applyFilter(filter);
    });
  });

  carousel.addEventListener('keydown', (event) => {
    if (event.target !== carousel) return;

    switch (event.key) {
      case 'ArrowLeft':
        event.preventDefault();
        goPrev();
        break;
      case 'ArrowRight':
        event.preventDefault();
        goNext();
        break;
      case 'Home':
        event.preventDefault();
        goToPage(0);
        scheduleAutoplay();
        break;
      case 'End':
        event.preventDefault();
        goToPage(state.pages.length - 1);
        scheduleAutoplay();
        break;
      default:
        break;
    }
  });

  carousel.addEventListener(
    'scroll',
    () => {
      if (state.dragging) return;
      window.clearTimeout(state.scrollTimer);
      state.scrollTimer = window.setTimeout(syncFromScroll, 110);
    },
    { passive: true }
  );

  // Pause auto-play while a mouse hovers the cards.
  shell.addEventListener('pointerenter', (event) => {
    if (event.pointerType !== 'mouse' || !hoverQuery.matches) return;
    state.hovered = true;
    updateAutoplay();
  });

  shell.addEventListener('pointerleave', (event) => {
    if (event.pointerType !== 'mouse') return;
    state.hovered = false;
    updateAutoplay();
  });

  // Pause while keyboard focus is inside the playlist section.
  playlist.addEventListener('focusin', (event) => {
    let isKeyboardFocus = true;
    try {
      isKeyboardFocus = event.target.matches(':focus-visible');
    } catch (_) {
      isKeyboardFocus = true;
    }
    if (isKeyboardFocus) {
      state.keyboardFocus = true;
      updateAutoplay();
    }
  });

  playlist.addEventListener('focusout', () => {
    window.requestAnimationFrame(() => {
      const active = document.activeElement;
      if (!active || !playlist.contains(active)) {
        state.keyboardFocus = false;
        updateAutoplay();
      } else {
        // Focus moved between controls inside the section. Check whether it is still keyboard-style.
        let stillKeyboard = false;
        try {
          stillKeyboard = active.matches(':focus-visible');
        } catch (_) {
          stillKeyboard = true;
        }
        state.keyboardFocus = stillKeyboard;
        updateAutoplay();
      }
    });
  });

  document.addEventListener('visibilitychange', () => {
    state.tabVisible = !document.hidden;
    updateAutoplay();
  });

  if (typeof motionQuery.addEventListener === 'function') {
    motionQuery.addEventListener('change', (event) => {
      state.autoplay = !event.matches;
      renderState();
      updateAutoplay();
    });
  }

  // Only auto-play once the carousel is actually on screen.
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          state.inView = entry.isIntersecting;
        });
        updateAutoplay();
      },
      { threshold: 0.3 }
    );
    observer.observe(shell);
  } else {
    state.inView = true;
  }

  // Recalculate pages when the available width changes (not on font-load height changes).
  if ('ResizeObserver' in window) {
    let resizeTimer = 0;
    state.shellWidth = shell.getBoundingClientRect().width;
    const resizeObserver = new ResizeObserver(() => {
      const width = shell.getBoundingClientRect().width;
      if (Math.abs(width - state.shellWidth) < 0.5) return;
      state.shellWidth = width;
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(handleResize, 100);
    });
    resizeObserver.observe(shell);
  } else {
    window.addEventListener('resize', handleResize);
  }

  /* ---------------------------------------------------------
     Boot
     --------------------------------------------------------- */

  state.visible.forEach((card, index) => {
    card.setAttribute('aria-label', `${index + 1} of ${state.visible.length}`);
  });

  buildPages();
  renderState();
  goToPage(0);
  updateAutoplay();
})();
