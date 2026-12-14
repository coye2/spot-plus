// One automatic look at a time. The first matching rule in priority order wins.
// Evaluated from the clock, the viewport and the system appearance. It never starts or stops audio.

export const RULE_PRESETS = Object.freeze({
  off: [],
  'night-paper': [{ when: 'night', style: 'paper', priority: 1 }],
  'wide-desk': [{ when: 'wide', style: 'desk', priority: 1 }],
  'phone-stick': [{ when: 'narrow', style: 'stick', priority: 1 }],
});

const whenMatches = (when, ctx) => {
  const hour = Number(ctx.hour);
  if (when === 'night') return hour >= 22 || hour < 6;
  if (when === 'day') return hour >= 6 && hour < 22;
  if (when === 'dark') return !!ctx.dark;
  if (when === 'narrow') return !!ctx.narrow;
  if (when === 'wide') return !!ctx.wide;
  if (when === 'landscape') return !!ctx.landscape;
  return false;
};

/** @returns {string|null} a style id, or null when no rule matches */
export function matchRule(rules, ctx = {}) {
  const list = Array.isArray(rules) ? rules.filter((r) => r && typeof r.style === 'string' && typeof r.when === 'string') : [];
  const ranked = [...list].sort((a, b) => (a.priority || 0) - (b.priority || 0));
  const hit = ranked.find((r) => whenMatches(r.when, ctx));
  return hit ? hit.style : null;
}
