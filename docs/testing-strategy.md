# Testing strategy

## Phase 1 automated gates

- `npm run lint`: strict static analysis.
- `npm run typecheck`: strict TypeScript checks for every workspace.
- `npm test`: simulation import-boundary check and Vitest unit tests.
- `npm run build`: production Vite build for the browser shell.

Current automated tests prove configuration validation/default preservation, fixed-step contract behavior, serializable snapshot restoration, replay equality within this runtime, reset formation, left-stick zone boundaries, turn/stick zero root drift, proportional walking, walking-transmitted pull and foot-resistance reduction, right-hemisphere limits, release hold, simultaneous walk/stick input, fixed and ratio-preserving configurable pole geometry, per-edge and per-span fabric-length diagnostics, analytic collision-adapter contracts, particle and non-adjacent segment separation, fabric/pole clearance, passive grip traces including the reactive-sticks toggle, bounded jumping, HUD layout persistence, import boundaries, and WebGL2 capability detection. They are deterministic regression evidence, not real-world physics or device validation.

The practice HUD consumes a throttled, read-only simulation diagnostics snapshot at four updates per second. It displays selected performer state, measured/target fabric length, maximum pole/edge/span error, anchor correction (labeled as an uncalibrated tension proxy), and passive-response count. Store tests verify pause state, one-shot Step request consumption, safe v3 preset action lanes, v2 default-preset migration, and custom-layout preservation; browser interaction evidence remains unavailable until the browser-access environment is available.

## Later acceptance mapping

| V12 area | Current evidence and remaining proof |
| --- | --- |
| Reset, turning, stick-only drift | Seeded traces pass; every prohibited-operation root displacement is asserted at or below tolerance. |
| Walking and pull | Connected passive-root and foot-resistance traces pass; calibration at length limit is pending. |
| Passive grip, chain response, release | Gravity, external disturbance, active/passive, chain, and release traces pass; force/torque calibration is pending. |
| Length, ground, collision, self-crossing | Pole/fabric length, ground, fabric/pole, particle, segment, lower-leg, arm, lower/upper-torso, head capsule-clearance, active pole-to-other-performer body clearance, and walking performer-root clearance traces pass. The jump-assisted trace verifies rise-before-crossing rather than an immediate collision bypass. Passive pole/body response, full performer arm/body, and production-quality directional-jump cases remain unimplemented. |
| HUD and multi-touch | Settings/preset persistence tests pass. Playwright pointer tests plus Android Chrome and iOS Safari physical-device protocols remain unrun. |
| Multiplayer | Node-adapter integration tests for validation, ownership, replay, reconnect, loss, jitter, and 9+1 clients. |

`npm.cmd run measure:simulation` reports p50/p95 headless simulation tick timings for the default local-practice scene after a warm-up. The latest 2026-12-07 sample was p50 7.057 ms / p95 8.389 ms, while prior samples ranged from p95 6.543 ms to 10.616 ms against the 8.333 ms 120 Hz target. This harness is therefore diagnostic, not a performance pass. The five-second neutral-sag trace enforces finite state, pole error at or below 1e-5 m, edge strain at or below 1% (0.00121875 m for the default rest edge), and span error at or below 1% (0.0195 m for the default span); its latest maxima were 0.00081108 m per edge and 0.01209418 m per span. The all-nine stress trace deliberately records active error/contact telemetry, then verifies that release and two seconds of held-pose settling restore the same one-percent edge/span limits with zero particle and segment self-contacts. It is not evidence that the active coupled solver meets its gate: the continuous-input trace still reaches 0.13947092 m edge error, 1.01225638 m span error, and three segment contacts. Performance evidence still needs browser/device/version, render timing, dropped steps, memory, bandwidth, and scenario coverage. No physical-device or release-performance claim is valid until measured.

A deterministic five-second all-nine-performer walk/stick trace reports finite coordinates and zero pole error. Its current active values are 0.13947092 m maximum edge error, 1.01225638 m maximum span error, 0.20426809 m maximum anchor-span excess, and three segment contacts. These values are intentionally reported rather than accepted: they establish an active coupled length/self-collision defect that must be resolved before local physics release readiness.

The owner-approved active-walker distribution rule shares horizontal excess only between neighboring performers that both have actual walking input. Its current trace is finite with zero pole error but reports 0.13947092 m maximum edge error, 1.01225638 m maximum span error, and three segment contacts. It is an explicit current behavior choice, not acceptance evidence.

## Current environment blocker

On 2026-12-07, the local Vite server started at `http://localhost:5173`, but the available browser automation host could not connect. Browser interaction and real-device test evidence therefore remain uncollected; this does not imply a browser test pass or failure.

