import type { Vec3 } from './types.js';

const EPSILON = 1e-9;

export interface ClosestSegmentPoints {
  readonly first: Vec3;
  readonly second: Vec3;
  readonly firstT: number;
  readonly secondT: number;
}

/**
 * Pure geometry boundary for collision backends. The current analytic adapter
 * is deterministic and dependency-free; a future Rapier adapter must match
 * these query contracts before it is allowed to replace it.
 */
export interface CollisionAdapter {
  closestPointsOnSegments(firstStart: Vec3, firstEnd: Vec3, secondStart: Vec3, secondEnd: Vec3): ClosestSegmentPoints;
  separatingNormal(firstDirection: Vec3, secondDirection: Vec3, offset: Vec3): Vec3;
}

function clamp01(value: number): number { return Math.max(0, Math.min(1, value)); }

function closestPointsOnSegments(a: Vec3, b: Vec3, c: Vec3, d: Vec3): ClosestSegmentPoints {
  const firstDirection = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
  const secondDirection = { x: d.x - c.x, y: d.y - c.y, z: d.z - c.z };
  const offset = { x: a.x - c.x, y: a.y - c.y, z: a.z - c.z };
  const firstLengthSquared = firstDirection.x ** 2 + firstDirection.y ** 2 + firstDirection.z ** 2;
  const secondLengthSquared = secondDirection.x ** 2 + secondDirection.y ** 2 + secondDirection.z ** 2;
  const firstToSecondDot = firstDirection.x * secondDirection.x + firstDirection.y * secondDirection.y + firstDirection.z * secondDirection.z;
  const firstOffsetDot = firstDirection.x * offset.x + firstDirection.y * offset.y + firstDirection.z * offset.z;
  const secondOffsetDot = secondDirection.x * offset.x + secondDirection.y * offset.y + secondDirection.z * offset.z;
  let firstT = 0;
  let secondT = 0;
  if (firstLengthSquared <= EPSILON && secondLengthSquared > EPSILON) secondT = clamp01(secondOffsetDot / secondLengthSquared);
  else if (firstLengthSquared > EPSILON && secondLengthSquared <= EPSILON) firstT = clamp01(-firstOffsetDot / firstLengthSquared);
  else if (firstLengthSquared > EPSILON && secondLengthSquared > EPSILON) {
    const denominator = firstLengthSquared * secondLengthSquared - firstToSecondDot ** 2;
    firstT = denominator <= EPSILON ? 0 : clamp01((firstToSecondDot * secondOffsetDot - firstOffsetDot * secondLengthSquared) / denominator);
    const unclampedSecondT = (firstToSecondDot * firstT + secondOffsetDot) / secondLengthSquared;
    if (unclampedSecondT < 0) { secondT = 0; firstT = clamp01(-firstOffsetDot / firstLengthSquared); }
    else if (unclampedSecondT > 1) { secondT = 1; firstT = clamp01((firstToSecondDot - firstOffsetDot) / firstLengthSquared); }
    else secondT = unclampedSecondT;
  }
  return { first: { x: a.x + firstDirection.x * firstT, y: a.y + firstDirection.y * firstT, z: a.z + firstDirection.z * firstT }, second: { x: c.x + secondDirection.x * secondT, y: c.y + secondDirection.y * secondT, z: c.z + secondDirection.z * secondT }, firstT, secondT };
}

function separatingNormal(firstDirection: Vec3, secondDirection: Vec3, offset: Vec3): Vec3 {
  const offsetLength = Math.hypot(offset.x, offset.y, offset.z);
  if (offsetLength > EPSILON) return { x: offset.x / offsetLength, y: offset.y / offsetLength, z: offset.z / offsetLength };
  const cross = { x: firstDirection.y * secondDirection.z - firstDirection.z * secondDirection.y, y: firstDirection.z * secondDirection.x - firstDirection.x * secondDirection.z, z: firstDirection.x * secondDirection.y - firstDirection.y * secondDirection.x };
  const crossLength = Math.hypot(cross.x, cross.y, cross.z);
  if (crossLength > EPSILON) return { x: cross.x / crossLength, y: cross.y / crossLength, z: cross.z / crossLength };
  const firstLength = Math.hypot(firstDirection.x, firstDirection.y, firstDirection.z);
  if (firstLength <= EPSILON) return { x: 1, y: 0, z: 0 };
  const axis = Math.abs(firstDirection.x / firstLength) < 0.8 ? { x: 1, y: 0, z: 0 } : { x: 0, y: 1, z: 0 };
  const perpendicular = { x: firstDirection.y * axis.z - firstDirection.z * axis.y, y: firstDirection.z * axis.x - firstDirection.x * axis.z, z: firstDirection.x * axis.y - firstDirection.y * axis.x };
  const perpendicularLength = Math.hypot(perpendicular.x, perpendicular.y, perpendicular.z) || 1;
  return { x: perpendicular.x / perpendicularLength, y: perpendicular.y / perpendicularLength, z: perpendicular.z / perpendicularLength };
}

export const analyticCollisionAdapter: CollisionAdapter = Object.freeze({ closestPointsOnSegments, separatingNormal });
