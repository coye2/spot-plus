// A theme file is data. It cannot carry markup, scripts or arbitrary CSS.

const MODES = new Set(['light', 'dark', 'system', 'clear']);

export function exportPack(settings = {}, allowedStyles = []) {
  const allowed = new Set(allowedStyles);
  const uiStyle = allowed.has(settings.uiStyle) ? settings.uiStyle : 'original';
  const themeMode = MODES.has(settings.themeMode) ? settings.themeMode : 'dark';
  const themePreset = String(settings.themePreset || 'pine').replace(/[^a-z0-9-]/gi, '').slice(0, 40) || 'pine';
  return {
    format: 'spotplus-theme',
    version: 1,
    uiStyle,
    themePreset,
    themeMode,
    drivingMode: !!settings.drivingMode,
    immersive: !!settings.immersive,
    interfaceRules: Array.isArray(settings.interfaceRules) ? settings.interfaceRules.slice(0, 4).map((r) => ({
      when: String(r.when || '').slice(0, 20),
      style: allowed.has(r.style) ? r.style : 'original',
      priority: Number.isFinite(r.priority) ? r.priority : 1,
    })) : [],
  };
}

export function importPack(raw, allowedStyles = []) {
  if (typeof raw !== 'string' || raw.length > 8000) throw new Error('That theme file is too large.');
  if (/[<>]|javascript:|expression\s*\(/i.test(raw)) throw new Error('That theme file is not allowed.');
  let data;
  try { data = JSON.parse(raw); } catch { throw new Error('That theme file is not valid JSON.'); }
  if (!data || data.format !== 'spotplus-theme' || data.version !== 1) throw new Error('Unrecognized theme file.');
  return exportPack(data, allowedStyles);
}
