import { describe, expect, it } from 'vitest';
import { createConfig, DEFAULT_CONFIG, validateConfig } from './index.js';

describe('V12 configuration', () => {
  it('preserves the approved V12 defaults with SI-unit field names', () => {
    expect(DEFAULT_CONFIG).toMatchObject({
      gravityMetersPerSecondSquared: 9.81,
      solverIterations: 40,
      turnOnlyThreshold: 0.4,
      joystickDeadZone: 0.06,
      dragonBodyLengthMeters: 15.6,
      spanLengthMeters: 1.95,
      poleLengthMeters: 1.64,
      fabricParticles: 129,
      attachmentPoints: 9,
      physicsHz: 120
    });
  });

  it('rejects non-finite, out-of-range, and invalid iteration values', () => {
    expect(validateConfig({ ...DEFAULT_CONFIG, gravityMetersPerSecondSquared: Number.NaN }).ok).toBe(false);
    expect(validateConfig({ ...DEFAULT_CONFIG, turnOnlyThreshold: 0.7 }).ok).toBe(false);
    expect(validateConfig({ ...DEFAULT_CONFIG, solverIterations: 42 }).ok).toBe(false);
  });

  it('creates an immutable validated override', () => {
    const config = createConfig({ walkSpeedMetersPerSecond: 3 });
    expect(config.walkSpeedMetersPerSecond).toBe(3);
    expect(Object.isFrozen(config)).toBe(true);
  });
});

