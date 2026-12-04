import type { DragonDanceConfig } from '@dragon-dance/config';
import { clamp, length2, normalize2 } from './math.js';
import type { MovementMode, RightStickInput, Vec2, Vec3 } from './types.js';

export interface LeftStickResolution {
  readonly facingRadians?: number;
  readonly movementMode: MovementMode;
  readonly speedMetersPerSecond: number;
  readonly cameraRelativeDirection: Vec2;
}

export function resolveLeftStick(input: Vec2 | undefined, config: DragonDanceConfig, run = false, crouch = false): LeftStickResolution {
  if (input === undefined) return { movementMode: 'idle', speedMetersPerSecond: 0, cameraRelativeDirection: { x: 0, y: 0 } };

  const radius = clamp(length2(input), 0, 1);
  if (radius <= config.joystickDeadZone) return { movementMode: 'idle', speedMetersPerSecond: 0, cameraRelativeDirection: { x: 0, y: 0 } };

  const direction = normalize2(input);
  const facingRadians = Math.atan2(direction.x, -direction.y);
  if (radius <= config.turnOnlyThreshold) {
    return { facingRadians, movementMode: 'turning', speedMetersPerSecond: 0, cameraRelativeDirection: direction };
  }

  const normalizedWalk = (radius - config.turnOnlyThreshold) / (1 - config.turnOnlyThreshold);
  const maximumSpeed = crouch ? config.crouchSpeedMetersPerSecond : run ? config.runSpeedMetersPerSecond : config.walkSpeedMetersPerSecond;
  return { facingRadians, movementMode: 'walking', speedMetersPerSecond: normalizedWalk * maximumSpeed, cameraRelativeDirection: direction };
}

export function resolveRightStick(input: RightStickInput): Vec3 {
  const radius = clamp(length2(input), 0, 1);
  if (radius === 0) return { x: 0, y: 0, z: 1 };
  const tiltRadians = (Math.PI / 2) * clamp(radius / 0.9, 0, 1);
  const azimuthRadians = Math.atan2(-input.y, input.x);
  const sineTilt = Math.sin(tiltRadians);
  return {
    x: sineTilt * Math.cos(azimuthRadians),
    y: sineTilt * Math.sin(azimuthRadians),
    z: Math.max(0, Math.cos(tiltRadians))
  };
}
