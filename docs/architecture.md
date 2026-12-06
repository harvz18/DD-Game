# Dragon Dance architecture

## Dependency direction

```text
apps/web (input, rendering, HUD, audio, PWA) -> simulation snapshots
apps/server (future authoritative room lifecycle) -> simulation + protocol
packages/protocol (validated wire contracts) -> no runtime adapter
packages/simulation (fixed-step mechanics) -> packages/config
packages/config (V12 defaults and validation) -> no project package
```

`packages/simulation` must never import React, DOM APIs, Three.js, Zustand, WebSockets, wall-clock APIs, or renderer code. It is the mechanics authority for local practice and, later, the authoritative server. Rendering reads serializable snapshots and never changes simulation state.

## Current contracts

- `config`: V12 defaults use explicit SI-unit names and a version marker. Parsing rejects non-finite values and documented bounds violations.
- `simulation`: fixed `1/120 s` steps, seeded state, explicit input frames, serializable snapshots, restore, and diagnostics. It implements independent roots, hybrid left-stick turning/walking, held right-stick hemisphere targets, fixed poles, preliminary fabric dynamics, bounded passive reactions, fabric/pole and bounded lower-leg/arm collision, plus a bounded jump-assisted lower-leg crossing gate. It is not yet a full physical solver.
- `protocol`: versioned transport envelopes only. It owns no server sockets and does not authorize client transforms.
- `web`: React/Vite with a WebGL2 capability gate, real R3F practice scene, fixed camera presets, local performer selection, Pointer Event joysticks, local HUD settings, and desktop input. Zustand contains UI/input state only.
- `server`: authority boundary only; there is no listener, room, persistence, or Cloudflare adapter.

## Future adapters

Collision remains simulation-owned. Segment closest-point and separating-normal queries pass through a pure analytic adapter today; a Rapier WASM adapter must satisfy the same contract before browser and Node/server compatibility, cost, tick budget, and determinism tolerance are measured. Rapier is not selected for authoritative use. Cloudflare Durable Objects remain a candidate, not a provisioned dependency.

## V12 reset decision

The owner selected the detailed core-formation rule: performer 1 faces the leading direction; performers 2-9 face toward the head. Acceptance Test 1 uses the same wording.
