export const PVP_PROFILES_STORAGE_KEY = 'j4n-fix:pvp-profiles:v1';
export const PVP_SELECTED_PROFILE_KEY = 'j4n-fix:pvp-profile-selected:v1';

export function createDefaultPvpProfile(id = 'default') {
  return {
    id,
    name: 'Perfil padrão',
    dpi: 800,
    sensitivity: -30,
    gamma: 1,
    crosshairStyle: 'cross',
    color: '#ffffff',
    size: 3,
    thickness: 1,
    gap: 3,
    opacity: 100,
    verticalOffset: 0,
    dot: false,
    outline: true,
    extraCommands: '',
  };
}

function clampNumber(value, minimum, maximum, fallback) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.min(maximum, Math.max(minimum, number)) : fallback;
}

export function normalizePvpProfile(value, fallbackId = 'default') {
  const base = createDefaultPvpProfile(fallbackId);
  const candidate = value && typeof value === 'object' ? value : {};
  const color = typeof candidate.color === 'string' && /^#[0-9a-f]{6}$/i.test(candidate.color)
    ? candidate.color
    : base.color;
  const style = ['cross', 'dot', 'circle'].includes(candidate.crosshairStyle)
    ? candidate.crosshairStyle
    : base.crosshairStyle;

  return {
    ...base,
    ...candidate,
    id: typeof candidate.id === 'string' && candidate.id ? candidate.id.slice(0, 80) : fallbackId,
    name: typeof candidate.name === 'string' && candidate.name.trim()
      ? candidate.name.trim().slice(0, 32)
      : base.name,
    dpi: Math.round(clampNumber(candidate.dpi, 100, 50000, base.dpi)),
    sensitivity: clampNumber(candidate.sensitivity, -100, 100, base.sensitivity),
    gamma: clampNumber(candidate.gamma, 0.5, 3, base.gamma),
    crosshairStyle: style,
    color,
    size: clampNumber(candidate.size, 1, 20, base.size),
    thickness: clampNumber(candidate.thickness, 0.5, 8, base.thickness),
    gap: clampNumber(candidate.gap, 0, 20, base.gap),
    opacity: Math.round(clampNumber(candidate.opacity, 10, 100, base.opacity)),
    verticalOffset: Math.round(clampNumber(candidate.verticalOffset, -100, 100, base.verticalOffset)),
    dot: candidate.dot == null ? base.dot : Boolean(candidate.dot),
    outline: candidate.outline == null ? base.outline : Boolean(candidate.outline),
    extraCommands: typeof candidate.extraCommands === 'string' ? candidate.extraCommands.slice(0, 1200) : '',
  };
}

export function loadPvpProfiles(storage) {
  try {
    if (storage === undefined) storage = globalThis.localStorage;
    const saved = storage?.getItem(PVP_PROFILES_STORAGE_KEY);
    const parsed = saved ? JSON.parse(saved) : [];
    if (Array.isArray(parsed) && parsed.length) {
      return parsed.slice(0, 12).map((profile, index) => normalizePvpProfile(profile, 'profile-' + index));
    }
  } catch {
    // Dados locais inválidos são ignorados; o perfil padrão continua disponível.
  }
  return [createDefaultPvpProfile()];
}

export function createPvpPreset(preset, current) {
  const presets = {
    cross: { crosshairStyle: 'cross', color: '#ffffff', size: 3, thickness: 1, gap: 3, opacity: 100, verticalOffset: 0, dot: false, outline: true },
    dot: { crosshairStyle: 'dot', color: '#7cff7a', size: 4, thickness: 2, gap: 2, opacity: 100, verticalOffset: 0, dot: true, outline: true },
    circle: { crosshairStyle: 'circle', color: '#56d8ff', size: 5, thickness: 1, gap: 4, opacity: 90, verticalOffset: 0, dot: false, outline: true },
  };
  return normalizePvpProfile({ ...current, ...(presets[preset] || {}) }, current?.id || 'default');
}

function numberText(value) {
  return String(Number(value));
}

export function buildHistoricalF8Commands(profile) {
  const item = normalizePvpProfile(profile);
  const rgb = item.color.slice(1).match(/.{2}/g).map((part) => parseInt(part, 16));
  const style = item.crosshairStyle === 'dot' ? 2 : item.crosshairStyle === 'circle' ? 3 : 4;
  const alpha = Math.round(item.opacity * 2.55);
  const generated = [
    'profile_mousefovscale ' + numberText(item.sensitivity),
    'profile_reticulesize ' + numberText(item.size),
    'profile_gamma ' + numberText(item.gamma),
    'cl_customCrosshair true',
    'cl_crosshairstyle ' + style,
    'cl_crosshairsize ' + numberText(item.size),
    'cl_crosshairthickness ' + numberText(item.thickness),
    'cl_crosshairgap ' + numberText(item.gap),
    'cl_crosshairdot ' + (item.dot || item.crosshairStyle === 'dot' ? 1 : 0),
    'cl_crosshair_drawoutline ' + (item.outline ? 1 : 0),
    'cl_crosshaircolor 5',
    'cl_crosshaircolor_r ' + rgb[0],
    'cl_crosshaircolor_g ' + rgb[1],
    'cl_crosshaircolor_b ' + rgb[2],
    'cl_crosshairalpha ' + alpha,
  ];
  const extras = item.extraCommands.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  return [...generated, ...extras].join('\n');
}

export function toCrosshairOverlayConfig(profile, enabled = false) {
  const item = normalizePvpProfile(profile);
  return {
    enabled,
    shape: item.crosshairStyle,
    color: item.color,
    size: item.size * 2,
    thickness: item.thickness,
    gap: item.gap * 2,
    opacity: item.opacity / 100,
    verticalOffset: item.verticalOffset,
    dot: item.dot || item.crosshairStyle === 'dot',
    outline: item.outline,
  };
}
