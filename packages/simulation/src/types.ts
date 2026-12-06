import type { DragonDanceConfig } from '@dragon-dance/config';

export const FIXED_TIME_STEP_SECONDS = 1 / 120;
export const PERFORMER_COUNT = 9 as const;

export interface Vec2 {
  readonly x: number;
  readonly y: number;
}

export interface Vec3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export type MovementMode = 'idle' | 'turning' | 'walking';

export interface RightStickInput {
  readonly x: number;
  readonly y: number;
}

export interface PerformerInput {
  readonly performerId: number;
  readonly sequence: number;
  readonly tick: number;
  readonly leftStick?: Vec2;
  readonly rightStick?: RightStickInput;
  readonly run?: boolean;
  readonly crouch?: boolean;
  readonly jump?: boolean;
}

export interface PerformerState {
  readonly id: number;
  readonly rootPosition: Vec3;
  readonly facingRadians: number;
  readonly stickDirectionLocal: Vec3;
  readonly pole: PoleState;
  readonly grip: GripKinematicsState;
  readonly movementMode: MovementMode;
  readonly actualSpeedMetersPerSecond: number;
  readonly verticalVelocityMetersPerSecond: number;
}

export interface PoleState {
  readonly gripPosition: Vec3;
  readonly directionWorld: Vec3;
  readonly topPosition: Vec3;
  readonly bottomPosition: Vec3;
}

/** Serializable kinematic contacts for the future two-hand grip solver. */
export interface GripKinematicsState {
  readonly leftShoulderPosition: Vec3;
  readonly rightShoulderPosition: Vec3;
  readonly leftElbowPosition: Vec3;
  readonly rightElbowPosition: Vec3;
  readonly leftHandPosition: Vec3;
  readonly rightHandPosition: Vec3;
  readonly feasible: boolean;
}

export interface FabricParticle {
  position: Vec3;
  previousPosition: Vec3;
}

export interface FabricState {
  readonly particles: readonly FabricParticle[];
  readonly restEdgeLengthMeters: number;
  anchorReactions: Vec3[];
}

export type SimulationInputFrame = PerformerInput;

export interface RootDisplacementDiagnostic {
  readonly performerId: number;
  readonly horizontalMeters: number;
  readonly causedByWalking: boolean;
}

export interface SimulationDiagnostics {
  readonly tick: number;
  readonly droppedInputFrames: number;
  readonly rootDisplacements: readonly RootDisplacementDiagnostic[];
  readonly maxPoleLengthErrorMeters: number;
  readonly maxFabricEdgeErrorMeters: number;
  readonly maxFabricSpanErrorMeters: number;
  readonly fabricSelfCollisionContacts: number;
  readonly fabricSegmentSelfCollisionContacts: number;
  readonly maxFabricBendDeviationMeters: number;
  /** Largest accumulated anchor length-constraint correction in the latest tick, in meters. */
  readonly maxAnchorConstraintCorrectionMeters: number;
  readonly passivePoleResponseCount: number;
  readonly implementedMechanics: readonly string[];
}

export interface SimulationSnapshot {
  readonly config: DragonDanceConfig;
  readonly tick: number;
  readonly randomState: number;
  readonly droppedInputFrames: number;
  readonly performers: readonly PerformerState[];
  readonly fabric: FabricState;
}

export interface SimulationWorld {
  readonly config: DragonDanceConfig;
  tick: number;
  randomState: number;
  droppedInputFrames: number;
  performers: PerformerState[];
  rootDisplacements: RootDisplacementDiagnostic[];
  fabric: FabricState;
  activeStickPerformerIds: Set<number>;
  walkingPerformerIds: Set<number>;
}

