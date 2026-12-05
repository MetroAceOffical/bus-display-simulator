(() => {
  const track = document.getElementById('tool-carousel');
  if (!track) return;
  const slides = Array.from(track.children);
  const dots = Array.from(document.querySelectorAll('.slide-dot'));
  const status = document.querySelector('.carousel-status');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let active = -1, drag = null, frame = 0;
  const hashIndex = () => slides.findIndex(s => '#' + s.id === location.hash);

  function select(index) {
    if (active === index) return;
    if (slides[active]?.contains(document.activeElement)) track.focus({preventScroll:true});
    active = index;
    slides.forEach((slide, i) => {
      slide.inert = i !== index;
      slide.classList.toggle('is-current', i === index);
      if (i === index) dots[i].setAttribute('aria-current', 'true');
      else dots[i].removeAttribute('aria-current');
    });
    const title = slides[index].querySelector('h1,h2').textContent;
    status.textContent = String(index + 1).padStart(2, '0') + ' / ' +
      String(slides.length).padStart(2, '0') + ' · ' + title;
  }

  function stopPaging() {
    cancelAnimationFrame(frame);
    frame = 0;
    track.classList.remove('is-paging');
  }
  function go(index, animate = true, historyAction) {
    const next = (index + slides.length) % slides.length;
    const from = track.scrollLeft, to = next * track.clientWidth, distance = to - from;
    const smooth = animate && !reducedMotion.matches && Math.abs(distance) <= track.clientWidth + 2 && Math.abs(distance) > 1;
    cancelAnimationFrame(frame);
    track.classList.add('is-paging');
    if (next !== active) track.style.setProperty('--enter-x', (index < active ? -24 : 24) + 'px');
    select(next);
    const hash = '#' + slides[next].id;
    if (historyAction && location.hash !== hash) history[historyAction](null, '', hash);
    const finish = () => { track.scrollLeft = to; stopPaging(); };
    if (!smooth) { finish(); return; }
    const start = performance.now(), duration = 180 + 210 * Math.min(1, Math.abs(distance) / track.clientWidth);
    function tick(now) {
      const ratio = Math.min(1, Math.max(0,(now - start) / duration));
      const remaining = distance * Math.pow(1 - ratio, 3);
      if (Math.abs(remaining) < 1) { finish(); return; }
      track.scrollLeft = to - remaining;
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
  }
  function step(offset) { go(active + offset, true, 'pushState'); }
  document.addEventListener('click', e => {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const link = e.target.closest('a[href^="#"]');
    const i = link ? slides.findIndex(s => link.hash === '#' + s.id) : -1;
    if (i < 0) return;
    e.preventDefault();
    go(i, true, 'pushState');
  });
  document.addEventListener('keydown', e => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey ||
        e.target.closest('input,textarea,select,[contenteditable="true"],.top')) return;
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    step(e.key === 'ArrowRight' ? 1 : -1);
  });

  // Scroll the real deck with the mouse. A press without horizontal movement is still a click.
  let swallowClick = false, clickTimer;
  track.addEventListener('pointerdown', e => {
    if (frame) stopPaging();
    if (e.pointerType !== 'mouse' || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey ||
        e.target.closest('input,textarea,select,[contenteditable="true"]')) return;
    swallowClick = false;
    drag = {id:e.pointerId, x:e.clientX, y:e.clientY, left:track.scrollLeft, index:active, moving:false};
  });
  track.addEventListener('dragstart', e => { if (drag) e.preventDefault(); });
  window.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!(e.buttons & 1)) { endDrag(null, true); return; }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moving) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 6) return;
      if (Math.abs(dx) <= Math.abs(dy)) { drag = null; return; }
      drag.moving = true;
      track.classList.add('is-dragging');
      if (e.isTrusted) track.setPointerCapture(e.pointerId);
    }
    e.preventDefault();
    track.scrollLeft = drag.left - Math.max(-track.clientWidth, Math.min(track.clientWidth, dx));
  }, {passive:false});
  function endDrag(e, cancelled = false) {
    if (!drag || (e && e.pointerId !== drag.id)) return;
    const {id,x,index,moving} = drag;
    drag = null;
    if (!moving) return;
    if (track.hasPointerCapture(id)) track.releasePointerCapture(id);
    track.classList.add('is-paging');
    track.classList.remove('is-dragging');
    const dx = cancelled ? 0 : e.clientX - x;
    const turn = Math.abs(dx) >= Math.min(110, track.clientWidth * .16) ? -Math.sign(dx) : 0;
    go(index + turn, true, turn ? 'pushState' : null);
    swallowClick = true;
    clearTimeout(clickTimer);
    clickTimer = setTimeout(() => { swallowClick = false; }, 350);
  }
  window.addEventListener('pointerup', e => endDrag(e));
  window.addEventListener('pointercancel', e => endDrag(e, true));
  track.addEventListener('lostpointercapture', e => endDrag(e, true));
  window.addEventListener('blur', () => endDrag(null, true));
  track.addEventListener('click', e => {
    if (!swallowClick || !e.detail) return;
    e.preventDefault(); e.stopImmediatePropagation(); swallowClick = false;
  }, true);

  // Touch and horizontal trackpad gestures scroll and snap natively.
  function settled() {
    if (drag?.moving || frame) return;
    const i = Math.round(track.scrollLeft / track.clientWidth);
    if (!slides[i] || Math.abs(track.scrollLeft - i * track.clientWidth) > 1 || i === active) return;
    select(i);
    history.replaceState(null, '', '#' + slides[i].id);
  }
  if ('onscrollend' in track) track.addEventListener('scrollend', settled);
  else {
    let timer;
    track.addEventListener('scroll', () => {
      clearTimeout(timer);
      timer = setTimeout(settled, 140);
    }, {passive:true});
  }

  // A vertical mouse wheel pages the deck unless this slide still has text to scroll.
  let lastWheel = -Infinity, distance = 0, paged = false;
  track.addEventListener('wheel', e => {
    if (e.ctrlKey || e.shiftKey || !e.deltaY || Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return;
    const slide = slides[active], dy = e.deltaY;
    if (dy > 0 ? slide.scrollTop + slide.clientHeight < slide.scrollHeight - 1 : slide.scrollTop > 1) return;
    e.preventDefault();
    const now = performance.now();
    if (now - lastWheel > 170 || distance * dy < 0) { distance = 0; paged = false; }
    lastWheel = now;
    distance += dy * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? track.clientHeight : 1);
    if (!paged && Math.abs(distance) >= 32) { paged = true; step(Math.sign(distance)); }
  }, {passive:false});

  const restore = () => go(Math.max(0, hashIndex()), false);
  restore();
  window.addEventListener('hashchange', restore);
  window.addEventListener('pageshow', restore);
  let width = track.clientWidth;
  new ResizeObserver(() => {
    if (track.clientWidth !== width) { width = track.clientWidth; go(active, false); }
  }).observe(track);
})();
