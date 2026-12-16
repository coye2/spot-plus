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

/** The cover tracks the finger. It only resists once it has nearly left the frame. */
export function resistedOffset(dx, width = 360) {
  const limit = Math.max(120, width * 0.92);
  const sign = dx < 0 ? -1 : 1;
  const ax = Math.abs(dx);
  if (ax <= limit) return dx;
  return sign * (limit + (ax - limit) * 0.12);
}

export function bindPlayerDismiss(element, close, { onNext, onPrev, onArm, coverFor, onSlide, onCommit, onCancel } = {}) {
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
  const stageEl = () => {
    let stage = element.querySelector('.np-swipe-stage');
    if (!stage) {
      stage = document.createElement('div');
      stage.className = 'np-swipe-stage';
      stage.hidden = true;
      stage.innerHTML = '<img class="np-swipe-out" alt="" draggable="false"><img class="np-swipe-next" alt="" draggable="false">';
      element.appendChild(stage);
    }
    return stage;
  };
  const resetArt = (art, canvas) => {
    if (art) { art.style.visibility = ''; delete art.dataset.swiping; }
    if (canvas) canvas.style.opacity = '';
    const stage = element.querySelector('.np-swipe-stage');
    if (stage) stage.hidden = true;
  };
  const placeStage = (art) => {
    const stage = stageEl();
    const root = element.getBoundingClientRect();
    const box = art.getBoundingClientRect();
    stage.hidden = false;
    stage.style.left = `${box.left - root.left}px`;
    stage.style.top = `${box.top - root.top}px`;
    stage.style.width = `${box.width}px`;
    stage.style.height = `${box.height}px`;
    stage.style.borderRadius = getComputedStyle(art).borderRadius;
    return stage;
  };
  const paint = (art, shift) => {
    const stage = placeStage(art);
    const width = art.clientWidth || element.clientWidth || 360;
    const dir = shift < -1 ? 'next' : shift > 1 ? 'prev' : '';
    const currentUrl = art.querySelector('img')?.currentSrc || art.querySelector('img')?.src || '';
    const out = stage.querySelector('.np-swipe-out');
    const next = stage.querySelector('.np-swipe-next');
    if (out.dataset.src !== currentUrl) { out.dataset.src = currentUrl; out.src = currentUrl; }
    let url = '';
    if (dir) { try { url = coverFor?.(dir) || ''; } catch { url = ''; } }
    if (url) {
      if (next.dataset.src !== url) { next.dataset.src = url; next.src = url; }
      next.hidden = false;
    } else next.hidden = true;
    const from = dir === 'prev' ? -width : width;
    out.style.transition = 'none';
    next.style.transition = 'none';
    out.style.transform = `translate3d(${shift}px,0,0)`;
    next.style.transform = `translate3d(${from + shift}px,0,0)`;
    art.style.visibility = 'hidden';
    if (drag?.canvas) drag.canvas.style.opacity = '0';
    try { onSlide?.(dir, shift, width); } catch { /* labels are optional */ }
    return {stage, width, out, next};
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
      art: (artEl && (onNext || onPrev || onCommit)) ? artEl : null,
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
          paint(drag.art, drag.dx);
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
      paint(drag.art, resistedOffset(drag.dx, width));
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
      const shift = resistedOffset(current.dx, width);
      const dir = !cancelled ? shouldSkipTrack(current.dx, current.dy, elapsed, width) : null;
      const stage = element.querySelector('.np-swipe-stage');
      const settle = () => { if (gen === swipeGen) resetArt(art, current.canvas); };
      if (!dir || !stage) {
        try { onCancel?.(); } catch { /* restore labels */ }
        const back = 'transform 160ms cubic-bezier(.2,.8,.2,1)';
        stage?.querySelectorAll('img').forEach((img) => {
          const from = img.classList.contains('np-swipe-next') ? (shift < 0 ? width : -width) : 0;
          img.style.transition = reduced ? 'none' : back;
          img.style.transform = `translate3d(${from}px,0,0)`;
        });
        swipeTimer = setTimeout(settle, reduced ? 0 : 160);
        return;
      }
      art.dataset.swiping = '';
      try { onCommit?.(dir); } catch { /* the buttons still skip */ }
      if (!onCommit) { if (dir === 'next') onNext?.(); else onPrev?.(); }
      if (reduced) { settle(); return; }
      const velocity = Math.abs(current.dx) / Math.max(1, elapsed);
      const remain = Math.max(0, width - Math.abs(shift));
      const ms = Math.max(90, Math.min(180, remain / Math.max(0.8, velocity)));
      const travel = `transform ${Math.round(ms)}ms cubic-bezier(.2,.7,.2,1)`;
      const target = dir === 'next' ? -width : width;
      const from = dir === 'next' ? width : -width;
      const out = stage.querySelector('.np-swipe-out');
      const next = stage.querySelector('.np-swipe-next');
      if (out) { out.style.transition = travel; out.style.transform = `translate3d(${target}px,0,0)`; }
      if (next && !next.hidden) { next.style.transition = travel; next.style.transform = 'translate3d(0,0,0)'; }
      else if (next) next.style.transform = `translate3d(${from}px,0,0)`;
      swipeTimer = setTimeout(settle, ms);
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
