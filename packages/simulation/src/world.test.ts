import { describe, expect, it } from 'vitest';
import { createConfig } from '@dragon-dance/config';
import {
  createWorld,
  diagnostics,
  FIXED_TIME_STEP_SECONDS,
  PERFORMER_COUNT,
  restore,
  snapshot,
  step,
  type PerformerInput
} from './index.js';

function input(performerId: number, sequence: number, options: Omit<PerformerInput, 'performerId' | 'sequence' | 'tick'>): PerformerInput {
  return { performerId, sequence, tick: 0, ...options };
}

describe('Phase 2 independent movement', () => {
  it('resets nine performers with player 1 leading and players 2–9 facing the head', () => {
    const performers = snapshot(createWorld()).performers;
    expect(performers).toHaveLength(PERFORMER_COUNT);
    expect(performers[0]?.rootPosition.z).toBe(0);
    expect(performers[1]?.rootPosition.z).toBe(1.95);
    expect(performers.every((performer) => performer.facingRadians === Math.PI)).toBe(true);
  });

  it('replays a fixed input trace deterministically', () => {
    const first = createWorld(undefined, 1234);
    const second = createWorld(undefined, 1234);
    const trace = [
      input(1, 1, { leftStick: { x: 0, y: 1 } }),
      input(9, 1, { rightStick: { x: 1, y: 0 } })
    ];
    trace.forEach((frame) => {
      step(first, [frame]);
      step(second, [frame]);
    });
    expect(snapshot(first)).toEqual(snapshot(second));
  });

  it('supports serializable snapshot round trips', () => {
    const world = createWorld(undefined, 99);
    step(world, [input(1, 1, { leftStick: { x: 0, y: 1 } })], FIXED_TIME_STEP_SECONDS);
    const serialized = JSON.parse(JSON.stringify(snapshot(world)));
    expect(snapshot(restore(serialized))).toEqual(serialized);
  });

  it('turns in place without horizontal root displacement for every performer', () => {
    const world = createWorld();
    const turnInputs = Array.from({ length: PERFORMER_COUNT }, (_, index) => input(index + 1, 1, { leftStick: { x: 0.2, y: 0 } }));
    step(world, turnInputs);
    expect(diagnostics(world).rootDisplacements.every((entry) => entry.horizontalMeters <= 1e-6 && !entry.causedByWalking)).toBe(true);
    expect(snapshot(world).performers.every((performer) => performer.movementMode === 'turning')).toBe(true);
  });

  it('moves proportionally only in the outer left-stick zone', () => {
    const world = createWorld();
    const before = snapshot(world).performers[0]?.rootPosition;
    step(world, [input(1, 1, { leftStick: { x: 0, y: 0.7 } })]);
    const after = snapshot(world).performers[0]?.rootPosition;
    expect(after?.z).toBeLessThan((before?.z ?? 0));
    expect(snapshot(world).performers[0]?.actualSpeedMetersPerSecond).toBeCloseTo(1.35);
  });

  it('allows an actual walking input to transmit fabric tension and pull a connected passive root', () => {
    const world = createWorld();
    const passiveBefore = { ...world.performers[1]!.rootPosition };
    let observedWalkingPull = false;
    for (let sequence = 1; sequence <= 80; sequence += 1) {
      step(world, [input(1, sequence, { leftStick: { x: 0, y: 1 } })]);
      observedWalkingPull ||= diagnostics(world).rootDisplacements.some((entry) => entry.performerId === 2 && entry.causedByWalking && entry.horizontalMeters > 0);
    }
    const passiveAfter = world.performers[1]!.rootPosition;
    expect(passiveAfter.z).toBeLessThan(passiveBefore.z);
    expect(observedWalkingPull).toBe(true);
  });

  it('reduces walking-transmitted pull when optional foot resistance is enabled', () => {
    const unrestricted = createWorld();
    const resistant = createWorld(createConfig({ footResistance: true }));
    for (let sequence = 1; sequence <= 40; sequence += 1) {
      const walking = input(1, sequence, { leftStick: { x: 0, y: 1 } });
      step(unrestricted, [walking]);
      step(resistant, [walking]);
    }
    const unrestrictedPull = Math.abs(unrestricted.performers[1]!.rootPosition.z - 1.95);
    const resistantPull = Math.abs(resistant.performers[1]!.rootPosition.z - 1.95);
    expect(unrestrictedPull).toBeGreaterThan(resistantPull);
  });

  it('maintains performer body clearance during actual walking, even when fabric tension also pulls a connected root', () => {
    const world = createWorld(createConfig({ footResistance: true }));
    for (let sequence = 1; sequence <= 100; sequence += 1) step(world, [input(1, sequence, { leftStick: { x: 0, y: -1 } })]);
    const moving = world.performers[0]!.rootPosition;
    const stationary = world.performers[1]!.rootPosition;
    expect(Math.hypot(moving.x - stationary.x, moving.z - stationary.z)).toBeGreaterThanOrEqual(0.44 - 1e-6);
  });

  it('holds right-stick pose and never translates a root from stick-only input', () => {
    const world = createWorld();
    step(world, [input(1, 1, { rightStick: { x: 0, y: -1 } })]);
    const heldDirection = snapshot(world).performers[0]?.stickDirectionLocal;
    step(world, [input(1, 2, {})]);
    const released = snapshot(world).performers[0];
    expect(released?.stickDirectionLocal).toEqual(heldDirection);
    expect(diagnostics(world).rootDisplacements[0]?.horizontalMeters ?? 0).toBeLessThanOrEqual(1e-6);
  });

  it('never translates any root from simultaneous stick-only inputs', () => {
    const world = createWorld();
    const stickInputs = Array.from({ length: PERFORMER_COUNT }, (_, index) => input(index + 1, 1, { rightStick: { x: 0.9, y: -0.4 } }));
    step(world, stickInputs);
    expect(diagnostics(world).rootDisplacements.every((entry) => entry.horizontalMeters <= 1e-6 && !entry.causedByWalking)).toBe(true);
  });

  it('preserves the fixed 1.64 m pole through active input and release', () => {
    const world = createWorld();
    step(world, [input(1, 1, { rightStick: { x: 0.85, y: -0.4 } })]);
    step(world, []);
    const pole = snapshot(world).performers[0]?.pole;
    expect(Math.hypot(
      (pole?.topPosition.x ?? 0) - (pole?.bottomPosition.x ?? 0),
      (pole?.topPosition.y ?? 0) - (pole?.bottomPosition.y ?? 0),
      (pole?.topPosition.z ?? 0) - (pole?.bottomPosition.z ?? 0)
    )).toBeCloseTo(1.64, 6);
    expect(diagnostics(world).maxPoleLengthErrorMeters).toBeLessThanOrEqual(1e-5);
  });

  it('preserves the V12 above/below-grip ratio when a validated pole length is configured', () => {
    const world = createWorld(createConfig({ poleLengthMeters: 2 }));
    const pole = world.performers[0]!.pole;
    const aboveGrip = Math.hypot(pole.topPosition.x - pole.gripPosition.x, pole.topPosition.y - pole.gripPosition.y, pole.topPosition.z - pole.gripPosition.z);
    const belowGrip = Math.hypot(pole.bottomPosition.x - pole.gripPosition.x, pole.bottomPosition.y - pole.gripPosition.y, pole.bottomPosition.z - pole.gripPosition.z);
    expect(aboveGrip).toBeCloseTo(2 * 1.32 / 1.64, 6);
    expect(belowGrip).toBeCloseTo(2 * 0.32 / 1.64, 6);
    expect(diagnostics(world).maxPoleLengthErrorMeters).toBeLessThanOrEqual(1e-5);
  });

  it('keeps 129 fabric particles near their edge rest length while unsupported fabric sags', () => {
    const world = createWorld();
    const initialY = snapshot(world).fabric.particles[8]?.position.y ?? 0;
    for (let index = 0; index < 120; index += 1) step(world, []);
    const fabric = snapshot(world).fabric;
    expect(fabric.particles).toHaveLength(129);
    expect(fabric.particles[8]?.position.y ?? 0).toBeLessThan(initialY);
    expect(diagnostics(world).maxFabricEdgeErrorMeters).toBeLessThan(0.02);
    expect(Number.isFinite(diagnostics(world).maxFabricSpanErrorMeters)).toBe(true);
  });

  it('separates non-adjacent fabric particles without moving performer roots', () => {
    const world = createWorld();
    const first = world.fabric.particles[20];
    const second = world.fabric.particles[30];
    if (first === undefined || second === undefined) throw new Error('Expected fabric particles.');
    second.position = { ...first.position };
    second.previousPosition = { ...first.previousPosition };
    const rootBefore = snapshot(world).performers.map((performer) => performer.rootPosition);
    step(world, []);
    const afterFirst = world.fabric.particles[20]?.position;
    const afterSecond = world.fabric.particles[30]?.position;
    expect(Math.hypot((afterFirst?.x ?? 0) - (afterSecond?.x ?? 0), (afterFirst?.y ?? 0) - (afterSecond?.y ?? 0), (afterFirst?.z ?? 0) - (afterSecond?.z ?? 0))).toBeGreaterThanOrEqual(0.079);
    expect(snapshot(world).performers.map((performer) => performer.rootPosition)).toEqual(rootBefore);
    expect(diagnostics(world).fabricSelfCollisionContacts).toBe(0);
  });

  it('separates crossing non-adjacent fabric segments whose endpoints are all clear', () => {
    const world = createWorld();
    const firstStart = world.fabric.particles[20]; const firstEnd = world.fabric.particles[21];
    const secondStart = world.fabric.particles[52]; const secondEnd = world.fabric.particles[53];
    if (firstStart === undefined || firstEnd === undefined || secondStart === undefined || secondEnd === undefined) throw new Error('Expected fabric segments.');
    firstStart.position = { x: 1.8, y: 1.5, z: 8 }; firstEnd.position = { x: 2.2, y: 1.5, z: 8 };
    secondStart.position = { x: 2, y: 1.5, z: 7.8 }; secondEnd.position = { x: 2, y: 1.5, z: 8.2 };
    firstStart.previousPosition = { ...firstStart.position }; firstEnd.previousPosition = { ...firstEnd.position };
    secondStart.previousPosition = { ...secondStart.position }; secondEnd.previousPosition = { ...secondEnd.position };
    const rootsBefore = world.performers.map((performer) => ({ ...performer.rootPosition }));
    step(world, []);
    expect(diagnostics(world).fabricSegmentSelfCollisionContacts).toBe(0);
    expect(world.performers.map((performer) => performer.rootPosition)).toEqual(rootsBefore);
  });

  it('keeps a finite bending diagnostic while fabric settles', () => {
    const world = createWorld();
    for (let index = 0; index < 60; index += 1) step(world, []);
    expect(Number.isFinite(diagnostics(world).maxFabricBendDeviationMeters)).toBe(true);
  });

  it('allows an external fabric disturbance to yield a passive pole without moving its root', () => {
    const world = createWorld();
    const rootBefore = { ...world.performers[0]!.rootPosition };
    const directionBefore = { ...world.performers[0]!.pole.directionWorld };
    const disturbed = world.fabric.particles[1];
    if (disturbed === undefined) throw new Error('Expected anchored fabric neighbor.');
    disturbed.position = { ...disturbed.position, x: disturbed.position.x + 1 };
    disturbed.previousPosition = { ...disturbed.position };
    step(world, []);
    const performer = world.performers[0]!;
    expect(performer.rootPosition).toEqual(rootBefore);
    expect(performer.pole.directionWorld).not.toEqual(directionBefore);
    expect(diagnostics(world).maxAnchorConstraintCorrectionMeters).toBeGreaterThan(0);
  });

  it('honors the reactive-sticks toggle by holding a passive pole after an external fabric disturbance', () => {
    const world = createWorld(createConfig({ reactiveSticks: false }));
    const directionBefore = { ...world.performers[0]!.pole.directionWorld };
    const disturbed = world.fabric.particles[1];
    if (disturbed === undefined) throw new Error('Expected anchored fabric neighbor.');
    disturbed.position = { ...disturbed.position, x: disturbed.position.x + 1 };
    disturbed.previousPosition = { ...disturbed.position };
    step(world, []);
    expect(world.performers[0]!.pole.directionWorld).toEqual(directionBefore);
    expect(diagnostics(world).passivePoleResponseCount).toBe(0);
    expect(diagnostics(world).maxAnchorConstraintCorrectionMeters).toBeGreaterThan(0);
  });

  it('keeps an active right-stick pole target authoritative during the same disturbance', () => {
    const world = createWorld();
    const disturbed = world.fabric.particles[1];
    if (disturbed === undefined) throw new Error('Expected anchored fabric neighbor.');
    disturbed.position = { ...disturbed.position, x: disturbed.position.x + 1 };
    disturbed.previousPosition = { ...disturbed.position };
    step(world, [input(1, 1, { rightStick: { x: 0, y: 0 } })]);
    const direction = world.performers[0]!.pole.directionWorld;
    expect(direction.x).toBeCloseTo(0, 6);
    expect(direction.y).toBeCloseTo(0, 6);
    expect(direction.z).toBeCloseTo(-1, 6);
  });

  it('propagates a fabric disturbance to neighboring passive poles without forced walking', () => {
    const world = createWorld();
    const disturbed = world.fabric.particles[24];
    if (disturbed === undefined) throw new Error('Expected fabric particle.');
    const rootsBefore = world.performers.map((performer) => ({ ...performer.rootPosition }));
    const secondBefore = { ...world.performers[1]!.pole.directionWorld };
    const thirdBefore = { ...world.performers[2]!.pole.directionWorld };
    disturbed.position = { ...disturbed.position, x: disturbed.position.x + 1 };
    disturbed.previousPosition = { ...disturbed.position };
    step(world, []);
    expect(world.performers.map((performer) => performer.rootPosition)).toEqual(rootsBefore);
    expect(world.performers[1]!.pole.directionWorld).not.toEqual(secondBefore);
    expect(world.performers[2]!.pole.directionWorld).not.toEqual(thirdBefore);
  });

  it('keeps opposing active pole targets feasible without translating either root', () => {
    const world = createWorld();
    const rootsBefore = world.performers.slice(0, 2).map((performer) => ({ ...performer.rootPosition }));
    step(world, [
      input(1, 1, { rightStick: { x: 1, y: 0 } }),
      input(2, 1, { rightStick: { x: -1, y: 0 } })
    ]);
    expect(world.performers.slice(0, 2).map((performer) => performer.rootPosition)).toEqual(rootsBefore);
    expect(world.performers.slice(0, 2).every((performer) => performer.grip.feasible)).toBe(true);
    const firstTop = world.performers[0]!.pole.topPosition;
    const secondTop = world.performers[1]!.pole.topPosition;
    expect(Math.hypot(firstTop.x - secondTop.x, firstTop.y - secondTop.y, firstTop.z - secondTop.z)).toBeLessThanOrEqual(world.config.spanLengthMeters + 1e-6);
    expect(diagnostics(world).maxPoleLengthErrorMeters).toBeLessThanOrEqual(1e-5);
  });

  it('lets unsupported fabric sag without collapsing passive poles under ordinary gravity', () => {
    const world = createWorld();
    for (let index = 0; index < 120; index += 1) step(world, []);
    expect(world.performers.every((performer) => performer.pole.topPosition.y >= 0.9)).toBe(true);
    expect(world.fabric.particles[8]!.position.y).toBeLessThan(world.performers[0]!.pole.topPosition.y);
  });

  it('holds the resulting passive pole pose after an external pull settles', () => {
    const world = createWorld();
    const disturbed = world.fabric.particles[1]!;
    disturbed.position = { ...disturbed.position, x: disturbed.position.x + 1 };
    disturbed.previousPosition = { ...disturbed.position };
    step(world, []);
    const held = { ...world.performers[0]!.pole.directionWorld };
    for (let index = 0; index < 30; index += 1) step(world, []);
    const after = world.performers[0]!.pole.directionWorld;
    expect(held.x * after.x + held.y * after.y + held.z * after.z).toBeGreaterThan(0.999);
  });

  it('executes a bounded jump without horizontal root displacement or automatic crossing', () => {
    const world = createWorld();
    const before = { ...world.performers[0]!.rootPosition };
    step(world, [input(1, 1, { jump: true })]);
    expect(world.performers[0]!.rootPosition.y).toBeGreaterThan(0);
    expect(world.performers[0]!.rootPosition.x).toBe(before.x);
    expect(world.performers[0]!.rootPosition.z).toBe(before.z);
    for (let index = 0; index < 120; index += 1) step(world, []);
    expect(world.performers[0]!.rootPosition.y).toBe(0);
    expect(world.performers[0]!.verticalVelocityMetersPerSecond).toBe(0);
  });

  it('restricts an infeasible downward pole pose without moving its root', () => {
    const world = createWorld();
    const rootBefore = { ...world.performers[0]!.rootPosition };
    step(world, [input(1, 1, { rightStick: { x: 0, y: 1 } })]);
    const performer = world.performers[0]!;
    expect(performer.rootPosition).toEqual(rootBefore);
    expect(performer.pole.topPosition.y).toBeGreaterThanOrEqual(-1e-9);
    expect(performer.pole.bottomPosition.y).toBeGreaterThanOrEqual(-1e-9);
  });

  it('restricts a changed pole target before it passes through another performer body', () => {
    const world = createWorld();
    const first = world.performers[0]!;
    const second = world.performers[1]!;
    // Arrange two roots at valid body-clearance distance. A forward target
    // from performer one would otherwise send its pole through performer
    // two's torso capsule.
    world.performers[0] = { ...first, rootPosition: { x: 0, y: 0, z: 0.5 } };
    world.performers[1] = { ...second, rootPosition: { x: 0, y: 0, z: 1 } };
    const rootsBefore = world.performers.slice(0, 2).map((performer) => ({ ...performer.rootPosition }));
    step(world, [input(1, 1, { leftStick: { x: 0, y: -0.2 }, rightStick: { x: 0, y: 0 } })]);
    const pole = world.performers[0]!.pole;
    const otherRoot = world.performers[1]!.rootPosition;
    const poleDelta = {
      x: pole.topPosition.x - pole.bottomPosition.x,
      z: pole.topPosition.z - pole.bottomPosition.z
    };
    const factor = Math.max(0, Math.min(1, ((otherRoot.x - pole.bottomPosition.x) * poleDelta.x + (otherRoot.z - pole.bottomPosition.z) * poleDelta.z) / (poleDelta.x * poleDelta.x + poleDelta.z * poleDelta.z)));
    const horizontalPoleBodyDistance = Math.hypot(
      pole.bottomPosition.x + poleDelta.x * factor - otherRoot.x,
      pole.bottomPosition.z + poleDelta.z * factor - otherRoot.z
    );
    expect(pole.directionWorld.z).toBeLessThan(0.99);
    expect(horizontalPoleBodyDistance).toBeGreaterThanOrEqual(0.22 + 0.05 - 1e-6);
    expect(world.performers.slice(0, 2).map((performer) => performer.rootPosition)).toEqual(rootsBefore);
    expect(diagnostics(world).maxPoleLengthErrorMeters).toBeLessThanOrEqual(1e-5);
  });

  it('clamps an unreachable two-hand pole target and holds the actual feasible pose on release', () => {
    const world = createWorld();
    const rootBefore = { ...world.performers[0]!.rootPosition };
    step(world, [input(1, 1, { rightStick: { x: 0, y: -1 } })]);
    const clamped = world.performers[0]!;
    expect(clamped.rootPosition).toEqual(rootBefore);
    expect(clamped.grip.feasible).toBe(true);
    expect(clamped.stickDirectionLocal.y).toBeLessThan(0.999);
    const heldDirection = { ...clamped.stickDirectionLocal };
    step(world, []);
    expect(world.performers[0]!.stickDirectionLocal).toEqual(heldDirection);
    expect(world.performers[0]!.grip.feasible).toBe(true);
  });

  it('solves two bounded arm segments from each shoulder to the actual pole contacts', () => {
    const world = createWorld();
    step(world, [input(1, 1, { rightStick: { x: 0.7, y: -0.4 } })]);
    const grip = world.performers[0]!.grip;
    const distance = (first: { x: number; y: number; z: number }, second: { x: number; y: number; z: number }) => Math.hypot(first.x - second.x, first.y - second.y, first.z - second.z);
    expect(distance(grip.leftShoulderPosition, grip.leftElbowPosition)).toBeCloseTo(0.3, 6);
    expect(distance(grip.leftElbowPosition, grip.leftHandPosition)).toBeCloseTo(0.3, 6);
    expect(distance(grip.rightShoulderPosition, grip.rightElbowPosition)).toBeCloseTo(0.3, 6);
    expect(distance(grip.rightElbowPosition, grip.rightHandPosition)).toBeCloseTo(0.3, 6);
  });

  it('projects fabric particles out of fixed pole capsules without moving roots', () => {
    const world = createWorld();
    const particle = world.fabric.particles[1];
    const pole = world.performers[0]!.pole;
    if (particle === undefined) throw new Error('Expected fabric particle.');
    particle.position = { ...pole.gripPosition };
    particle.previousPosition = { ...pole.gripPosition };
    const rootBefore = { ...world.performers[0]!.rootPosition };
    step(world, []);
    const point = world.fabric.particles[1]!.position;
    const start = pole.bottomPosition; const end = pole.topPosition;
    const dx = end.x - start.x; const dy = end.y - start.y; const dz = end.z - start.z;
    const factor = Math.max(0, Math.min(1, ((point.x - start.x) * dx + (point.y - start.y) * dy + (point.z - start.z) * dz) / (dx * dx + dy * dy + dz * dz)));
    const closest = { x: start.x + dx * factor, y: start.y + dy * factor, z: start.z + dz * factor };
    expect(Math.hypot(point.x - closest.x, point.y - closest.y, point.z - closest.z)).toBeGreaterThanOrEqual(0.089);
    expect(world.performers[0]!.rootPosition).toEqual(rootBefore);
  });

  it('projects a fabric segment that crosses a pole even when both endpoints are clear', () => {
    const world = createWorld();
    const pole = world.performers[4]!.pole;
    const first = world.fabric.particles[70];
    const second = world.fabric.particles[71];
    if (first === undefined || second === undefined) throw new Error('Expected fabric segment.');
    first.position = { x: -0.2, y: pole.gripPosition.y, z: pole.gripPosition.z };
    second.position = { x: 0.2, y: pole.gripPosition.y, z: pole.gripPosition.z };
    first.previousPosition = { ...first.position };
    second.previousPosition = { ...second.position };
    const rootsBefore = world.performers.map((performer) => ({ ...performer.rootPosition }));
    for (let iteration = 0; iteration < 30; iteration += 1) step(world, []);
    const afterFirst = world.fabric.particles[70]!;
    const afterSecond = world.fabric.particles[71]!;
    expect(afterFirst.position.x * afterSecond.position.x).toBeGreaterThanOrEqual(0);
    expect(world.performers.map((performer) => performer.rootPosition)).toEqual(rootsBefore);
  });

  it('projects fabric segments out of lower torso, upper torso, and head capsules without moving a performer root', () => {
    for (const heightMeters of [0.22, 1, 1.5]) {
      const world = createWorld();
      const performer = world.performers[4]!;
      const first = world.fabric.particles[70];
      const second = world.fabric.particles[71];
      if (first === undefined || second === undefined) throw new Error('Expected fabric segment.');
      first.position = { x: -0.4, y: heightMeters, z: performer.rootPosition.z };
      second.position = { x: 0.4, y: heightMeters, z: performer.rootPosition.z };
      first.previousPosition = { ...first.position };
      second.previousPosition = { ...second.position };
      const rootBefore = { ...performer.rootPosition };
      step(world, []);
      const afterFirst = world.fabric.particles[70]!;
      const afterSecond = world.fabric.particles[71]!;
      expect(Math.abs((afterFirst.position.z + afterSecond.position.z) / 2 - rootBefore.z)).toBeGreaterThanOrEqual(0.2);
      expect(world.performers[4]!.rootPosition).toEqual(rootBefore);
    }
  });

  it('blocks a walking lower-leg intersection but permits the same directed move with jump assistance', () => {
    const arrangeObstacle = (config = createConfig()) => {
      const world = createWorld(config);
      const first = world.fabric.particles[70];
      const second = world.fabric.particles[71];
      if (first === undefined || second === undefined) throw new Error('Expected fabric segment.');
      first.position = { x: -0.4, y: 0.22, z: -0.05 };
      second.position = { x: 0.4, y: 0.22, z: -0.05 };
      first.previousPosition = { ...first.position };
      second.previousPosition = { ...second.position };
      return world;
    };
    const blocked = arrangeObstacle();
    const rootBefore = { ...blocked.performers[0]!.rootPosition };
    step(blocked, [input(1, 1, { leftStick: { x: 0, y: 1 } })]);
    expect(blocked.performers[0]!.rootPosition).toEqual(rootBefore);

    const jumping = arrangeObstacle();
    step(jumping, [input(1, 1, { leftStick: { x: 0, y: 1 }, jump: true })]);
    expect(jumping.performers[0]!.rootPosition.y).toBeGreaterThan(0);
    // The first jump frame rises in place because the lower body still
    // overlaps the obstacle. Movement starts only after physical clearance.
    expect(jumping.performers[0]!.rootPosition.z).toBe(rootBefore.z);
    for (let sequence = 2; sequence <= 30; sequence += 1) step(jumping, [input(1, sequence, { leftStick: { x: 0, y: 1 } })]);
    expect(jumping.performers[0]!.rootPosition.z).toBeLessThan(rootBefore.z);
    expect(jumping.performers[0]!.grip.feasible).toBe(true);

    const unassisted = arrangeObstacle(createConfig({ jumpAssistance: false }));
    step(unassisted, [input(1, 1, { leftStick: { x: 0, y: 1 }, jump: true })]);
    expect(unassisted.performers[0]!.rootPosition.y).toBeGreaterThan(0);
    for (let sequence = 2; sequence <= 30; sequence += 1) step(unassisted, [input(1, sequence, { leftStick: { x: 0, y: 1 } })]);
    expect(unassisted.performers[0]!.rootPosition.z).toBe(rootBefore.z);
  });

  it('accepts simultaneous walking and stick manipulation without conflating root motion', () => {
    const world = createWorld();
    step(world, [input(1, 1, { leftStick: { x: 0, y: 1 }, rightStick: { x: 1, y: 0 } })]);
    const performer = snapshot(world).performers[0];
    expect(performer?.movementMode).toBe('walking');
    expect(performer?.rootPosition.z).toBeLessThan(0);
    expect(performer?.stickDirectionLocal.x).toBeCloseTo(1);
  });

  it('stops walking on left-stick release while retaining facing', () => {
    const world = createWorld();
    step(world, [input(1, 1, { leftStick: { x: 0, y: 1 } })]);
    const facing = snapshot(world).performers[0]?.facingRadians;
    step(world, []);
    const released = snapshot(world).performers[0];
    expect(released?.movementMode).toBe('idle');
    expect(released?.actualSpeedMetersPerSecond).toBe(0);
    expect(released?.facingRadians).toBe(facing);
  });

  it('rejects a non-fixed time step', () => {
    expect(() => step(createWorld(), [], 1 / 60)).toThrow(/dt/);
  });
});
