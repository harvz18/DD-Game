export const CONFIG_VERSION = 12 as const;

export interface DragonDanceConfig {
  readonly version: typeof CONFIG_VERSION;
  readonly gravityMetersPerSecondSquared: number;
  readonly passiveGripResistance: number;
  readonly fabricDamping: number;
  readonly bendingResistance: number;
  readonly solverIterations: number;
  readonly turnOnlyThreshold: number;
  readonly joystickDeadZone: number;
  readonly reactiveSticks: boolean;
  readonly adaptiveControls: boolean;
  readonly footResistance: boolean;
  readonly jumpAssistance: boolean;
  readonly dragonBodyLengthMeters: number;
  readonly spanLengthMeters: number;
  readonly poleLengthMeters: number;
  readonly fabricParticles: number;
  readonly attachmentPoints: number;
  readonly physicsHz: number;
  readonly walkSpeedMetersPerSecond: number;
  readonly runSpeedMetersPerSecond: number;
  readonly crouchSpeedMetersPerSecond: number;
  readonly jumpHeightMeters: number;
}

export type ConfigOverrides = Partial<Omit<DragonDanceConfig, 'version'>>;

export interface ConfigValidationResult {
  readonly ok: boolean;
  readonly errors: readonly string[];
}

