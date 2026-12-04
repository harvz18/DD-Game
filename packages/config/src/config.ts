import { CONFIG_VERSION, type ConfigOverrides, type ConfigValidationResult, type DragonDanceConfig } from './types.js';

const MIN_GRAVITY = 0;
const MAX_GRAVITY = 9.81 * 2;

export const DEFAULT_CONFIG: DragonDanceConfig = Object.freeze({
  version: CONFIG_VERSION,
  gravityMetersPerSecondSquared: 9.81,
  passiveGripResistance: 0.15,
  fabricDamping: 0.3,
  bendingResistance: 0.25,
  solverIterations: 40,
  turnOnlyThreshold: 0.4,
  joystickDeadZone: 0.06,
  reactiveSticks: true,
  adaptiveControls: true,
  footResistance: false,
  jumpAssistance: true,
  dragonBodyLengthMeters: 15.6,
  spanLengthMeters: 1.95,
  poleLengthMeters: 1.64,
  fabricParticles: 129,
  attachmentPoints: 9,
  physicsHz: 120,
  walkSpeedMetersPerSecond: 2.7,
  runSpeedMetersPerSecond: 4.4,
  crouchSpeedMetersPerSecond: 1.25,
  jumpHeightMeters: 1.1
});

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasFiniteNumber(record: Record<string, unknown>, key: keyof DragonDanceConfig, errors: string[]): number | undefined {
  const value = record[key];
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    errors.push(`${key} must be a finite number.`);
    return undefined;
  }
  return value;
}

function requireRange(value: number | undefined, key: string, min: number, max: number, errors: string[]): void {
  if (value !== undefined && (value < min || value > max)) {
    errors.push(`${key} must be between ${min} and ${max}.`);
  }
}

function requirePositiveInteger(value: number | undefined, key: string, errors: string[]): void {
  if (value !== undefined && (!Number.isInteger(value) || value <= 0)) {
    errors.push(`${key} must be a positive integer.`);
  }
}

export function validateConfig(value: unknown): ConfigValidationResult {
  const errors: string[] = [];
  if (!isRecord(value)) return { ok: false, errors: ['Config must be an object.'] };

  if (value.version !== CONFIG_VERSION) errors.push(`version must be ${CONFIG_VERSION}.`);

  const gravity = hasFiniteNumber(value, 'gravityMetersPerSecondSquared', errors);
  const passiveGripResistance = hasFiniteNumber(value, 'passiveGripResistance', errors);
  const fabricDamping = hasFiniteNumber(value, 'fabricDamping', errors);
  const bendingResistance = hasFiniteNumber(value, 'bendingResistance', errors);
  const solverIterations = hasFiniteNumber(value, 'solverIterations', errors);
  const turnOnlyThreshold = hasFiniteNumber(value, 'turnOnlyThreshold', errors);
  const joystickDeadZone = hasFiniteNumber(value, 'joystickDeadZone', errors);
  const dragonBodyLength = hasFiniteNumber(value, 'dragonBodyLengthMeters', errors);
  const spanLength = hasFiniteNumber(value, 'spanLengthMeters', errors);
  const poleLength = hasFiniteNumber(value, 'poleLengthMeters', errors);
  const fabricParticles = hasFiniteNumber(value, 'fabricParticles', errors);
  const attachmentPoints = hasFiniteNumber(value, 'attachmentPoints', errors);
  const physicsHz = hasFiniteNumber(value, 'physicsHz', errors);
  const walkSpeed = hasFiniteNumber(value, 'walkSpeedMetersPerSecond', errors);
  const runSpeed = hasFiniteNumber(value, 'runSpeedMetersPerSecond', errors);
  const crouchSpeed = hasFiniteNumber(value, 'crouchSpeedMetersPerSecond', errors);
  const jumpHeight = hasFiniteNumber(value, 'jumpHeightMeters', errors);

  requireRange(gravity, 'gravityMetersPerSecondSquared', MIN_GRAVITY, MAX_GRAVITY, errors);
  requireRange(passiveGripResistance, 'passiveGripResistance', 0, 1, errors);
  requireRange(fabricDamping, 'fabricDamping', 0, 1, errors);
  requireRange(bendingResistance, 'bendingResistance', 0, 1, errors);
  requireRange(solverIterations, 'solverIterations', 16, 64, errors);
  if (solverIterations !== undefined && solverIterations % 8 !== 0) errors.push('solverIterations must increment in steps of 8.');
  requireRange(turnOnlyThreshold, 'turnOnlyThreshold', 0.2, 0.65, errors);
  requireRange(joystickDeadZone, 'joystickDeadZone', 0, 1, errors);
  const positiveMeasurements: ReadonlyArray<readonly [string, number | undefined]> = [
    ['dragonBodyLengthMeters', dragonBodyLength],
    ['spanLengthMeters', spanLength],
    ['poleLengthMeters', poleLength],
    ['walkSpeedMetersPerSecond', walkSpeed],
    ['runSpeedMetersPerSecond', runSpeed],
    ['crouchSpeedMetersPerSecond', crouchSpeed],
    ['jumpHeightMeters', jumpHeight]
  ];
  positiveMeasurements.forEach(([key, candidate]) => requireRange(candidate, key, Number.EPSILON, Number.POSITIVE_INFINITY, errors));
  requirePositiveInteger(fabricParticles, 'fabricParticles', errors);
  requirePositiveInteger(attachmentPoints, 'attachmentPoints', errors);
  requirePositiveInteger(physicsHz, 'physicsHz', errors);
  if (fabricParticles !== undefined && attachmentPoints !== undefined && fabricParticles < attachmentPoints) {
    errors.push('fabricParticles must not be less than attachmentPoints.');
  }

  for (const key of ['reactiveSticks', 'adaptiveControls', 'footResistance', 'jumpAssistance'] as const) {
    if (typeof value[key] !== 'boolean') errors.push(`${key} must be a boolean.`);
  }

  return { ok: errors.length === 0, errors };
}

export function createConfig(overrides: ConfigOverrides = {}): DragonDanceConfig {
  const config: DragonDanceConfig = { ...DEFAULT_CONFIG, ...overrides };
  const result = validateConfig(config);
  if (!result.ok) throw new Error(`Invalid Dragon Dance config: ${result.errors.join(' ')}`);
  return Object.freeze(config);
}

