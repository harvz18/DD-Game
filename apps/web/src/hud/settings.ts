export const HUD_SETTINGS_STORAGE_KEY = 'dragon-dance.hud.v3';
const LEGACY_HUD_SETTINGS_STORAGE_KEYS = ['dragon-dance.hud.v2', 'dragon-dance.hud.v1'] as const;

export type HudControl = 'left' | 'right' | 'actions';
export type HudLayoutPreset = 'two-finger' | 'three-finger' | 'four-finger' | 'custom';
export interface HudPosition { readonly x: number; readonly y: number; }
export type HudPositions = Readonly<Record<HudControl, HudPosition>>;

export interface HudSettings {
  readonly sizePercent: number;
  readonly opacityPercent: number;
  readonly layoutPreset: HudLayoutPreset;
  readonly positions: HudPositions;
}

const PRESET_POSITIONS: Readonly<Record<Exclude<HudLayoutPreset, 'custom'>, HudPositions>> = Object.freeze({
  'two-finger': { left: { x: 9, y: 6 }, right: { x: 91, y: 6 }, actions: { x: 91, y: 48 } },
  'three-finger': { left: { x: 6, y: 5 }, right: { x: 94, y: 5 }, actions: { x: 94, y: 48 } },
  'four-finger': { left: { x: 8, y: 6 }, right: { x: 92, y: 6 }, actions: { x: 50, y: 12 } }
});

const V2_PRESET_POSITIONS: Readonly<Record<Exclude<HudLayoutPreset, 'custom'>, HudPositions>> = Object.freeze({
  'two-finger': { left: { x: 9, y: 6 }, right: { x: 91, y: 6 }, actions: { x: 91, y: 74 } },
  'three-finger': { left: { x: 6, y: 5 }, right: { x: 94, y: 5 }, actions: { x: 94, y: 75 } },
  'four-finger': { left: { x: 8, y: 6 }, right: { x: 92, y: 6 }, actions: { x: 50, y: 78 } }
});

export const DEFAULT_HUD_SETTINGS: HudSettings = Object.freeze({ sizePercent: 100, opacityPercent: 85, layoutPreset: 'three-finger', positions: PRESET_POSITIONS['three-finger'] });

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}

function isLayoutPreset(value: unknown): value is HudLayoutPreset {
  return value === 'two-finger' || value === 'three-finger' || value === 'four-finger' || value === 'custom';
}

function normalizedPosition(value: HudPosition | undefined, fallback: HudPosition): HudPosition {
  return { x: clamp(value?.x ?? fallback.x, 2, 98), y: clamp(value?.y ?? fallback.y, 2, 98) };
}

export function normalizeHudSettings(value: Partial<HudSettings>): HudSettings {
  const layoutPreset = isLayoutPreset(value.layoutPreset) ? value.layoutPreset : value.positions === undefined ? DEFAULT_HUD_SETTINGS.layoutPreset : 'custom';
  const fallback = layoutPreset === 'custom' ? DEFAULT_HUD_SETTINGS.positions : PRESET_POSITIONS[layoutPreset];
  return {
    sizePercent: clamp(Number.isFinite(value.sizePercent) ? value.sizePercent as number : DEFAULT_HUD_SETTINGS.sizePercent, 65, 130),
    opacityPercent: clamp(Number.isFinite(value.opacityPercent) ? value.opacityPercent as number : DEFAULT_HUD_SETTINGS.opacityPercent, 25, 100),
    layoutPreset,
    positions: {
      left: normalizedPosition(value.positions?.left, fallback.left),
      right: normalizedPosition(value.positions?.right, fallback.right),
      actions: normalizedPosition(value.positions?.actions, fallback.actions)
    }
  };
}

export function applyHudLayoutPreset(settings: HudSettings, layoutPreset: Exclude<HudLayoutPreset, 'custom'>): HudSettings {
  return normalizeHudSettings({ ...settings, layoutPreset, positions: PRESET_POSITIONS[layoutPreset] });
}

export function loadHudSettings(storage: Pick<Storage, 'getItem'> | undefined): HudSettings {
  if (storage === undefined) return DEFAULT_HUD_SETTINGS;
  try {
    const current = storage.getItem(HUD_SETTINGS_STORAGE_KEY);
    if (current !== null) return normalizeHudSettings(JSON.parse(current) as Partial<HudSettings>);
    const legacy = LEGACY_HUD_SETTINGS_STORAGE_KEYS.map((key) => storage.getItem(key)).find((value): value is string => value !== null);
    if (legacy === undefined) return DEFAULT_HUD_SETTINGS;
    const parsed = JSON.parse(legacy) as Partial<HudSettings>;
    const layoutPreset = isLayoutPreset(parsed.layoutPreset) ? parsed.layoutPreset : undefined;
    const legacyPositions = layoutPreset === undefined || layoutPreset === 'custom' ? undefined : V2_PRESET_POSITIONS[layoutPreset];
    const wasOldPreset = legacyPositions !== undefined
      && parsed.positions?.left?.x === legacyPositions.left.x
      && parsed.positions?.left?.y === legacyPositions.left.y
      && parsed.positions?.right?.x === legacyPositions.right.x
      && parsed.positions?.right?.y === legacyPositions.right.y
      && parsed.positions?.actions?.x === legacyPositions.actions.x
      && parsed.positions?.actions?.y === legacyPositions.actions.y;
    if (!wasOldPreset) return normalizeHudSettings(parsed);
    const withoutLegacyPositions = { ...parsed };
    delete withoutLegacyPositions.positions;
    return normalizeHudSettings(withoutLegacyPositions);
  } catch {
    return DEFAULT_HUD_SETTINGS;
  }
}

export function saveHudSettings(settings: HudSettings, storage: Pick<Storage, 'setItem'> | undefined): void {
  if (storage === undefined) return;
  storage.setItem(HUD_SETTINGS_STORAGE_KEY, JSON.stringify(normalizeHudSettings(settings)));
}
