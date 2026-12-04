import type { Vec2, Vec3 } from './types.js';

export const EPSILON = 1e-12;

export function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}

export function length2(vector: Vec2): number {
  return Math.hypot(vector.x, vector.y);
}

export function normalize2(vector: Vec2): Vec2 {
  const length = length2(vector);
  return length > EPSILON ? { x: vector.x / length, y: vector.y / length } : { x: 0, y: 0 };
}

export function horizontalDistance(first: Vec3, second: Vec3): number {
  return Math.hypot(first.x - second.x, first.z - second.z);
}

export function rotateLocalDirectionToWorld(direction: Vec3, yaw: number): Vec3 {
  const sine = Math.sin(yaw);
  const cosine = Math.cos(yaw);
  return {
    x: direction.x * cosine + direction.z * sine,
    y: direction.y,
    z: -direction.x * sine + direction.z * cosine
  };
}
