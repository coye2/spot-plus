// Your Week (6.0): a weekly listening snapshot from the history on this device, like Spotify's listening stats.
// Plays under 30 seconds don't count. Everything here is computed on the device; nothing is sent anywhere.
const DAY = 86400000;
const MIN_MS = 30000;
const key = (artist, title) => `${String(artist || '').toLowerCase().trim()}\u0001${String(title || '').toLowerCase().trim()}`;

/** Local midnight at or before `t`. */
export function startOfDay(t) { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); }

/**
 * The week ending today (this day and the six before it), compared with the week before.
 * Returns plain numbers and lists, ready to render.
 */
export function weekModel(records = [], now = Date.now()) {
  const today = startOfDay(now), from = today - 6 * DAY, prevFrom = from - 7 * DAY;
  const counted = records.filter((r) => r && r.artist && r.title && r.ms >= MIN_MS && Number.isFinite(r.endedAt) && r.endedAt <= now + 60000);
  const week = counted.filter((r) => r.endedAt >= from);
  const prev = counted.filter((r) => r.endedAt >= prevFrom && r.endedAt < from);
  const before = counted.filter((r) => r.endedAt < from);
  const minutes = (list) => Math.round(list.reduce((n, r) => n + r.ms, 0) / 60000);

  const songs = new Map(), artists = new Map();
  for (const r of week) {
    const k = key(r.artist, r.title);
    const s = songs.get(k) || { title: r.title, artist: r.artist, cover: '', spotifyId: '', plays: 0, ms: 0 };
    s.plays++; s.ms += r.ms; s.cover ||= r.cover || ''; s.spotifyId ||= r.spotifyId || ''; songs.set(k, s);
    const a = artists.get(r.artist.toLowerCase()) || { name: r.artist, cover: '', plays: 0, ms: 0 };
    a.plays++; a.ms += r.ms; a.cover ||= r.cover || ''; artists.set(r.artist.toLowerCase(), a);
  }
  const rank = (a, b) => b.plays - a.plays || b.ms - a.ms;
  const topSongs = [...songs.values()].sort(rank).slice(0, 10);
  const topArtists = [...artists.values()].sort(rank).slice(0, 6);

  // Minutes per day, oldest first, with short weekday labels.
  const days = Array.from({ length: 7 }, (_, i) => {
    const start = from + i * DAY;
    return { start, label: new Date(start + 12 * 3600000).toLocaleDateString(undefined, { weekday: 'short' }), minutes: 0 };
  });
  for (const r of week) {
    const i = Math.floor((startOfDay(r.endedAt) - from) / DAY);
    if (days[i]) days[i].minutes += r.ms / 60000;
  }
  for (const d of days) d.minutes = Math.round(d.minutes);

  // The hour with the most listening.
  const hours = new Array(24).fill(0);
  for (const r of week) hours[new Date(r.endedAt).getHours()] += r.ms;
  const topHour = week.length ? hours.indexOf(Math.max(...hours)) : null;

  // Artists heard for the first time this week (nothing from them before it on this device).
  const known = new Set(before.map((r) => r.artist.toLowerCase()));
  const discoveries = topArtists.length ? [...artists.values()].filter((a) => !known.has(a.name.toLowerCase())).sort(rank).slice(0, 6) : [];

  // Days in a row with listening, ending today (or yesterday, if today has none yet).
  const daysHeard = new Set(counted.map((r) => startOfDay(r.endedAt)));
  let streak = 0;
  for (let d = daysHeard.has(today) ? today : today - DAY; daysHeard.has(d); d -= DAY) streak++;

  // The four weeks up to this one, for a small trend line.
  const trend = Array.from({ length: 4 }, (_, i) => {
    const end = from - (3 - i) * 7 * DAY + 7 * DAY, start = end - 7 * DAY;
    return Math.round(counted.filter((r) => r.endedAt >= start && r.endedAt < end).reduce((n, r) => n + r.ms, 0) / 60000);
  });

  const mins = minutes(week), prevMins = minutes(prev);
  const busiest = days.reduce((b, d) => (d.minutes > b.minutes ? d : b), days[0]);
  const highlights = [];
  const repeat = topSongs[0];
  if (repeat && repeat.plays >= 3) highlights.push({ kind: 'repeat', title: 'On repeat', text: `“${repeat.title}” ${repeat.plays} times`, cover: repeat.cover });
  if (discoveries[0]) highlights.push({ kind: 'new', title: discoveries.length > 1 ? `${discoveries.length} new artists` : 'New artist', text: discoveries.slice(0, 3).map((a) => a.name).join(', '), cover: discoveries[0].cover });
  if (busiest?.minutes >= 10) highlights.push({ kind: 'day', title: 'Biggest day', text: `${new Date(busiest.start + 12 * 3600000).toLocaleDateString(undefined, { weekday: 'long' })}, ${busiest.minutes} min` });
  if (streak >= 3) highlights.push({ kind: 'streak', title: 'Streak', text: `${streak} days in a row` });

  return {
    from, to: now, minutes: mins, prevMinutes: prevMins,
    change: prevMins ? Math.round(((mins - prevMins) / prevMins) * 100) : null,
    plays: week.length, songs: songs.size, artistsCount: artists.size,
    topSongs, topArtists, discoveries, days, topHour, streak, trend, highlights,
    empty: !week.length,
  };
}

/** "Dec 13 – 19" style label for the week. */
export function weekLabel(m) {
  const f = new Date(m.from), t = new Date(m.to);
  const month = (d) => d.toLocaleDateString(undefined, { month: 'short' });
  return f.getMonth() === t.getMonth()
    ? `${month(f)} ${f.getDate()} – ${t.getDate()}`
    : `${month(f)} ${f.getDate()} – ${month(t)} ${t.getDate()}`;
}

function fit(g, text, width) {
  let s = String(text || '');
  while (g.measureText(s).width > width && s.length > 2) s = s.slice(0, -2) + '…';
  if (g.measureText(s).width > width) s = s.slice(0, 1);
  return s;
}
function loadImage(src) {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    const img = new Image(); img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img); img.onerror = () => resolve(null);
    img.src = src; setTimeout(() => resolve(null), 4000);
  });
}

/** A 1080×1920 story image of the week (PNG blob). */
export async function renderWeekCard(m, { accent = '#1ed760', name = '' } = {}) {
  const W = 1080, H = 1920, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, W * 0.4, H);
  grad.addColorStop(0, accent); grad.addColorStop(0.5, '#121212'); grad.addColorStop(1, '#050505');
  g.fillStyle = grad; g.fillRect(0, 0, W, H);
  const font = (w, s) => `${w} ${s}px Inter, Arial, sans-serif`;
  g.fillStyle = '#fff'; g.textAlign = 'left';
  g.font = font(700, 40); g.fillText(fit(g, (name ? name.toUpperCase() + '’S ' : 'MY ') + 'WEEK IN MUSIC', W - 180), 90, 150);
  g.font = font(500, 36); g.fillStyle = 'rgba(255,255,255,.75)'; g.fillText(weekLabel(m), 90, 205);
  g.fillStyle = '#fff'; g.font = font(800, 200); g.fillText(String(m.minutes), 90, 440);
  g.font = font(600, 44); g.fillStyle = 'rgba(255,255,255,.8)'; g.fillText('minutes listened', 96, 510);
  // Day bars.
  const max = Math.max(1, ...m.days.map((d) => d.minutes)), bw = 96, gap = 34, base = 880;
  m.days.forEach((d, i) => {
    const x = 90 + i * (bw + gap), h = Math.max(8, Math.round((d.minutes / max) * 260));
    g.fillStyle = d.minutes === max && max > 1 ? '#fff' : 'rgba(255,255,255,.35)';
    g.beginPath(); g.roundRect ? g.roundRect(x, base - h, bw, h, 18) : g.rect(x, base - h, bw, h); g.fill();
    g.fillStyle = 'rgba(255,255,255,.7)'; g.font = font(600, 30); g.textAlign = 'center';
    g.fillText(d.label.slice(0, 3), x + bw / 2, base + 50); g.textAlign = 'left';
  });
  // Top songs with covers.
  g.font = font(700, 40); g.fillStyle = 'rgba(255,255,255,.7)'; g.fillText('Top songs', 90, 1040);
  const covers = await Promise.all(m.topSongs.slice(0, 5).map((s) => loadImage(s.cover)));
  m.topSongs.slice(0, 5).forEach((s, i) => {
    const y = 1080 + i * 130, img = covers[i];
    if (img) { g.save(); g.beginPath(); g.roundRect ? g.roundRect(90, y, 104, 104, 14) : g.rect(90, y, 104, 104); g.clip(); g.drawImage(img, 90, y, 104, 104); g.restore(); }
    else { g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(90, y, 104, 104); }
    g.fillStyle = '#fff'; g.font = font(700, 42); g.fillText(fit(g, s.title, W - 360), 226, y + 48);
    g.fillStyle = 'rgba(255,255,255,.7)'; g.font = font(500, 34); g.fillText(fit(g, `${s.artist} · ${s.plays} ${s.plays === 1 ? 'play' : 'plays'}`, W - 360), 226, y + 92);
  });
  g.textAlign = 'center'; g.font = font(700, 40); g.fillStyle = 'rgba(255,255,255,.85)'; g.fillText('Spot+', W / 2, H - 90);
  return new Promise((resolve) => c.toBlob(resolve, 'image/png'));
}
