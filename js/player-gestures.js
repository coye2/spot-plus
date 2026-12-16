export function shouldDismissPlayer(dx, dy, elapsed, height) {
  return dy > Math.abs(dx) * 1.2 && (dy > Math.max(80, Math.min(130, height * 0.13)) || (dy > 40 && dy / Math.max(1, elapsed) > 0.7));
}

export function shouldSkipTrack(dx, dy, elapsed, width = 360) {
  const absX = Math.abs(dx);
  const absY = Math.abs(dy);
  if (absX <= absY * 1.4) return null;
  const distThreshold = Math.max(56, Math.min(110, width * 0.16));
  const flick = absX > 34 && absX / Math.max(1, elapsed) > 0.55;
  if (absX < distThreshold && !flick) return null;
  return dx < 0 ? 'next' : 'prev';
}

/** Drag tracks the finger until the commit point, then resists so a hard throw does not fly off the screen. */
export function resistedOffset(dx, width = 360) {
  const commit = Math.max(56, Math.min(110, width * 0.16));
  const sign = dx < 0 ? -1 : 1;
  const ax = Math.abs(dx);
  if (ax <= commit) return dx;
  return sign * (commit + (ax - commit) * 0.28);
}

export function bindPlayerDismiss(element, close, { onNext, onPrev, onArm, coverFor } = {}) {
  if (!element) return;
  let drag = null, timer = 0, swipeTimer = 0, swipeGen = 0;
  element.addEventListener('dragstart', (event) => {
    if (event.target.closest('.np-art, .np-canvas')) event.preventDefault();
  });
  const reset = () => {
    element.style.transform = '';
    element.style.transition = '';
    delete element.dataset.dragging;
  };
  const resetArt = (art, canvas) => {
    if (art) { art.style.transform = ''; art.style.transition = ''; art.style.visibility = ''; delete art.dataset.swiping; }
    if (canvas) { canvas.style.transform = ''; canvas.style.transition = ''; }
    const incoming = element.querySelector('.np-swipe-in');
    if (incoming) { incoming.hidden = true; incoming.style.transform = ''; incoming.style.transition = ''; }
  };
  const incomingEl = () => {
    let img = element.querySelector('.np-swipe-in');
    if (!img) {
      img = document.createElement('img');
      img.className = 'np-swipe-in';
      img.alt = '';
      img.draggable = false;
      img.hidden = true;
      element.appendChild(img);
    }
    return img;
  };
  const placeIncoming = (art, dir, url) => {
    const img = incomingEl();
    if (!url || !art) { img.hidden = true; return img; }
    const root = element.getBoundingClientRect();
    const box = art.getBoundingClientRect();
    img.hidden = false;
    if (img.src !== url) img.src = url;
    img.style.left = `${box.left - root.left}px`;
    img.style.top = `${box.top - root.top}px`;
    img.style.width = `${box.width}px`;
    img.style.height = `${box.height}px`;
    return img;
  };

  element.addEventListener('pointerdown', (event) => {
    if (element.hidden || !matchMedia('(max-width:767px), (max-width:950px) and (max-height:500px) and (orientation:landscape)').matches || event.button > 0 || event.target.closest('button,input,a,select,textarea')) return;
    const inTop = !!event.target.closest('.np-top');
    const inCover = element.dataset.mode === 'art' && !!event.target.closest('.np-body,.np-art,.np-canvas,.np-lyric-line');
    const artEl = inCover ? element.querySelector('.np-art') : null;
    if (!inTop && !inCover) return;
    clearTimeout(timer);
    clearTimeout(swipeTimer);
    swipeGen++;
    reset();
    if (artEl) resetArt(artEl, element.querySelector('.np-canvas'));
    try { onArm?.(); } catch { /* the skip still uses whatever is already hot */ }
    drag = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      time: performance.now(),
      dx: 0,
      dy: 0,
      axis: null,
      art: (artEl && (onNext || onPrev)) ? artEl : null,
      canvas: inCover ? element.querySelector('.np-canvas') : null,
    };
  });

  element.addEventListener('pointermove', (event) => {
    if (!drag || drag.id !== event.pointerId) return;
    drag.dx = event.clientX - drag.x;
    drag.dy = event.clientY - drag.y;
    if (!drag.axis) {
      if (Math.abs(drag.dx) > 10 && Math.abs(drag.dx) > Math.abs(drag.dy) * 1.15) {
        if (drag.art) {
          drag.axis = 'x';
          drag.art.dataset.swiping = '1';
          drag.art.dispatchEvent(new CustomEvent('spotplus-swipe', { bubbles: true }));
          element.setPointerCapture?.(event.pointerId);
          const peek = drag.dx < 0 ? 'next' : 'prev';
          let url = '';
          try { url = coverFor?.(peek) || ''; } catch { url = ''; }
          drag.incoming = placeIncoming(drag.art, peek, url);
          drag.peek = peek;
        } else {
          drag = null;
          return;
        }
      } else if (drag.dy > 8 && drag.dy > Math.abs(drag.dx)) {
        drag.axis = 'y';
        element.setPointerCapture?.(event.pointerId);
        element.dataset.dragging = 'true';
      } else {
        return;
      }
    }
    if (event.cancelable) event.preventDefault();
    if (drag.axis === 'y') {
      const clampedY = Math.max(0, drag.dy);
      element.style.transform = `translate3d(0,${clampedY}px,0)`;
    } else if (drag.axis === 'x' && drag.art) {
      const width = drag.art.clientWidth || element.clientWidth || 360;
      const shift = resistedOffset(drag.dx, width);
      const peek = drag.dx < 0 ? 'next' : 'prev';
      if (peek !== drag.peek) {
        drag.peek = peek;
        let url = '';
        try { url = coverFor?.(peek) || ''; } catch { url = ''; }
        drag.incoming = placeIncoming(drag.art, peek, url);
      }
      drag.art.style.transition = 'none';
      drag.art.style.transform = `translate3d(${shift}px,0,0)`;
      if (drag.canvas) { drag.canvas.style.transition = 'none'; drag.canvas.style.transform = `translate3d(${shift}px,0,0)`; }
      if (drag.incoming && !drag.incoming.hidden) {
        const from = peek === 'next' ? width : -width;
        drag.incoming.style.transition = 'none';
        drag.incoming.style.transform = `translate3d(${from + shift}px,0,0)`;
      }
    }
  }, { passive: false });

  const end = (event, cancelled = false) => {
    if (!drag || drag.id !== event.pointerId) return;
    const current = drag;
    drag = null;
    delete element.dataset.dragging;
    const reduced = matchMedia('(prefers-reduced-motion:reduce)').matches || document.body.dataset.motion === 'reduced';
    const elapsed = performance.now() - current.time;
    const gen = ++swipeGen;

    if (current.axis === 'x' && current.art) {
      const art = current.art;
      const width = art.clientWidth || element.clientWidth || 360;
      const dir = !cancelled ? shouldSkipTrack(current.dx, current.dy, elapsed, width) : null;
      const settle = () => { if (gen === swipeGen) resetArt(art, current.canvas); };
      if (!dir) {
        art.style.transition = reduced ? 'none' : 'transform 200ms cubic-bezier(.2,.8,.2,1)';
        art.style.transform = '';
        if (current.canvas) { current.canvas.style.transition = art.style.transition; current.canvas.style.transform = ''; }
        if (current.incoming) { current.incoming.style.transition = art.style.transition; current.incoming.style.transform = ''; }
        swipeTimer = setTimeout(settle, reduced ? 0 : 200);
        return;
      }
      // The skip is committed on release. The picture can still be traveling.
      art.dataset.swiping = '';
      if (dir === 'next') onNext?.(); else onPrev?.();
      if (reduced) { settle(); return; }
      const out = dir === 'next' ? -1 : 1;
      const travel = 'transform 180ms cubic-bezier(.2,.7,.2,1)';
      art.style.transition = travel;
      art.style.transform = `translate3d(${out * 110}%,0,0)`;
      if (current.canvas) { current.canvas.style.transition = travel; current.canvas.style.transform = `translate3d(${out * 110}%,0,0)`; }
      if (current.incoming && !current.incoming.hidden) {
        current.incoming.style.transition = travel;
        current.incoming.style.transform = 'translate3d(0,0,0)';
      }
      swipeTimer = setTimeout(settle, 180);
      return;
    }

    if (current.axis === 'y') {
      const dismiss = !cancelled && shouldDismissPlayer(current.dx, Math.max(0, current.dy), elapsed, element.clientHeight);
      element.style.transition = reduced ? 'none' : 'transform 220ms cubic-bezier(.2,.8,.2,1)';
      element.style.transform = dismiss ? 'translate3d(0,100%,0)' : '';
      timer = setTimeout(() => {
        if (dismiss) close();
        reset();
      }, reduced ? 0 : 220);
    }
  };

  element.addEventListener('pointerup', (event) => end(event));
  element.addEventListener('pointercancel', (event) => end(event, true));
}
