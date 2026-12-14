// A short album carousel. Callers pass the albums they already have.
// Only the covers near the selection are returned, so a long library is not mounted at once.

export function coverAlbums(tracks = [], limit = 24) {
  const out = [];
  const seen = new Set();
  for (const t of tracks) {
    if (!t) continue;
    const key = String(t.albumId || t.album || t.id || '');
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push({
      key,
      title: t.album || t.title || 'Album',
      artist: t.artist || '',
      cover: t.cover || '',
      href: t.albumId ? `#/album/${t.albumId}` : '',
    });
    if (out.length >= limit) break;
  }
  return out;
}

/** Covers within `span` of index. Indexes outside the list are omitted, not duplicated. */
export function visibleWindow(items, index, span = 3) {
  const list = Array.isArray(items) ? items : [];
  const i = Math.max(0, Math.min(list.length - 1, index | 0));
  const out = [];
  for (let d = -span; d <= span; d++) {
    const at = i + d;
    if (at < 0 || at >= list.length) continue;
    out.push({ item: list[at], offset: d, index: at });
  }
  return out;
}

export function mountCoverFlow(root, albums, { onOpen } = {}) {
  if (!root) return () => {};
  let index = 0;
  const stage = root.querySelector('.flow-stage');
  const title = root.querySelector('[data-flow=title]');
  const artist = root.querySelector('[data-flow=artist]');
  const draw = () => {
    const windowed = visibleWindow(albums, index, 3);
    stage.replaceChildren();
    for (const slot of windowed) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'flow-card';
      b.style.setProperty('--off', String(slot.offset));
      b.setAttribute('aria-label', slot.item.title);
      const img = document.createElement('img');
      img.alt = '';
      img.draggable = false;
      if (slot.item.cover) img.src = slot.item.cover;
      b.append(img);
      b.addEventListener('click', () => {
        if (slot.offset !== 0) { index = slot.index; draw(); return; }
        onOpen?.(slot.item);
      });
      stage.append(b);
    }
    const current = albums[index];
    if (title) title.textContent = current?.title || '';
    if (artist) artist.textContent = current?.artist || '';
  };
  const step = (d) => { index = Math.max(0, Math.min(albums.length - 1, index + d)); draw(); };
  root.querySelector('[data-flow=prev]')?.addEventListener('click', () => step(-1));
  root.querySelector('[data-flow=next]')?.addEventListener('click', () => step(1));
  root.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
  });
  let x0 = 0;
  root.addEventListener('pointerdown', (e) => { x0 = e.clientX; });
  root.addEventListener('pointerup', (e) => {
    const dx = e.clientX - x0;
    if (Math.abs(dx) > 36) step(dx < 0 ? 1 : -1);
  });
  draw();
  return () => {};
}
