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

/** Recent release speed matters more than the time spent holding the sleeve. */
export function glideTime(distance, speed) {
  return Math.round(Math.max(110, Math.min(300, 105 + distance / (1.25 + Math.abs(speed)))));
}

export function bindPlayerDismiss(element, close, { onNext, onPrev, onArm, coverFor, onSlide, onCommit, onCancel, onSettled } = {}) {
  if (!element) return;
  let drag = null, timer = 0, landing = null, frame = 0;
  element.addEventListener('dragstart', event => {
    if (event.target.closest('.np-art, .np-canvas')) event.preventDefault();
  });
  const reset = () => {
    element.style.transform = '';
    element.style.transition = '';
    delete element.dataset.dragging;
  };

  // Measure once before moving either image. Inset sleeves (Folio, Vinyl)
  // and the panoramic Vista cover do not fill the artwork container.
  function prepare(d) {
    const {art} = d;
    const img = art.querySelector('#npArt');
    if (!img) return false;
    const style = getComputedStyle(img);
    const width = img.getBoundingClientRect().width || art.clientWidth;
    if (!width) return false;
    const frozenTransform = style.transform;
    const box = {
      left: img.offsetLeft+'px', top: img.offsetTop+'px',
      width: style.width, height: style.height,
      borderRadius: style.borderRadius, padding: style.padding,
      objectFit: style.objectFit, backgroundColor: style.backgroundColor,
    };
    let next = art.querySelector('.np-art-next');
    if (!next) {
      next = document.createElement('img');
      next.className = 'np-art-next';
      next.alt = '';
      next.draggable = false;
      next.hidden = true;
      art.appendChild(next);
    }
    Object.assign(next.style, box);
    // Preserve the paused scale for both images until playback has settled.
    art.style.setProperty('--swipe-transform', frozenTransform);
    art.style.setProperty('--swipe-width', box.width);
    art.style.setProperty('--swipe-height', box.height);
    Object.assign(d, {img, next, width, shift:0, direction:'', preview:''});
    art.dataset.swiping = '1';
    element.dataset.swipeLock = '1';
    art.dispatchEvent(new CustomEvent('spotplus-swipe', {bubbles:true}));
    return true;
  }

  function paint(d) {
    const {img, next, width} = d;
    const x = d.dx + d.carry;
    const direction = x < 0 ? 'next' : x > 0 ? 'prev' : '';
    if (direction !== d.direction) {
      d.direction = direction;
      const url = direction && coverFor?.(direction);
      if (url && next.getAttribute('src') !== url) next.src = url;
      next.hidden = !url;
    }
    const offset = resistedOffset(x, width);
    d.shift = next.hidden ? Math.sign(offset)*Math.min(45,Math.abs(offset)*0.25)
      : Math.max(-width, Math.min(width, offset));
    d.side = direction === 'prev' ? -width : width;
    // Individual translate preserves the theme's scale and rotation.
    img.style.translate = d.shift+'px 0';
    if (!next.hidden) next.style.translate = (d.side+d.shift)+'px 0';
    const preview = Math.abs(d.shift)>width*0.18 ? direction : '';
    if (preview !== d.preview) {
      d.preview = preview;
      onSlide?.(preview, d.shift, width);
    }
  }

  function settle(d, skip, reduced) {
    const {art,img,next,side,shift} = d;
    const target = skip && !next.hidden ? -side : 0;
    const animations = [];
    const finish = (grab = false) => {
      if (landing !== finish) return;
      // Re-grab the moving cover at its displayed position instead of
      // snapping to center when two skips overlap.
      const visible = target ? next : img;
      const carry = grab ? parseFloat(getComputedStyle(visible).translate) || 0 : 0;
      landing = null;
      for (const a of animations) a.cancel();
      if (skip && !next.hidden && !onSettled) img.src = next.src;
      img.style.translate = '';
      next.style.translate = '';
      next.hidden = true;
      art.style.removeProperty('--swipe-transform');
      art.style.removeProperty('--swipe-width');
      art.style.removeProperty('--swipe-height');
      delete art.dataset.swiping;
      delete element.dataset.swipeLock;
      onSettled?.();
      return carry;
    };
    landing = finish;
    const distance = Math.abs(target-shift);
    if (reduced || distance < 1 || !img.animate) return finish();
    const duration = skip ? glideTime(distance, d.velocity) : Math.min(225,glideTime(distance,0));
    const options = {duration, easing:'cubic-bezier(.18,.72,.24,1)', fill:'both'};
    // Both layers start on the same timeline. Clean up only after the last
    // frame, even when the skip kept the main thread busy.
    for (const [node, start] of [[img,0],[next,side]]) {
      if (node.hidden) continue;
      animations.push(node.animate([
        {translate:(start+shift)+'px 0'}, {translate:(start+target)+'px 0'},
      ],options));
    }
    animations[0].onfinish = animations[0].oncancel = () => finish();
  }

  element.addEventListener('pointerdown', event => {
    if (drag || event.isPrimary === false || element.hidden || !matchMedia('(max-width:767px), (max-width:950px) and (max-height:500px) and (orientation:landscape)').matches || event.button > 0 || event.target.closest('button,input,a,select,textarea')) return;
    const inTop = event.target.closest('.np-top');
    const inCover = element.dataset.mode === 'art' && event.target.closest('.np-body,.np-art,.np-canvas');
    if (!inTop && !inCover) return;
    clearTimeout(timer);
    reset();
    if (inCover) onArm?.();
    drag = {
      id:event.pointerId, x:event.clientX, y:event.clientY,
      time:event.timeStamp, last:event.timeStamp, dx:0, dy:0, velocity:0,
      art:inCover && (onNext || onPrev || onCommit) ? element.querySelector('.np-art') : null,
    };
  });

  function sample(d, event) {
    const x = event.clientX-d.x;
    const dt = event.timeStamp-d.last;
    if (dt>80) d.velocity=0;
    else if (dt>0 && x!==d.dx) d.velocity=0.35*d.velocity+0.65*(x-d.dx)/dt;
    d.last=event.timeStamp;
    d.dx=x;
    d.dy=event.clientY-d.y;
  }
  element.addEventListener('pointermove', event => {
    const d=drag;
    if (!d || d.id!==event.pointerId) return;
    sample(d,event);
    if (!d.axis) {
      if (Math.abs(d.dx)>6 && Math.abs(d.dx)>Math.abs(d.dy)*1.15) {
        d.carry = landing?.(true) || 0;
        if (!d.art || !prepare(d)) { drag=null; return; }
        d.axis='x';
      } else if (d.dy>8 && d.dy>Math.abs(d.dx)) {
        d.axis='y';
        element.dataset.dragging='true';
      } else return;
      element.setPointerCapture?.(d.id);
    }
    if (event.cancelable) event.preventDefault();
    if (frame) return;
    frame=requestAnimationFrame(()=>{
      frame=0;
      if (drag!==d) return;
      if (d.axis==='x') paint(d);
      else element.style.transform='translate3d(0,'+Math.max(0,d.dy)+'px,0)';
    });
  }, {passive:false});

  function end(event,cancelled=false) {
    const d=drag;
    if (!d || d.id!==event.pointerId) return;
    drag=null;
    cancelAnimationFrame(frame);
    frame=0;
    delete element.dataset.dragging;
    if (!d.axis) return;
    if (!cancelled) sample(d,event);
    const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches ||
      document.body.dataset.motion==='reduced' || document.body.dataset.anim==='reduced';
    const elapsed=event.timeStamp-d.time;
    if (d.axis==='x') {
      const dir=!cancelled && shouldSkipTrack(d.dx,d.dy,elapsed,d.width);
      // Very fast repeated flicks may cross the release threshold before
      // the previously incoming sleeve has fully entered the frame.
      if (dir && (d.dx+d.carry)*d.dx<0) d.carry=-d.dx+Math.sign(d.dx);
      paint(d);
      let skip=false;
      try {
        if (dir) skip=(onCommit ? onCommit(dir) : dir==='next'?onNext?.():onPrev?.())!==false;
        if (!skip) onCancel?.();
      } finally {
        settle(d,skip,reduced);
      }
    } else {
      const dismiss=!cancelled && shouldDismissPlayer(d.dx,Math.max(0,d.dy),elapsed,element.clientHeight);
      element.style.transition=reduced?'none':'transform 220ms cubic-bezier(.2,.8,.2,1)';
      element.style.transform=dismiss?'translateY(100%)':'';
      timer=setTimeout(()=>{if(dismiss)close();reset();},reduced?0:220);
    }
  }
  element.addEventListener('pointerup',event=>end(event));
  element.addEventListener('pointercancel',event=>end(event,true));
  element.addEventListener('lostpointercapture',event=>{if(event.target===element)end(event,true);});
}
