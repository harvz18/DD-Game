import { beforeEach, describe, expect, it } from 'vitest';
import { useControlStore } from './store.js';

describe('practice simulation controls', () => {
  beforeEach(() => {
    useControlStore.setState({ simulationPaused: false, singleStepRequested: false });
  });

  it('holds pause state and consumes one single-step request exactly once', () => {
    const controls = useControlStore.getState();
    controls.setSimulationPaused(true);
    expect(useControlStore.getState().simulationPaused).toBe(true);

    controls.requestSingleStep();
    expect(useControlStore.getState().consumeSingleStep()).toBe(true);
    expect(useControlStore.getState().consumeSingleStep()).toBe(false);
  });
});
