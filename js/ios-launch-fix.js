/* iOS bug: tapping Spot+ on the lock screen / Control Center can open a different
   Home Screen web app (WebKit bug 267810). Reports show iOS picks the app by the
   manifest "id" it saved at install time; Home Screen apps added before Spot+ had
   an id fall into an ambiguous bucket. The manifest now has id "spot-plus" and a
   start_url carrying ?app=2, so a launch tells us whether this icon was added
   before or after the fix. Old icons get a one-time tip to re-add Spot+. */
export const CLIP_MARK = 'app=2';
const FLAG = 'spotplus.clipV2', SEEN = 'spotplus.clipTipSeen';

export function isIOS(ua = '', platform = '', touch = 0) {
  return /iPhone|iPad|iPod/.test(ua) || (platform === 'MacIntel' && touch > 1);
}

/* Call once at startup with the launch query string (read before anything strips it). */
export function needsReinstallTip({ search = '', standalone = false, ios = false, storage }) {
  try {
    if (new URLSearchParams(search).get('app') === '2') { storage.setItem(FLAG, '1'); return false; }
    if (!ios || !standalone) return false;
    if (storage.getItem(FLAG) === '1' || storage.getItem(SEEN) === '1') return false;
    return true;
  } catch { return false; }
}

export function markTipSeen(storage) { try { storage.setItem(SEEN, '1'); } catch {} }
