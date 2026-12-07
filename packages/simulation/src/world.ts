import { createConfig, type DragonDanceConfig } from '@dragon-dance/config';
import { analyticCollisionAdapter } from './collision.js';
import { resolveLeftStick, resolveRightStick } from './controls.js';
import { horizontalDistance, rotateLocalDirectionToWorld } from './math.js';
import { FIXED_TIME_STEP_SECONDS, PERFORMER_COUNT, type FabricParticle, type FabricState, type PerformerInput, type PerformerState, type SimulationDiagnostics, type SimulationInputFrame, type SimulationSnapshot, type SimulationWorld, type Vec3 } from './types.js';

const INITIAL_FACING_RADIANS = Math.PI;
const GRIP_HEIGHT_METERS = 1;
// V12 fixes the default 1.64 m pole at 1.32 m above / 0.32 m below the
// grip. Preserve that split as a ratio when a validated config changes only
// the total pole length.
const POLE_ABOVE_GRIP_RATIO = 1.32 / 1.64;
const POLE_BELOW_GRIP_RATIO = 0.32 / 1.64;
const FABRIC_PARTICLE_RADIUS_METERS = 0.04;
const POLE_COLLISION_RADIUS_METERS = 0.05;
const PASSIVE_BREAKAWAY_MULTIPLIER = 0.75;
const SEGMENT_EPSILON = 1e-9;
const SELF_COLLISION_CELL_SIZE_METERS = 0.25;
const ROOT_PULL_RESPONSE_PER_TICK_METERS = 0.012;
const SHOULDER_HEIGHT_METERS = 1.35;
const SHOULDER_HALF_WIDTH_METERS = 0.23;
const HAND_SEPARATION_METERS = 0.22;
const MAX_HAND_REACH_METERS = 0.5;
const UPPER_ARM_LENGTH_METERS = 0.3;
const FOREARM_LENGTH_METERS = 0.3;
// Capsule proxy geometry for V12-required performer clearance. These are
// deliberately simple, deterministic body volumes rather than a claim of
// calibrated character anatomy.
const TORSO_BOTTOM_HEIGHT_METERS = 0.12;
const TORSO_TOP_HEIGHT_METERS = 1.3;
const TORSO_COLLISION_RADIUS_METERS = 0.22;
const HEAD_BOTTOM_HEIGHT_METERS = 1.38;
const HEAD_TOP_HEIGHT_METERS = 1.62;
const HEAD_COLLISION_RADIUS_METERS = 0.16;
const ARM_COLLISION_RADIUS_METERS = 0.08;
const PERFORMER_ROOT_CLEARANCE_METERS = TORSO_COLLISION_RADIUS_METERS * 2;

interface CollisionCapsule {
  readonly start: Vec3;
  readonly end: Vec3;
  readonly radiusMeters: number;
}

function assertSeed(seed: number): void { if (!Number.isInteger(seed) || seed < 0 || seed > 0xffff_ffff) throw new Error('seed must be an unsigned 32-bit integer.'); }
function assertFinite(value: number, name: string): void { if (!Number.isFinite(value)) throw new Error(`${name} must be finite.`); }
function assertInputFrame(frame: PerformerInput): void {
  if (!Number.isInteger(frame.performerId) || frame.performerId < 1 || frame.performerId > PERFORMER_COUNT) throw new Error(`Input frame performerId must be an integer from 1 through ${PERFORMER_COUNT}.`);
  if (!Number.isInteger(frame.sequence) || frame.sequence < 0 || !Number.isInteger(frame.tick) || frame.tick < 0) throw new Error('Input frame sequence and tick must be non-negative integers.');
  if (frame.leftStick !== undefined) { assertFinite(frame.leftStick.x, 'leftStick.x'); assertFinite(frame.leftStick.y, 'leftStick.y'); }
  if (frame.rightStick !== undefined) { assertFinite(frame.rightStick.x, 'rightStick.x'); assertFinite(frame.rightStick.y, 'rightStick.y'); }
}

function poleFor(rootPosition: Vec3, facingRadians: number, stickDirectionLocal: Vec3, config: DragonDanceConfig) {
  const gripPosition = { x: rootPosition.x, y: rootPosition.y + GRIP_HEIGHT_METERS, z: rootPosition.z };
  const requestedDirection = rotateLocalDirectionToWorld(stickDirectionLocal, facingRadians);
  const aboveGripMeters = config.poleLengthMeters * POLE_ABOVE_GRIP_RATIO;
  const belowGripMeters = config.poleLengthMeters * POLE_BELOW_GRIP_RATIO;
  const minimumVerticalDirection = -gripPosition.y / aboveGripMeters;
  const limitedY = Math.max(requestedDirection.y, minimumVerticalDirection);
  const horizontalRequested = Math.hypot(requestedDirection.x, requestedDirection.z);
  const horizontalLimited = Math.sqrt(Math.max(0, 1 - limitedY * limitedY));
  const directionWorld = horizontalRequested === 0
    ? { x: 0, y: limitedY, z: horizontalLimited }
    : { x: requestedDirection.x / horizontalRequested * horizontalLimited, y: limitedY, z: requestedDirection.z / horizontalRequested * horizontalLimited };
  return {
    gripPosition,
    directionWorld,
    topPosition: { x: gripPosition.x + directionWorld.x * aboveGripMeters, y: gripPosition.y + directionWorld.y * aboveGripMeters, z: gripPosition.z + directionWorld.z * aboveGripMeters },
    bottomPosition: { x: gripPosition.x - directionWorld.x * belowGripMeters, y: gripPosition.y - directionWorld.y * belowGripMeters, z: gripPosition.z - directionWorld.z * belowGripMeters }
  };
}
function gripFor(rootPosition: Vec3, facingRadians: number, pole: ReturnType<typeof poleFor>) {
  const lateral = { x: Math.cos(facingRadians), z: -Math.sin(facingRadians) };
  const leftShoulderPosition = { x: rootPosition.x - lateral.x * SHOULDER_HALF_WIDTH_METERS, y: rootPosition.y + SHOULDER_HEIGHT_METERS, z: rootPosition.z - lateral.z * SHOULDER_HALF_WIDTH_METERS };
  const rightShoulderPosition = { x: rootPosition.x + lateral.x * SHOULDER_HALF_WIDTH_METERS, y: rootPosition.y + SHOULDER_HEIGHT_METERS, z: rootPosition.z + lateral.z * SHOULDER_HALF_WIDTH_METERS };
  const leftHandPosition = { x: pole.gripPosition.x - pole.directionWorld.x * HAND_SEPARATION_METERS / 2, y: pole.gripPosition.y - pole.directionWorld.y * HAND_SEPARATION_METERS / 2, z: pole.gripPosition.z - pole.directionWorld.z * HAND_SEPARATION_METERS / 2 };
  const rightHandPosition = { x: pole.gripPosition.x + pole.directionWorld.x * HAND_SEPARATION_METERS / 2, y: pole.gripPosition.y + pole.directionWorld.y * HAND_SEPARATION_METERS / 2, z: pole.gripPosition.z + pole.directionWorld.z * HAND_SEPARATION_METERS / 2 };
  const distance = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
  const elbowFor = (shoulder: Vec3, hand: Vec3, outwardSign: number): Vec3 => {
    const delta = { x: hand.x - shoulder.x, y: hand.y - shoulder.y, z: hand.z - shoulder.z };
    const reach = Math.hypot(delta.x, delta.y, delta.z);
    if (reach <= SEGMENT_EPSILON) return { x: shoulder.x + lateral.x * outwardSign * UPPER_ARM_LENGTH_METERS, y: shoulder.y, z: shoulder.z + lateral.z * outwardSign * UPPER_ARM_LENGTH_METERS };
    const unit = { x: delta.x / reach, y: delta.y / reach, z: delta.z / reach };
    const along = (UPPER_ARM_LENGTH_METERS ** 2 - FOREARM_LENGTH_METERS ** 2 + reach ** 2) / (2 * reach);
    const perpendicularLength = Math.sqrt(Math.max(0, UPPER_ARM_LENGTH_METERS ** 2 - along ** 2));
    const forward = { x: Math.sin(facingRadians), y: 0, z: Math.cos(facingRadians) };
    const projected = forward.x * unit.x + forward.y * unit.y + forward.z * unit.z;
    const perpendicularCandidate = { x: forward.x - unit.x * projected, y: forward.y - unit.y * projected, z: forward.z - unit.z * projected };
    // A forward-aligned reach has no preferred forward bend plane.  Pick the
    // performer lateral axis deterministically so that the two fixed-length
    // arm segments remain valid instead of collapsing onto the shoulder-hand
    // chord.
    const perpendicular = Math.hypot(perpendicularCandidate.x, perpendicularCandidate.y, perpendicularCandidate.z) <= SEGMENT_EPSILON
      ? { x: lateral.x, y: 0, z: lateral.z }
      : normalizedDirection(perpendicularCandidate);
    return { x: shoulder.x + unit.x * along + perpendicular.x * perpendicularLength * outwardSign, y: shoulder.y + unit.y * along + perpendicular.y * perpendicularLength * outwardSign, z: shoulder.z + unit.z * along + perpendicular.z * perpendicularLength * outwardSign };
  };
  return { leftShoulderPosition, rightShoulderPosition, leftElbowPosition: elbowFor(leftShoulderPosition, leftHandPosition, -1), rightElbowPosition: elbowFor(rightShoulderPosition, rightHandPosition, 1), leftHandPosition, rightHandPosition, feasible: distance(leftShoulderPosition, leftHandPosition) <= MAX_HAND_REACH_METERS && distance(rightShoulderPosition, rightHandPosition) <= MAX_HAND_REACH_METERS };
}
function gripAtReachLimit(grip: ReturnType<typeof gripFor>): boolean {
  const distance = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
  return distance(grip.leftShoulderPosition, grip.leftHandPosition) >= MAX_HAND_REACH_METERS - 1e-6 || distance(grip.rightShoulderPosition, grip.rightHandPosition) >= MAX_HAND_REACH_METERS - 1e-6;
}
function localDirectionForWorld(worldDirection: Vec3, yaw: number): Vec3 {
  const sine = Math.sin(yaw);
  const cosine = Math.cos(yaw);
  return { x: worldDirection.x * cosine - worldDirection.z * sine, y: worldDirection.y, z: worldDirection.x * sine + worldDirection.z * cosine };
}
function normalizedDirection(direction: Vec3): Vec3 {
  const length = Math.hypot(direction.x, direction.y, direction.z) || 1;
  return { x: direction.x / length, y: direction.y / length, z: direction.z / length };
}
function constrainPoleToGripReach(rootPosition: Vec3, facingRadians: number, candidate: ReturnType<typeof poleFor>, previous: PerformerState, config: DragonDanceConfig): { readonly pole: ReturnType<typeof poleFor>; readonly grip: ReturnType<typeof gripFor> } {
  const candidateGrip = gripFor(rootPosition, facingRadians, candidate);
  if (candidateGrip.feasible) return { pole: candidate, grip: candidateGrip };
  const priorDirection = previous.pole.directionWorld;
  let low = 0;
  let high = 1;
  let bestPole = poleFor(rootPosition, facingRadians, localDirectionForWorld(priorDirection, facingRadians), config);
  let bestGrip = gripFor(rootPosition, facingRadians, bestPole);
  for (let iteration = 0; iteration < 24; iteration += 1) {
    const factor = (low + high) / 2;
    const direction = normalizedDirection({ x: priorDirection.x + (candidate.directionWorld.x - priorDirection.x) * factor, y: priorDirection.y + (candidate.directionWorld.y - priorDirection.y) * factor, z: priorDirection.z + (candidate.directionWorld.z - priorDirection.z) * factor });
    const pole = poleFor(rootPosition, facingRadians, localDirectionForWorld(direction, facingRadians), config);
    const grip = gripFor(rootPosition, facingRadians, pole);
    if (grip.feasible) { low = factor; bestPole = pole; bestGrip = grip; } else high = factor;
  }
  return { pole: bestPole, grip: bestGrip };
}
function withConstrainedPole(performer: PerformerState, rootPosition: Vec3, facingRadians: number, requestedStickDirectionLocal: Vec3, config: DragonDanceConfig): Pick<PerformerState, 'pole' | 'grip' | 'stickDirectionLocal'> {
  const constrained = constrainPoleToGripReach(rootPosition, facingRadians, poleFor(rootPosition, facingRadians, requestedStickDirectionLocal, config), performer, config);
  return { pole: constrained.pole, grip: constrained.grip, stickDirectionLocal: localDirectionForWorld(constrained.pole.directionWorld, facingRadians) };
}

function initialPerformers(config: DragonDanceConfig): PerformerState[] {
  return Array.from({ length: PERFORMER_COUNT }, (_, index) => {
    const rootPosition = { x: 0, y: 0, z: index * config.spanLengthMeters };
    // V12 fixes reset facing, but not a reset pole angle. Start with a
    // lateral hold so the attachment path has a collision-safe route beside
    // the performer;
    // the right hybrid joystick can still select any permitted forward-
    // hemisphere pose immediately.
    const stickDirectionLocal = { x: 1, y: 0, z: 0 };
    const pole = poleFor(rootPosition, INITIAL_FACING_RADIANS, stickDirectionLocal, config);
    return { id: index + 1, rootPosition, facingRadians: INITIAL_FACING_RADIANS, stickDirectionLocal, pole, grip: gripFor(rootPosition, INITIAL_FACING_RADIANS, pole), movementMode: 'idle', actualSpeedMetersPerSecond: 0, verticalVelocityMetersPerSecond: 0 };
  });
}

function clonePerformer(performer: PerformerState): PerformerState {
  return { ...performer, rootPosition: { ...performer.rootPosition }, stickDirectionLocal: { ...performer.stickDirectionLocal }, grip: { ...performer.grip, leftShoulderPosition: { ...performer.grip.leftShoulderPosition }, rightShoulderPosition: { ...performer.grip.rightShoulderPosition }, leftElbowPosition: { ...performer.grip.leftElbowPosition }, rightElbowPosition: { ...performer.grip.rightElbowPosition }, leftHandPosition: { ...performer.grip.leftHandPosition }, rightHandPosition: { ...performer.grip.rightHandPosition } }, pole: { gripPosition: { ...performer.pole.gripPosition }, directionWorld: { ...performer.pole.directionWorld }, topPosition: { ...performer.pole.topPosition }, bottomPosition: { ...performer.pole.bottomPosition } } };
}

function cloneParticle(particle: FabricParticle): FabricParticle { return { position: { ...particle.position }, previousPosition: { ...particle.previousPosition } }; }
function segmentsMayContact(firstStart: Vec3, firstEnd: Vec3, secondStart: Vec3, secondEnd: Vec3, distanceMeters: number): boolean {
  return Math.max(firstStart.x, firstEnd.x) + distanceMeters >= Math.min(secondStart.x, secondEnd.x)
    && Math.max(secondStart.x, secondEnd.x) + distanceMeters >= Math.min(firstStart.x, firstEnd.x)
    && Math.max(firstStart.y, firstEnd.y) + distanceMeters >= Math.min(secondStart.y, secondEnd.y)
    && Math.max(secondStart.y, secondEnd.y) + distanceMeters >= Math.min(firstStart.y, firstEnd.y)
    && Math.max(firstStart.z, firstEnd.z) + distanceMeters >= Math.min(secondStart.z, secondEnd.z)
    && Math.max(secondStart.z, secondEnd.z) + distanceMeters >= Math.min(firstStart.z, firstEnd.z);
}
function isAnchorForPole(particleIndex: number, performerIndex: number): boolean { return particleIndex % 16 === 0 && particleIndex / 16 === performerIndex; }
function performerCollisionCapsules(performer: PerformerState): readonly CollisionCapsule[] {
  const torsoStart = { x: performer.rootPosition.x, y: performer.rootPosition.y + TORSO_BOTTOM_HEIGHT_METERS, z: performer.rootPosition.z };
  const torsoEnd = { x: performer.rootPosition.x, y: performer.rootPosition.y + TORSO_TOP_HEIGHT_METERS, z: performer.rootPosition.z };
  const headStart = { x: performer.rootPosition.x, y: performer.rootPosition.y + HEAD_BOTTOM_HEIGHT_METERS, z: performer.rootPosition.z };
  const headEnd = { x: performer.rootPosition.x, y: performer.rootPosition.y + HEAD_TOP_HEIGHT_METERS, z: performer.rootPosition.z };
  return [
    { start: torsoStart, end: torsoEnd, radiusMeters: TORSO_COLLISION_RADIUS_METERS },
    { start: headStart, end: headEnd, radiusMeters: HEAD_COLLISION_RADIUS_METERS },
    { start: performer.grip.leftShoulderPosition, end: performer.grip.leftElbowPosition, radiusMeters: ARM_COLLISION_RADIUS_METERS },
    { start: performer.grip.leftElbowPosition, end: performer.grip.leftHandPosition, radiusMeters: ARM_COLLISION_RADIUS_METERS },
    { start: performer.grip.rightShoulderPosition, end: performer.grip.rightElbowPosition, radiusMeters: ARM_COLLISION_RADIUS_METERS },
    { start: performer.grip.rightElbowPosition, end: performer.grip.rightHandPosition, radiusMeters: ARM_COLLISION_RADIUS_METERS }
  ];
}

function poleClearsOtherPerformerBodies(world: SimulationWorld, performerId: number, pole: PerformerState['pole']): boolean {
  return world.performers.every((other) => {
    if (other.id === performerId) return true;
    return performerCollisionCapsules(other).every((capsule) => {
      const closest = analyticCollisionAdapter.closestPointsOnSegments(pole.bottomPosition, pole.topPosition, capsule.start, capsule.end);
      return Math.hypot(closest.first.x - closest.second.x, closest.first.y - closest.second.y, closest.first.z - closest.second.z) >= POLE_COLLISION_RADIUS_METERS + capsule.radiusMeters - SEGMENT_EPSILON;
    });
  });
}

/**
 * Restricts a changed pole pose before fabric solving if its capsule would
 * tunnel through another performer. It interpolates from the prior feasible
 * orientation, so invalid stick input changes the actual pole pose rather
 * than relocating either performer's root.
 */
function constrainPolesToOtherPerformerBodies(world: SimulationWorld, previousPoles: readonly PerformerState['pole'][], candidatePerformerIds: ReadonlySet<number>): void {
  world.performers.forEach((performer, index) => {
    if (!candidatePerformerIds.has(performer.id)) return;
    const previous = previousPoles[index];
    if (previous === undefined) return;
    const topDelta = Math.hypot(
      performer.pole.topPosition.x - previous.topPosition.x,
      performer.pole.topPosition.y - previous.topPosition.y,
      performer.pole.topPosition.z - previous.topPosition.z
    );
    if (topDelta <= SEGMENT_EPSILON || poleClearsOtherPerformerBodies(world, performer.id, performer.pole)) return;

    const priorDirection = previous.directionWorld;
    const requestedDirection = performer.pole.directionWorld;
    const atFactor = (factor: number): PerformerState => {
      const direction = normalizedDirection({
        x: priorDirection.x + (requestedDirection.x - priorDirection.x) * factor,
        y: priorDirection.y + (requestedDirection.y - priorDirection.y) * factor,
        z: priorDirection.z + (requestedDirection.z - priorDirection.z) * factor
      });
      return {
        ...performer,
        ...withConstrainedPole(performer, performer.rootPosition, performer.facingRadians, localDirectionForWorld(direction, performer.facingRadians), world.config)
      };
    };
    let best = atFactor(0);
    if (!poleClearsOtherPerformerBodies(world, performer.id, best.pole)) return;
    let low = 0;
    let high = 1;
    for (let iteration = 0; iteration < 24; iteration += 1) {
      const candidate = atFactor((low + high) / 2);
      if (poleClearsOtherPerformerBodies(world, performer.id, candidate.pole)) {
        low = (low + high) / 2;
        best = candidate;
      } else high = (low + high) / 2;
    }
    world.performers[index] = best;
  });
}
function lowerLegCapsuleAt(rootPosition: Vec3): CollisionCapsule {
  return {
    start: { x: rootPosition.x, y: rootPosition.y + TORSO_BOTTOM_HEIGHT_METERS, z: rootPosition.z },
    end: { x: rootPosition.x, y: rootPosition.y + TORSO_TOP_HEIGHT_METERS, z: rootPosition.z },
    radiusMeters: TORSO_COLLISION_RADIUS_METERS
  };
}
function rootCanOccupyWithoutPerformerIntersection(world: SimulationWorld, performerId: number, rootPosition: Vec3): boolean {
  const candidateBottom = rootPosition.y + TORSO_BOTTOM_HEIGHT_METERS;
  const candidateTop = rootPosition.y + TORSO_TOP_HEIGHT_METERS;
  return world.performers.every((other) => {
    if (other.id === performerId) return true;
    const otherBottom = other.rootPosition.y + TORSO_BOTTOM_HEIGHT_METERS;
    const otherTop = other.rootPosition.y + TORSO_TOP_HEIGHT_METERS;
    if (candidateTop < otherBottom || otherTop < candidateBottom) return true;
    return Math.hypot(rootPosition.x - other.rootPosition.x, rootPosition.z - other.rootPosition.z) >= PERFORMER_ROOT_CLEARANCE_METERS - SEGMENT_EPSILON;
  });
}
function rootCanAdvanceThroughFabric(world: SimulationWorld, performerId: number, rootPosition: Vec3): boolean {
  const leg = lowerLegCapsuleAt(rootPosition);
  const minimum = leg.radiusMeters + FABRIC_PARTICLE_RADIUS_METERS;
  const attachmentIndex = (performerId - 1) * 16;
  for (let segmentIndex = 0; segmentIndex < world.fabric.particles.length - 1; segmentIndex += 1) {
    // The span on either side of this walker's own anchor is its supported
    // attachment fabric, not a crossing obstacle during ordinary tension
    // walking. Distant own sections and every other performer section remain
    // tested.  Each V12 span has sixteen fabric segments.
    if (segmentIndex >= attachmentIndex - 16 && segmentIndex < attachmentIndex + 16) continue;
    const first = world.fabric.particles[segmentIndex]; const second = world.fabric.particles[segmentIndex + 1];
    if (first === undefined || second === undefined) continue;
    const closest = analyticCollisionAdapter.closestPointsOnSegments(first.position, second.position, leg.start, leg.end);
    if (Math.hypot(closest.first.x - closest.second.x, closest.first.y - closest.second.y, closest.first.z - closest.second.z) < minimum - SEGMENT_EPSILON) return false;
  }
  return true;
}
function projectFabricSegmentsOutOfPerformerBodies(world: SimulationWorld, particles: FabricParticle[]): void {
  for (let segmentIndex = 0; segmentIndex < particles.length - 1; segmentIndex += 1) {
    const first = particles[segmentIndex]; const second = particles[segmentIndex + 1];
    if (first === undefined || second === undefined) continue;
    const firstDirection = { x: second.position.x - first.position.x, y: second.position.y - first.position.y, z: second.position.z - first.position.z };
    world.performers.forEach((performer, performerIndex) => performerCollisionCapsules(performer).forEach((capsule, capsuleIndex) => {
      // The two segments joined to an anchor must be allowed to leave that
      // performer's hand/pole assembly.  Without this local exclusion, the
      // attachment is interpreted as fabric tunnelling through its own arms
      // and generates artificial passive-grip tension.  Torso contacts and
      // every other performer/segment pairing remain collidable.
      if (capsuleIndex > 0 && (isAnchorForPole(segmentIndex, performerIndex) || isAnchorForPole(segmentIndex + 1, performerIndex))) return;
      const minimum = FABRIC_PARTICLE_RADIUS_METERS + capsule.radiusMeters;
      if (!segmentsMayContact(first.position, second.position, capsule.start, capsule.end, minimum)) return;
      const closest = analyticCollisionAdapter.closestPointsOnSegments(first.position, second.position, capsule.start, capsule.end);
      const offset = { x: closest.first.x - closest.second.x, y: closest.first.y - closest.second.y, z: closest.first.z - closest.second.z };
      const distance = Math.hypot(offset.x, offset.y, offset.z);
      if (distance >= minimum) return;
      const capsuleDirection = { x: capsule.end.x - capsule.start.x, y: capsule.end.y - capsule.start.y, z: capsule.end.z - capsule.start.z };
      const normal = analyticCollisionAdapter.separatingNormal(firstDirection, capsuleDirection, offset);
      const firstWeight = segmentIndex % 16 === 0 ? 0 : 1 - closest.firstT;
      const secondWeight = (segmentIndex + 1) % 16 === 0 ? 0 : closest.firstT;
      const totalWeight = firstWeight + secondWeight;
      if (totalWeight <= SEGMENT_EPSILON) return;
      const correction = minimum - distance;
      if (firstWeight > 0) first.position = { x: first.position.x + normal.x * correction * firstWeight / totalWeight, y: Math.max(0, first.position.y + normal.y * correction * firstWeight / totalWeight), z: first.position.z + normal.z * correction * firstWeight / totalWeight };
      if (secondWeight > 0) second.position = { x: second.position.x + normal.x * correction * secondWeight / totalWeight, y: Math.max(0, second.position.y + normal.y * correction * secondWeight / totalWeight), z: second.position.z + normal.z * correction * secondWeight / totalWeight };
    }));
  }
}
function projectFabricSegmentsOutOfPoles(world: SimulationWorld, particles: FabricParticle[]): void {
  const minimum = FABRIC_PARTICLE_RADIUS_METERS + POLE_COLLISION_RADIUS_METERS;
  for (let segmentIndex = 0; segmentIndex < particles.length - 1; segmentIndex += 1) {
    const first = particles[segmentIndex]; const second = particles[segmentIndex + 1];
    if (first === undefined || second === undefined) continue;
    world.performers.forEach((performer, performerIndex) => {
      if (isAnchorForPole(segmentIndex, performerIndex) || isAnchorForPole(segmentIndex + 1, performerIndex)) return;
      if (!segmentsMayContact(first.position, second.position, performer.pole.bottomPosition, performer.pole.topPosition, minimum)) return;
      const closest = analyticCollisionAdapter.closestPointsOnSegments(first.position, second.position, performer.pole.bottomPosition, performer.pole.topPosition);
      const offset = { x: closest.first.x - closest.second.x, y: closest.first.y - closest.second.y, z: closest.first.z - closest.second.z };
      const distance = Math.hypot(offset.x, offset.y, offset.z);
      if (distance >= minimum) return;
      const normal = distance <= SEGMENT_EPSILON ? { x: 1, y: 0, z: 0 } : { x: offset.x / distance, y: offset.y / distance, z: offset.z / distance };
      const firstWeight = segmentIndex % 16 === 0 ? 0 : 1 - closest.firstT;
      const secondWeight = (segmentIndex + 1) % 16 === 0 ? 0 : closest.firstT;
      const totalWeight = firstWeight + secondWeight;
      if (totalWeight <= SEGMENT_EPSILON) return;
      const correction = minimum - distance;
      if (firstWeight > 0) first.position = { x: first.position.x + normal.x * correction * firstWeight / totalWeight, y: Math.max(0, first.position.y + normal.y * correction * firstWeight / totalWeight), z: first.position.z + normal.z * correction * firstWeight / totalWeight };
      if (secondWeight > 0) second.position = { x: second.position.x + normal.x * correction * secondWeight / totalWeight, y: Math.max(0, second.position.y + normal.y * correction * secondWeight / totalWeight), z: second.position.z + normal.z * correction * secondWeight / totalWeight };
    });
  }
}
function fabricSegmentPairs(particles: readonly FabricParticle[]): ReadonlyArray<readonly [number, number]> {
  const buckets = new Map<string, number[]>();
  const pairKeys = new Set<string>();
  const minimum = FABRIC_PARTICLE_RADIUS_METERS * 2;
  for (let segment = 0; segment < particles.length - 1; segment += 1) {
    const start = particles[segment]; const end = particles[segment + 1];
    if (start === undefined || end === undefined) continue;
    const minimumX = Math.floor((Math.min(start.position.x, end.position.x) - minimum) / SELF_COLLISION_CELL_SIZE_METERS);
    const maximumX = Math.floor((Math.max(start.position.x, end.position.x) + minimum) / SELF_COLLISION_CELL_SIZE_METERS);
    const minimumY = Math.floor((Math.min(start.position.y, end.position.y) - minimum) / SELF_COLLISION_CELL_SIZE_METERS);
    const maximumY = Math.floor((Math.max(start.position.y, end.position.y) + minimum) / SELF_COLLISION_CELL_SIZE_METERS);
    const minimumZ = Math.floor((Math.min(start.position.z, end.position.z) - minimum) / SELF_COLLISION_CELL_SIZE_METERS);
    const maximumZ = Math.floor((Math.max(start.position.z, end.position.z) + minimum) / SELF_COLLISION_CELL_SIZE_METERS);
    for (let x = minimumX; x <= maximumX; x += 1) for (let y = minimumY; y <= maximumY; y += 1) for (let z = minimumZ; z <= maximumZ; z += 1) {
      const key = `${x}:${y}:${z}`;
      const bucket = buckets.get(key) ?? [];
      bucket.forEach((candidate) => {
        if (segment - candidate < 2) return;
        pairKeys.add(`${candidate}:${segment}`);
      });
      bucket.push(segment);
      buckets.set(key, bucket);
    }
  }
  return [...pairKeys]
    .map((key): [number, number] => {
      const separator = key.indexOf(':');
      return [Number(key.slice(0, separator)), Number(key.slice(separator + 1))];
    })
    .sort(([firstA, secondA], [firstB, secondB]) => firstA - firstB || secondA - secondB);
}
function fabricParticlePairs(particles: readonly FabricParticle[]): ReadonlyArray<readonly [number, number]> {
  const buckets = new Map<string, number[]>();
  const pairKeys = new Set<string>();
  const minimum = FABRIC_PARTICLE_RADIUS_METERS * 2;
  particles.forEach((particle, index) => {
    const minimumX = Math.floor((particle.position.x - minimum) / SELF_COLLISION_CELL_SIZE_METERS);
    const maximumX = Math.floor((particle.position.x + minimum) / SELF_COLLISION_CELL_SIZE_METERS);
    const minimumY = Math.floor((particle.position.y - minimum) / SELF_COLLISION_CELL_SIZE_METERS);
    const maximumY = Math.floor((particle.position.y + minimum) / SELF_COLLISION_CELL_SIZE_METERS);
    const minimumZ = Math.floor((particle.position.z - minimum) / SELF_COLLISION_CELL_SIZE_METERS);
    const maximumZ = Math.floor((particle.position.z + minimum) / SELF_COLLISION_CELL_SIZE_METERS);
    for (let x = minimumX; x <= maximumX; x += 1) for (let y = minimumY; y <= maximumY; y += 1) for (let z = minimumZ; z <= maximumZ; z += 1) {
      const key = `${x}:${y}:${z}`;
      const bucket = buckets.get(key) ?? [];
      bucket.forEach((candidate) => {
        if (index - candidate < 3) return;
        pairKeys.add(`${candidate}:${index}`);
      });
      bucket.push(index);
      buckets.set(key, bucket);
    }
  });
  return [...pairKeys]
    .map((key): [number, number] => {
      const separator = key.indexOf(':');
      return [Number(key.slice(0, separator)), Number(key.slice(separator + 1))];
    })
    .sort(([firstA, secondA], [firstB, secondB]) => firstA - firstB || secondA - secondB);
}
function projectFabricSegmentsApart(particles: FabricParticle[]): void {
  const minimum = FABRIC_PARTICLE_RADIUS_METERS * 2;
  fabricSegmentPairs(particles).forEach(([firstSegment, secondSegment]) => {
    const firstStart = particles[firstSegment]; const firstEnd = particles[firstSegment + 1];
    const secondStart = particles[secondSegment]; const secondEnd = particles[secondSegment + 1];
    if (firstStart === undefined || firstEnd === undefined || secondStart === undefined || secondEnd === undefined) return;
      const closest = analyticCollisionAdapter.closestPointsOnSegments(firstStart.position, firstEnd.position, secondStart.position, secondEnd.position);
      const offset = { x: closest.first.x - closest.second.x, y: closest.first.y - closest.second.y, z: closest.first.z - closest.second.z };
      const distance = Math.hypot(offset.x, offset.y, offset.z);
      if (distance >= minimum) return;
      const firstDirection = { x: firstEnd.position.x - firstStart.position.x, y: firstEnd.position.y - firstStart.position.y, z: firstEnd.position.z - firstStart.position.z };
      const secondDirection = { x: secondEnd.position.x - secondStart.position.x, y: secondEnd.position.y - secondStart.position.y, z: secondEnd.position.z - secondStart.position.z };
      const normal = analyticCollisionAdapter.separatingNormal(firstDirection, secondDirection, offset);
      const firstStartWeight = firstSegment % 16 === 0 ? 0 : 1 - closest.firstT;
      const firstEndWeight = (firstSegment + 1) % 16 === 0 ? 0 : closest.firstT;
      const secondStartWeight = secondSegment % 16 === 0 ? 0 : 1 - closest.secondT;
      const secondEndWeight = (secondSegment + 1) % 16 === 0 ? 0 : closest.secondT;
      const totalWeight = firstStartWeight + firstEndWeight + secondStartWeight + secondEndWeight;
      if (totalWeight <= SEGMENT_EPSILON) return;
      const correction = minimum - distance;
      if (firstStartWeight > 0) firstStart.position = { x: firstStart.position.x + normal.x * correction * firstStartWeight / totalWeight, y: Math.max(0, firstStart.position.y + normal.y * correction * firstStartWeight / totalWeight), z: firstStart.position.z + normal.z * correction * firstStartWeight / totalWeight };
      if (firstEndWeight > 0) firstEnd.position = { x: firstEnd.position.x + normal.x * correction * firstEndWeight / totalWeight, y: Math.max(0, firstEnd.position.y + normal.y * correction * firstEndWeight / totalWeight), z: firstEnd.position.z + normal.z * correction * firstEndWeight / totalWeight };
      if (secondStartWeight > 0) secondStart.position = { x: secondStart.position.x - normal.x * correction * secondStartWeight / totalWeight, y: Math.max(0, secondStart.position.y - normal.y * correction * secondStartWeight / totalWeight), z: secondStart.position.z - normal.z * correction * secondStartWeight / totalWeight };
      if (secondEndWeight > 0) secondEnd.position = { x: secondEnd.position.x - normal.x * correction * secondEndWeight / totalWeight, y: Math.max(0, secondEnd.position.y - normal.y * correction * secondEndWeight / totalWeight), z: secondEnd.position.z - normal.z * correction * secondEndWeight / totalWeight };
  });
}
function anchorPosition(world: SimulationWorld, index: number): Vec3 { return world.performers[index / 16]?.pole.topPosition ?? { x: 0, y: 0, z: 0 }; }
function createFabric(performers: readonly PerformerState[], config: DragonDanceConfig): FabricState {
  const particles = Array.from({ length: config.fabricParticles }, (_, index) => {
    const span = Math.min(7, Math.floor(index / 16)); const local = index === config.fabricParticles - 1 ? 1 : (index % 16) / 16;
    const a = performers[span]?.pole.topPosition ?? { x: 0, y: 0, z: 0 }; const b = performers[Math.min(8, span + 1)]?.pole.topPosition ?? a;
    const position = { x: a.x + (b.x - a.x) * local, y: a.y + (b.y - a.y) * local, z: a.z + (b.z - a.z) * local };
    return { position, previousPosition: { ...position } };
  });
  return { particles, restEdgeLengthMeters: config.dragonBodyLengthMeters / (config.fabricParticles - 1), anchorReactions: Array.from({ length: PERFORMER_COUNT }, () => ({ x: 0, y: 0, z: 0 })) };
}
function solveFabric(world: SimulationWorld, dt: number): void {
  const particles = world.fabric.particles as FabricParticle[]; const damping = 1 - world.config.fabricDamping * dt;
  world.fabric.anchorReactions = world.fabric.anchorReactions.map(() => ({ x: 0, y: 0, z: 0 }));
  particles.forEach((particle, index) => {
    if (index % 16 === 0) { const anchor = anchorPosition(world, index); particle.position = { ...anchor }; particle.previousPosition = { ...anchor }; return; }
    const velocity = { x: (particle.position.x - particle.previousPosition.x) * damping, y: (particle.position.y - particle.previousPosition.y) * damping, z: (particle.position.z - particle.previousPosition.z) * damping };
    particle.previousPosition = { ...particle.position }; particle.position = { x: particle.position.x + velocity.x, y: Math.max(0, particle.position.y + velocity.y - world.config.gravityMetersPerSecondSquared * dt * dt), z: particle.position.z + velocity.z };
  });
  for (let iteration = 0; iteration < world.config.solverIterations; iteration += 1) {
    particles.forEach((particle, index) => { if (index % 16 === 0) { const anchor = anchorPosition(world, index); particle.position = { ...anchor }; } });
    for (let edge = 0; edge < particles.length - 1; edge += 1) {
      const a = particles[edge]; const b = particles[edge + 1]; if (a === undefined || b === undefined) continue;
      const dx = b.position.x - a.position.x; const dy = b.position.y - a.position.y; const dz = b.position.z - a.position.z; const length = Math.hypot(dx, dy, dz) || 1; const correction = (length - world.fabric.restEdgeLengthMeters) / length;
      const aPinned = edge % 16 === 0; const bPinned = (edge + 1) % 16 === 0; const factorA = aPinned ? 0 : bPinned ? 1 : 0.5; const factorB = bPinned ? 0 : aPinned ? 1 : 0.5;
      if (aPinned) { const reaction = world.fabric.anchorReactions[edge / 16]; if (reaction !== undefined) world.fabric.anchorReactions[edge / 16] = { x: reaction.x + dx * correction, y: reaction.y + dy * correction, z: reaction.z + dz * correction }; }
      if (bPinned) { const anchorIndex = (edge + 1) / 16; const reaction = world.fabric.anchorReactions[anchorIndex]; if (reaction !== undefined) world.fabric.anchorReactions[anchorIndex] = { x: reaction.x - dx * correction, y: reaction.y - dy * correction, z: reaction.z - dz * correction }; }
      a.position = { x: a.position.x + dx * correction * factorA, y: Math.max(0, a.position.y + dy * correction * factorA), z: a.position.z + dz * correction * factorA };
      b.position = { x: b.position.x - dx * correction * factorB, y: Math.max(0, b.position.y - dy * correction * factorB), z: b.position.z - dz * correction * factorB };
    }
    for (let middle = 1; middle < particles.length - 1; middle += 1) {
      if (middle % 16 === 0) continue;
      const previous = particles[middle - 1]; const current = particles[middle]; const next = particles[middle + 1];
      if (previous === undefined || current === undefined || next === undefined) continue;
      const correction = world.config.bendingResistance * 0.05;
      current.position = {
        x: current.position.x + ((previous.position.x + next.position.x) / 2 - current.position.x) * correction,
        y: Math.max(0, current.position.y + ((previous.position.y + next.position.y) / 2 - current.position.y) * correction),
        z: current.position.z + ((previous.position.z + next.position.z) / 2 - current.position.z) * correction
      };
    }
    // Pole contacts are needed at a higher cadence for passive chain response
    // and crossing clearance. Secondary body/self-separation is sampled every
    // fourth iteration; both sets always run in the final clearance pass.
    const solvePoleCollisions = iteration % 2 === 1 || iteration === world.config.solverIterations - 1;
    const solveSecondaryCollisions = iteration % 4 === 3 || iteration === world.config.solverIterations - 1;
    if (solvePoleCollisions) {
      if (solveSecondaryCollisions) projectFabricSegmentsOutOfPerformerBodies(world, particles);
      projectFabricSegmentsOutOfPoles(world, particles);
      if (solveSecondaryCollisions) projectFabricSegmentsApart(particles);
      particles.forEach((particle, particleIndex) => {
        if (particleIndex % 16 === 0) return;
        world.performers.forEach((performer) => {
          const start = performer.pole.bottomPosition; const end = performer.pole.topPosition;
          const minimum = FABRIC_PARTICLE_RADIUS_METERS + POLE_COLLISION_RADIUS_METERS;
          if (!segmentsMayContact(particle.position, particle.position, start, end, minimum)) return;
          const dx = end.x - start.x; const dy = end.y - start.y; const dz = end.z - start.z;
          const lengthSquared = dx * dx + dy * dy + dz * dz;
          const factor = Math.max(0, Math.min(1, ((particle.position.x - start.x) * dx + (particle.position.y - start.y) * dy + (particle.position.z - start.z) * dz) / lengthSquared));
          const closest = { x: start.x + dx * factor, y: start.y + dy * factor, z: start.z + dz * factor };
          const offset = { x: particle.position.x - closest.x, y: particle.position.y - closest.y, z: particle.position.z - closest.z };
          const distance = Math.hypot(offset.x, offset.y, offset.z);
          if (distance >= minimum) return;
          const normal = distance === 0 ? { x: 1, y: 0, z: 0 } : { x: offset.x / distance, y: offset.y / distance, z: offset.z / distance };
          particle.position = { x: closest.x + normal.x * minimum, y: Math.max(0, closest.y + normal.y * minimum), z: closest.z + normal.z * minimum };
        });
      });
      if (solveSecondaryCollisions) fabricParticlePairs(particles).forEach(([first, second]) => {
        const a = particles[first]; const b = particles[second]; if (a === undefined || b === undefined) return;
        const dx = b.position.x - a.position.x; const dy = b.position.y - a.position.y; const dz = b.position.z - a.position.z;
        const distance = Math.hypot(dx, dy, dz); const minimum = FABRIC_PARTICLE_RADIUS_METERS * 2;
        if (distance >= minimum || distance === 0) return;
        const correction = (minimum - distance) / distance / 2;
        const firstPinned = first % 16 === 0; const secondPinned = second % 16 === 0;
        if (!firstPinned) a.position = { x: a.position.x - dx * correction, y: Math.max(0, a.position.y - dy * correction), z: a.position.z - dz * correction };
        if (!secondPinned) b.position = { x: b.position.x + dx * correction, y: Math.max(0, b.position.y + dy * correction), z: b.position.z + dz * correction };
      });
    }
  }
  world.performers = world.performers.map((performer, index) => {
    if (!world.config.reactiveSticks) return performer;
    if (world.activeStickPerformerIds.has(performer.id)) return performer;
    if (gripAtReachLimit(performer.grip)) return performer;
    const reaction = world.fabric.anchorReactions[index] ?? { x: 0, y: 0, z: 0 };
    const magnitude = Math.hypot(reaction.x, reaction.y, reaction.z);
    if (magnitude <= world.config.passiveGripResistance * PASSIVE_BREAKAWAY_MULTIPLIER) return performer;
    const direction = performer.pole.directionWorld;
    const projected = reaction.x * direction.x + reaction.y * direction.y + reaction.z * direction.z;
    const next = { x: direction.x + (reaction.x - direction.x * projected) * 0.02, y: direction.y + (reaction.y - direction.y * projected) * 0.02, z: direction.z + (reaction.z - direction.z * projected) * 0.02 };
    const length = Math.hypot(next.x, next.y, next.z) || 1;
    const directionWorld = { x: next.x / length, y: next.y / length, z: next.z / length };
    return { ...performer, ...withConstrainedPole(performer, performer.rootPosition, performer.facingRadians, localDirectionForWorld(directionWorld, performer.facingRadians), world.config) };
  });
  if (world.walkingPerformerIds.size === 0) return;
  world.performers = world.performers.map((performer, index) => {
    if (world.walkingPerformerIds.has(performer.id)) return performer;
    const reaction = world.fabric.anchorReactions[index] ?? { x: 0, y: 0, z: 0 };
    const horizontalMagnitude = Math.hypot(reaction.x, reaction.z);
    // Foot resistance raises the tension needed to displace an otherwise
    // passive root as well as reducing the bounded displacement.  Applying
    // only a smaller correction allowed the deferred tension to accumulate
    // and could produce a larger eventual pull than the unrestricted case.
    const resistance = world.config.footResistance ? 0.35 : 1;
    const breakaway = world.config.passiveGripResistance * PASSIVE_BREAKAWAY_MULTIPLIER / resistance;
    if (horizontalMagnitude <= breakaway) return performer;
    const displacement = Math.min(ROOT_PULL_RESPONSE_PER_TICK_METERS * resistance, (horizontalMagnitude - breakaway) * resistance);
    const rootPosition = {
      x: performer.rootPosition.x + reaction.x / horizontalMagnitude * displacement,
      y: performer.rootPosition.y,
      z: performer.rootPosition.z + reaction.z / horizontalMagnitude * displacement
    };
    if (!rootCanOccupyWithoutPerformerIntersection(world, performer.id, rootPosition)) return performer;
    world.rootDisplacements.push({ performerId: performer.id, horizontalMeters: displacement, causedByWalking: true });
    return { ...performer, rootPosition, ...withConstrainedPole(performer, rootPosition, performer.facingRadians, performer.stickDirectionLocal, world.config) };
  });
}
function constrainFabricAnchorSpans(world: SimulationWorld): void {
  // A fabric span cannot be shorter than the straight-line separation of its
  // two pole tips. Project impossible anchor separations before the fabric
  // solve, yielding passive poles before active targets and never moving a
  // root from stick-only input.
  if (world.activeStickPerformerIds.size === 0) return;
  for (let pass = 0; pass < 64; pass += 1) {
    for (let index = 0; index < world.performers.length - 1; index += 1) {
      const first = world.performers[index];
      const second = world.performers[index + 1];
      if (first === undefined || second === undefined) continue;
      const delta = {
        x: second.pole.topPosition.x - first.pole.topPosition.x,
        y: second.pole.topPosition.y - first.pole.topPosition.y,
        z: second.pole.topPosition.z - first.pole.topPosition.z
      };
      const distance = Math.hypot(delta.x, delta.y, delta.z);
      if (distance <= world.config.spanLengthMeters + SEGMENT_EPSILON) continue;
      const normal = { x: delta.x / distance, y: delta.y / distance, z: delta.z / distance };
      const excess = distance - world.config.spanLengthMeters;
      const firstActive = world.activeStickPerformerIds.has(first.id);
      const secondActive = world.activeStickPerformerIds.has(second.id);
      const firstShare = firstActive && !secondActive ? 0 : !firstActive && secondActive ? 1 : 0.5;
      const secondShare = 1 - firstShare;
      const adjust = (performer: PerformerState, sign: number, share: number): PerformerState => {
        if (share <= 0) return performer;
        const targetTop = {
          x: performer.pole.topPosition.x + normal.x * excess * sign * share,
          y: performer.pole.topPosition.y + normal.y * excess * sign * share,
          z: performer.pole.topPosition.z + normal.z * excess * sign * share
        };
        const direction = normalizedDirection({
          x: targetTop.x - performer.pole.gripPosition.x,
          y: targetTop.y - performer.pole.gripPosition.y,
          z: targetTop.z - performer.pole.gripPosition.z
        });
        return { ...performer, ...withConstrainedPole(performer, performer.rootPosition, performer.facingRadians, localDirectionForWorld(direction, performer.facingRadians), world.config) };
      };
      world.performers[index] = adjust(first, 1, firstShare);
      world.performers[index + 1] = adjust(second, -1, secondShare);
    }
  }
}
function distributeActiveWalkingSpanCorrection(world: SimulationWorld): void {
  // When both neighbours are genuinely walking, share only the horizontal
  // excess needed to keep their attached span feasible. This is the explicit
  // active-walker authority rule; stick-only and turn-only frames never enter
  // this solver.
  for (let pass = 0; pass < 20; pass += 1) {
    for (let index = 0; index < world.performers.length - 1; index += 1) {
      const first = world.performers[index];
      const second = world.performers[index + 1];
      if (first === undefined || second === undefined || !world.walkingPerformerIds.has(first.id) || !world.walkingPerformerIds.has(second.id)) continue;
      const dx = second.pole.topPosition.x - first.pole.topPosition.x;
      const dy = second.pole.topPosition.y - first.pole.topPosition.y;
      const dz = second.pole.topPosition.z - first.pole.topPosition.z;
      const distance = Math.hypot(dx, dy, dz);
      const horizontalDistance = Math.hypot(dx, dz);
      if (distance <= world.config.spanLengthMeters + SEGMENT_EPSILON || horizontalDistance <= SEGMENT_EPSILON) continue;
      const correction = Math.min((distance - world.config.spanLengthMeters) / 2, horizontalDistance / 2);
      const offset = { x: dx / horizontalDistance * correction, z: dz / horizontalDistance * correction };
      const firstRoot = { x: first.rootPosition.x + offset.x, y: first.rootPosition.y, z: first.rootPosition.z + offset.z };
      const secondRoot = { x: second.rootPosition.x - offset.x, y: second.rootPosition.y, z: second.rootPosition.z - offset.z };
      world.performers[index] = { ...first, rootPosition: firstRoot, ...withConstrainedPole(first, firstRoot, first.facingRadians, first.stickDirectionLocal, world.config) };
      world.performers[index + 1] = { ...second, rootPosition: secondRoot, ...withConstrainedPole(second, secondRoot, second.facingRadians, second.stickDirectionLocal, world.config) };
    }
  }
}

export function createWorld(config: DragonDanceConfig = createConfig(), seed = 1): SimulationWorld {
  assertSeed(seed);
  if (config.attachmentPoints !== PERFORMER_COUNT) throw new Error(`Phase 3 requires exactly ${PERFORMER_COUNT} attachment points/performers.`);
  const performers = initialPerformers(config);
  return { config, tick: 0, randomState: seed, droppedInputFrames: 0, performers, rootDisplacements: [], fabric: createFabric(performers, config), activeStickPerformerIds: new Set(), walkingPerformerIds: new Set() };
}

function applyInput(world: SimulationWorld, frame: SimulationInputFrame, dt: number): void {
  const index = frame.performerId - 1;
  const performer = world.performers[index];
  if (performer === undefined) throw new Error(`Missing performer ${frame.performerId}.`);
  const before = performer.rootPosition;
  const left = resolveLeftStick(frame.leftStick, world.config, frame.run, frame.crouch);
  const facingRadians = left.facingRadians ?? performer.facingRadians;
  const requestedStickDirectionLocal = frame.rightStick === undefined ? performer.stickDirectionLocal : resolveRightStick(frame.rightStick);
  const requestedRootPosition = left.movementMode === 'walking' ? { x: before.x + Math.sin(facingRadians) * left.speedMetersPerSecond * dt, y: before.y, z: before.z + Math.cos(facingRadians) * left.speedMetersPerSecond * dt } : before;
  const isAirborneJump = frame.jump === true || performer.verticalVelocityMetersPerSecond > 0 || before.y > 0;
  // Jump assistance permits player-directed movement only once the ordinary
  // body/fabric geometry is actually clear. It must not make a jump command
  // an immediate collision bypass.
  const canWalk = (!isAirborneJump || world.config.jumpAssistance)
    && rootCanAdvanceThroughFabric(world, performer.id, requestedRootPosition)
    && rootCanOccupyWithoutPerformerIntersection(world, performer.id, requestedRootPosition);
  const rootPosition = left.movementMode === 'walking' && !canWalk ? before : requestedRootPosition;
  const verticalVelocityMetersPerSecond = frame.jump === true && rootPosition.y <= 0 && performer.verticalVelocityMetersPerSecond <= 0
    ? Math.sqrt(2 * world.config.gravityMetersPerSecondSquared * world.config.jumpHeightMeters)
    : performer.verticalVelocityMetersPerSecond;
  const poseChanged = frame.rightStick !== undefined || facingRadians !== performer.facingRadians || rootPosition !== performer.rootPosition;
  const poleState = poseChanged ? withConstrainedPole(performer, rootPosition, facingRadians, requestedStickDirectionLocal, world.config) : { pole: performer.pole, grip: performer.grip, stickDirectionLocal: performer.stickDirectionLocal };
  world.performers[index] = { ...performer, rootPosition, facingRadians, ...poleState, movementMode: left.movementMode, actualSpeedMetersPerSecond: left.speedMetersPerSecond, verticalVelocityMetersPerSecond };
  world.rootDisplacements.push({ performerId: performer.id, horizontalMeters: horizontalDistance(before, rootPosition), causedByWalking: left.movementMode === 'walking' });
}

export function step(world: SimulationWorld, inputs: readonly SimulationInputFrame[], dt = FIXED_TIME_STEP_SECONDS): void {
  if (dt !== FIXED_TIME_STEP_SECONDS) throw new Error(`Simulation dt must be ${FIXED_TIME_STEP_SECONDS} seconds.`);
  inputs.forEach(assertInputFrame);
  world.activeStickPerformerIds = new Set(inputs.filter((input) => input.rightStick !== undefined).map((input) => input.performerId));
  world.walkingPerformerIds = new Set(inputs.filter((input) => resolveLeftStick(input.leftStick, world.config, input.run, input.crouch).movementMode === 'walking').map((input) => input.performerId));
  const poleBodyCandidateIds = new Set<number>();
  inputs.forEach((input) => {
    if (input.rightStick !== undefined || resolveLeftStick(input.leftStick, world.config, input.run, input.crouch).movementMode !== 'idle') {
      poleBodyCandidateIds.add(input.performerId);
    }
  });
  // Anchor-span feasibility may rotate a direct active input's immediate
  // neighbours. They need the same body-clearance restriction, while passive
  // poles that did not receive a new kinematic target remain in the fabric
  // response path and do not pay per-tick broadphase cost.
  world.activeStickPerformerIds.forEach((performerId) => {
    if (performerId > 1) poleBodyCandidateIds.add(performerId - 1);
    if (performerId < PERFORMER_COUNT) poleBodyCandidateIds.add(performerId + 1);
  });
  world.rootDisplacements = [];
  const previousPoles = world.performers.map((performer) => performer.pole);
  world.performers = world.performers.map((performer) => ({ ...performer, movementMode: 'idle', actualSpeedMetersPerSecond: 0 }));
  inputs.forEach((input) => applyInput(world, input, dt));
  world.performers = world.performers.map((performer) => {
    if (performer.rootPosition.y <= 0 && performer.verticalVelocityMetersPerSecond <= 0) return performer;
    const verticalVelocityMetersPerSecond = performer.verticalVelocityMetersPerSecond - world.config.gravityMetersPerSecondSquared * dt;
    const y = performer.rootPosition.y + verticalVelocityMetersPerSecond * dt;
    const rootPosition = y <= 0 ? { ...performer.rootPosition, y: 0 } : { ...performer.rootPosition, y };
    const settledVelocity = y <= 0 ? 0 : verticalVelocityMetersPerSecond;
    return { ...performer, rootPosition, verticalVelocityMetersPerSecond: settledVelocity, ...withConstrainedPole(performer, rootPosition, performer.facingRadians, performer.stickDirectionLocal, world.config) };
  });
  distributeActiveWalkingSpanCorrection(world);
  constrainFabricAnchorSpans(world);
  if (poleBodyCandidateIds.size > 0) constrainPolesToOtherPerformerBodies(world, previousPoles, poleBodyCandidateIds);
  solveFabric(world, dt);
  world.tick += 1;
}

export function snapshot(world: SimulationWorld): SimulationSnapshot { return { config: world.config, tick: world.tick, randomState: world.randomState, droppedInputFrames: world.droppedInputFrames, performers: world.performers.map(clonePerformer), fabric: { restEdgeLengthMeters: world.fabric.restEdgeLengthMeters, particles: world.fabric.particles.map(cloneParticle), anchorReactions: world.fabric.anchorReactions.map((reaction) => ({ ...reaction })) } }; }
export function restore(snapshotToRestore: SimulationSnapshot): SimulationWorld {
  const world = createWorld(snapshotToRestore.config, snapshotToRestore.randomState);
  if (snapshotToRestore.performers.length !== PERFORMER_COUNT) throw new Error(`Snapshot must contain exactly ${PERFORMER_COUNT} performers.`);
  world.tick = snapshotToRestore.tick; world.droppedInputFrames = snapshotToRestore.droppedInputFrames; world.performers = snapshotToRestore.performers.map(clonePerformer); world.fabric = { restEdgeLengthMeters: snapshotToRestore.fabric.restEdgeLengthMeters, particles: snapshotToRestore.fabric.particles.map(cloneParticle), anchorReactions: snapshotToRestore.fabric.anchorReactions.map((reaction) => ({ ...reaction })) }; return world;
}
export function diagnostics(world: SimulationWorld): SimulationDiagnostics {
  const maxPoleLengthErrorMeters = world.performers.reduce((maximum, performer) => Math.max(maximum, Math.abs(Math.hypot(performer.pole.topPosition.x - performer.pole.bottomPosition.x, performer.pole.topPosition.y - performer.pole.bottomPosition.y, performer.pole.topPosition.z - performer.pole.bottomPosition.z) - world.config.poleLengthMeters)), 0);
  const maxFabricEdgeErrorMeters = world.fabric.particles.reduce((maximum, particle, index, all) => index === 0 ? maximum : Math.max(maximum, Math.abs(Math.hypot(particle.position.x - (all[index - 1]?.position.x ?? 0), particle.position.y - (all[index - 1]?.position.y ?? 0), particle.position.z - (all[index - 1]?.position.z ?? 0)) - world.fabric.restEdgeLengthMeters)), 0);
  const maxFabricSpanErrorMeters = Array.from({ length: PERFORMER_COUNT - 1 }, (_, span) => {
    let measuredLengthMeters = 0;
    const firstEdge = span * 16;
    for (let edge = firstEdge; edge < firstEdge + 16; edge += 1) {
      const first = world.fabric.particles[edge]; const second = world.fabric.particles[edge + 1];
      if (first !== undefined && second !== undefined) measuredLengthMeters += Math.hypot(second.position.x - first.position.x, second.position.y - first.position.y, second.position.z - first.position.z);
    }
    return Math.abs(measuredLengthMeters - world.config.spanLengthMeters);
  }).reduce((maximum, errorMeters) => Math.max(maximum, errorMeters), 0);
  let fabricSelfCollisionContacts = 0;
  fabricParticlePairs(world.fabric.particles).forEach(([first, second]) => {
    const a = world.fabric.particles[first]; const b = world.fabric.particles[second];
    if (a !== undefined && b !== undefined && Math.hypot(a.position.x - b.position.x, a.position.y - b.position.y, a.position.z - b.position.z) < FABRIC_PARTICLE_RADIUS_METERS * 2 - 1e-6) fabricSelfCollisionContacts += 1;
  });
  let fabricSegmentSelfCollisionContacts = 0;
  fabricSegmentPairs(world.fabric.particles).forEach(([firstSegment, secondSegment]) => {
    const firstStart = world.fabric.particles[firstSegment]; const firstEnd = world.fabric.particles[firstSegment + 1];
    const secondStart = world.fabric.particles[secondSegment]; const secondEnd = world.fabric.particles[secondSegment + 1];
    if (firstStart === undefined || firstEnd === undefined || secondStart === undefined || secondEnd === undefined) return;
    const closest = analyticCollisionAdapter.closestPointsOnSegments(firstStart.position, firstEnd.position, secondStart.position, secondEnd.position);
    if (Math.hypot(closest.first.x - closest.second.x, closest.first.y - closest.second.y, closest.first.z - closest.second.z) < FABRIC_PARTICLE_RADIUS_METERS * 2 - 1e-6) fabricSegmentSelfCollisionContacts += 1;
  });
  const maxFabricBendDeviationMeters = world.fabric.particles.reduce((maximum, particle, index, all) => {
    if (index === 0 || index === all.length - 1) return maximum;
    const previous = all[index - 1]; const next = all[index + 1];
    return previous === undefined || next === undefined ? maximum : Math.max(maximum, Math.hypot(particle.position.x - (previous.position.x + next.position.x) / 2, particle.position.y - (previous.position.y + next.position.y) / 2, particle.position.z - (previous.position.z + next.position.z) / 2));
  }, 0);
  const passivePoleResponseCount = world.config.reactiveSticks
    ? world.fabric.anchorReactions.filter((reaction, index) => !world.activeStickPerformerIds.has(index + 1) && Math.hypot(reaction.x, reaction.y, reaction.z) > world.config.passiveGripResistance * PASSIVE_BREAKAWAY_MULTIPLIER).length
    : 0;
  const maxAnchorConstraintCorrectionMeters = world.fabric.anchorReactions.reduce((maximum, reaction) => Math.max(maximum, Math.hypot(reaction.x, reaction.y, reaction.z)), 0);
  return { tick: world.tick, droppedInputFrames: world.droppedInputFrames, rootDisplacements: world.rootDisplacements, maxPoleLengthErrorMeters, maxFabricEdgeErrorMeters, maxFabricSpanErrorMeters, fabricSelfCollisionContacts, fabricSegmentSelfCollisionContacts, maxFabricBendDeviationMeters, maxAnchorConstraintCorrectionMeters, passivePoleResponseCount, implementedMechanics: ['independent-root-movement', 'left-hybrid-joystick', 'right-hemisphere-target', 'fixed-pole-and-grip', 'xpbd-style-fabric', 'bending-constraint', 'particle-self-separation', 'segment-self-separation', 'passive-pole-reaction'] };
}
