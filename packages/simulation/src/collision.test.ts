import { describe, expect, it } from 'vitest';
import { analyticCollisionAdapter } from './collision.js';

describe('analytic collision adapter', () => {
  it('returns the intersection parameters for crossing segments', () => {
    const closest = analyticCollisionAdapter.closestPointsOnSegments(
      { x: -1, y: 0, z: 0 }, { x: 1, y: 0, z: 0 },
      { x: 0, y: -1, z: 0 }, { x: 0, y: 1, z: 0 }
    );
    expect(closest.firstT).toBeCloseTo(0.5, 6);
    expect(closest.secondT).toBeCloseTo(0.5, 6);
    expect(closest.first).toEqual(closest.second);
  });

  it('returns a finite unit normal when segments coincide', () => {
    const normal = analyticCollisionAdapter.separatingNormal({ x: 1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: 0 });
    expect(Math.hypot(normal.x, normal.y, normal.z)).toBeCloseTo(1, 6);
    expect(Number.isFinite(normal.x + normal.y + normal.z)).toBe(true);
  });
});
