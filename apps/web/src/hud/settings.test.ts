import { describe, expect, it } from 'vitest';
import { DEFAULT_HUD_SETTINGS, applyHudLayoutPreset, loadHudSettings, normalizeHudSettings, saveHudSettings } from './settings.js';

describe('HUD settings', () => {
  it('clamps the approved size and opacity ranges', () => {
    expect(normalizeHudSettings({ sizePercent: 2, opacityPercent: 101 })).toEqual({ ...DEFAULT_HUD_SETTINGS, sizePercent: 65, opacityPercent: 100 });
  });

  it('persists normalized values and falls back safely', () => {
    const values = new Map<string, string>();
    const storage = { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => values.set(key, value) };
    saveHudSettings({ ...DEFAULT_HUD_SETTINGS, sizePercent: 120, opacityPercent: 55 }, storage);
    expect(loadHudSettings(storage)).toEqual({ ...DEFAULT_HUD_SETTINGS, sizePercent: 120, opacityPercent: 55 });
    expect(loadHudSettings(undefined)).toEqual(DEFAULT_HUD_SETTINGS);
  });

  it('provides persisted two, three, and four-finger layouts while preserving manual layouts as custom', () => {
    const fourFinger = applyHudLayoutPreset(DEFAULT_HUD_SETTINGS, 'four-finger');
    expect(fourFinger.layoutPreset).toBe('four-finger');
    expect(fourFinger.positions.actions).toEqual({ x: 50, y: 12 });
    expect(normalizeHudSettings({ positions: { ...DEFAULT_HUD_SETTINGS.positions, left: { x: 17, y: 22 } } }).layoutPreset).toBe('custom');
  });

  it('migrates an old saved manual layout into the v3 custom layout', () => {
    const values = new Map<string, string>([['dragon-dance.hud.v1', JSON.stringify({ sizePercent: 110, opacityPercent: 70, positions: { left: { x: 14, y: 12 }, right: { x: 86, y: 12 }, actions: { x: 88, y: 74 } } })]]);
    const storage = { getItem: (key: string) => values.get(key) ?? null };
    expect(loadHudSettings(storage)).toMatchObject({ sizePercent: 110, opacityPercent: 70, layoutPreset: 'custom', positions: { left: { x: 14, y: 12 } } });
  });

  it('moves a saved v2 default preset out of the top-right camera lane', () => {
    const oldThreeFinger = { sizePercent: 100, opacityPercent: 85, layoutPreset: 'three-finger', positions: { left: { x: 6, y: 5 }, right: { x: 94, y: 5 }, actions: { x: 94, y: 75 } } };
    const values = new Map<string, string>([['dragon-dance.hud.v2', JSON.stringify(oldThreeFinger)]]);
    const storage = { getItem: (key: string) => values.get(key) ?? null };
    expect(loadHudSettings(storage)).toMatchObject({ layoutPreset: 'three-finger', positions: { actions: { x: 94, y: 48 } } });
  });

  it('preserves a saved v2 custom action placement', () => {
    const values = new Map<string, string>([['dragon-dance.hud.v2', JSON.stringify({ layoutPreset: 'custom', positions: { left: { x: 9, y: 8 }, right: { x: 91, y: 8 }, actions: { x: 55, y: 31 } } })]]);
    const storage = { getItem: (key: string) => values.get(key) ?? null };
    expect(loadHudSettings(storage)).toMatchObject({ layoutPreset: 'custom', positions: { actions: { x: 55, y: 31 } } });
  });
});
