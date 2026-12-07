import { describe, expect, it } from 'vitest';
import { createWorld, diagnostics, snapshot, step } from './index.js';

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
});
