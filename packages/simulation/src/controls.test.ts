import { describe, expect, it } from 'vitest';
import { createConfig } from '@dragon-dance/config';
import { resolveLeftStick, resolveRightStick } from './index.js';

describe('V12 hybrid input zones', () => {
  const config = createConfig();

  it('preserves the dead-zone and turn-only boundaries', () => {
    expect(resolveLeftStick({ x: 0.06, y: 0 }, config).movementMode).toBe('idle');
    expect(resolveLeftStick({ x: 0.061, y: 0 }, config).movementMode).toBe('turning');
    expect(resolveLeftStick({ x: 0.4, y: 0 }, config).movementMode).toBe('turning');
    expect(resolveLeftStick({ x: 0.4001, y: 0 }, config).movementMode).toBe('walking');
  });

  it('scales walking speed continuously and applies run/crouch modifiers', () => {
    expect(resolveLeftStick({ x: 0, y: 0.7 }, config).speedMetersPerSecond).toBeCloseTo(1.35);
    expect(resolveLeftStick({ x: 0, y: 1 }, config, true).speedMetersPerSecond).toBeCloseTo(4.4);
    expect(resolveLeftStick({ x: 0, y: 1 }, config, true, true).speedMetersPerSecond).toBeCloseTo(1.25);
  });

  it('maps the touched right-stick center forward and never permits a rearward component', () => {
    expect(resolveRightStick({ x: 0, y: 0 })).toEqual({ x: 0, y: 0, z: 1 });
    const rim = resolveRightStick({ x: 1, y: 0 });
    expect(rim.x).toBeCloseTo(1);
    expect(rim.z).toBeCloseTo(0);
    expect(resolveRightStick({ x: -1, y: 1 }).z).toBeGreaterThanOrEqual(0);
  });
});
