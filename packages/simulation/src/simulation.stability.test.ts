import { describe, expect, it } from 'vitest';
import { createWorld, diagnostics, snapshot, step, type PerformerInput } from './index.js';

describe('headless simulation stability', () => {
  it('keeps a five-second neutral-sag trace finite and reports length error bounds', () => {
    const world = createWorld();
    let maximumPoleErrorMeters = 0;
    let maximumEdgeErrorMeters = 0;
    let maximumSpanErrorMeters = 0;
    for (let tick = 0; tick < 600; tick += 1) {
      step(world, []);
      const current = diagnostics(world);
      maximumPoleErrorMeters = Math.max(maximumPoleErrorMeters, current.maxPoleLengthErrorMeters);
      maximumEdgeErrorMeters = Math.max(maximumEdgeErrorMeters, current.maxFabricEdgeErrorMeters);
      maximumSpanErrorMeters = Math.max(maximumSpanErrorMeters, current.maxFabricSpanErrorMeters);
    }
    const state = snapshot(world);
    const coordinates = [
      ...state.performers.flatMap((performer) => [performer.rootPosition, performer.pole.gripPosition, performer.pole.topPosition, performer.pole.bottomPosition]),
      ...state.fabric.particles.flatMap((particle) => [particle.position, particle.previousPosition])
    ];
    expect(coordinates.every((position) => Number.isFinite(position.x) && Number.isFinite(position.y) && Number.isFinite(position.z))).toBe(true);
    console.info(`neutral-sag-5s max-pole-error-m=${maximumPoleErrorMeters.toFixed(8)} max-edge-error-m=${maximumEdgeErrorMeters.toFixed(8)} max-span-error-m=${maximumSpanErrorMeters.toFixed(8)}`);
    expect(maximumPoleErrorMeters).toBeLessThanOrEqual(1e-5);
    // One-percent numerical tolerance is the proposed physics/QA limit for
    // individual edges and each 1.95 m attachment span after settling.
    expect(maximumEdgeErrorMeters).toBeLessThanOrEqual(world.fabric.restEdgeLengthMeters * 0.01);
    expect(maximumSpanErrorMeters).toBeLessThanOrEqual(world.config.spanLengthMeters * 0.01);
  }, 15_000);

  it('keeps a five-second deterministic simultaneous-input trace finite and restores settled fabric constraints after release', () => {
    const world = createWorld();
    let maximumPoleErrorMeters = 0;
    let maximumEdgeErrorMeters = 0;
    let maximumSpanErrorMeters = 0;
    let maximumParticleContacts = 0;
    let maximumSegmentContacts = 0;
    let maximumAnchorSpanExcessMeters = 0;
    for (let tick = 0; tick < 600; tick += 1) {
      const inputs: PerformerInput[] = Array.from({ length: 9 }, (_, index) => {
        const performerId = index + 1;
        const phase = (tick + index * 19) % 120;
        return {
          performerId,
          sequence: tick,
          tick,
          leftStick: phase < 72 ? { x: index % 2 === 0 ? 0.25 : -0.25, y: index % 3 === 0 ? 0.78 : 0.56 } : { x: 0.2, y: 0.1 },
          rightStick: { x: index % 2 === 0 ? 0.72 : -0.72, y: phase < 60 ? 0.42 : -0.42 },
          run: phase < 36,
          crouch: phase >= 72,
          jump: performerId === 5 && tick % 240 === 0
        };
      });
      step(world, inputs);
      const current = diagnostics(world);
      maximumPoleErrorMeters = Math.max(maximumPoleErrorMeters, current.maxPoleLengthErrorMeters);
      maximumEdgeErrorMeters = Math.max(maximumEdgeErrorMeters, current.maxFabricEdgeErrorMeters);
      maximumSpanErrorMeters = Math.max(maximumSpanErrorMeters, current.maxFabricSpanErrorMeters);
      maximumParticleContacts = Math.max(maximumParticleContacts, current.fabricSelfCollisionContacts);
      maximumSegmentContacts = Math.max(maximumSegmentContacts, current.fabricSegmentSelfCollisionContacts);
      maximumAnchorSpanExcessMeters = Math.max(maximumAnchorSpanExcessMeters, world.performers.reduce((maximum, performer, index, performers) => {
        const next = performers[index + 1];
        if (next === undefined) return maximum;
        return Math.max(maximum, Math.hypot(next.pole.topPosition.x - performer.pole.topPosition.x, next.pole.topPosition.y - performer.pole.topPosition.y, next.pole.topPosition.z - performer.pole.topPosition.z) - world.config.spanLengthMeters);
      }, 0));
    }
    const state = snapshot(world);
    const coordinates = [
      ...state.performers.flatMap((performer) => [performer.rootPosition, performer.pole.gripPosition, performer.pole.topPosition, performer.pole.bottomPosition]),
      ...state.fabric.particles.flatMap((particle) => [particle.position, particle.previousPosition])
    ];
    expect(coordinates.every((position) => Number.isFinite(position.x) && Number.isFinite(position.y) && Number.isFinite(position.z))).toBe(true);
    console.info(`simultaneous-input-5s max-pole-error-m=${maximumPoleErrorMeters.toFixed(8)} max-edge-error-m=${maximumEdgeErrorMeters.toFixed(8)} max-span-error-m=${maximumSpanErrorMeters.toFixed(8)} max-anchor-span-excess-m=${maximumAnchorSpanExcessMeters.toFixed(8)} particle-contacts=${maximumParticleContacts} segment-contacts=${maximumSegmentContacts}`);
    expect(maximumPoleErrorMeters).toBeLessThanOrEqual(1e-5);

    for (let tick = 0; tick < 240; tick += 1) step(world, []);
    const settled = diagnostics(world);
    console.info(`simultaneous-release-settle edge-error-m=${settled.maxFabricEdgeErrorMeters.toFixed(8)} span-error-m=${settled.maxFabricSpanErrorMeters.toFixed(8)} particle-contacts=${settled.fabricSelfCollisionContacts} segment-contacts=${settled.fabricSegmentSelfCollisionContacts}`);
    expect(settled.maxFabricEdgeErrorMeters).toBeLessThanOrEqual(world.fabric.restEdgeLengthMeters * 0.01);
    expect(settled.maxFabricSpanErrorMeters).toBeLessThanOrEqual(world.config.spanLengthMeters * 0.01);
    expect(settled.fabricSelfCollisionContacts).toBe(0);
    expect(settled.fabricSegmentSelfCollisionContacts).toBe(0);
  }, 20_000);
});
