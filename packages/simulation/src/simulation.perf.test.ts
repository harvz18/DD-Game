import { describe, expect, it } from 'vitest';
import { createWorld, step } from './world.js';

function percentile(samples: readonly number[], fraction: number): number {
  const ordered = [...samples].sort((first, second) => first - second);
  const index = Math.min(ordered.length - 1, Math.max(0, Math.ceil(ordered.length * fraction) - 1));
  return ordered[index] ?? Number.NaN;
}

describe('headless simulation timing', () => {
  it('reports p50 and p95 per fixed 120 Hz tick for the default local-practice scene', () => {
    const world = createWorld();
    for (let warmup = 0; warmup < 8; warmup += 1) step(world, []);
    const samplesMilliseconds: number[] = [];
    for (let sample = 0; sample < 24; sample += 1) {
      const startedAt = performance.now();
      step(world, []);
      samplesMilliseconds.push(performance.now() - startedAt);
    }
    const p50Milliseconds = percentile(samplesMilliseconds, 0.5);
    const p95Milliseconds = percentile(samplesMilliseconds, 0.95);
    console.info(`simulation-tick-ms p50=${p50Milliseconds.toFixed(3)} p95=${p95Milliseconds.toFixed(3)} samples=${samplesMilliseconds.length} budget=8.333`);
    expect(Number.isFinite(p50Milliseconds)).toBe(true);
    expect(Number.isFinite(p95Milliseconds)).toBe(true);
  });
});
