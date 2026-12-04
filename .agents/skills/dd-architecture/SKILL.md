---
name: dd-architecture
description: Plan or scaffold the Dragon Dance workspace, shared simulation, configuration and phase boundaries.
---

# dd-architecture

Read root AGENTS.md and DD Game Mechanics.md.

Inspect existing code before scaffolding.

Prefer npm workspaces: apps/web, apps/server, packages/simulation, packages/protocol, packages/config.

Keep engine pure TypeScript and renderer dependent on engine, never reverse.

Expose createWorld(config), step(world, inputs, dt), snapshot/restore and diagnostics contracts; choose exact signatures according to repo.

Use a single authoritative config schema with V12 defaults, bounds and version.

Local practice and multiplayer share mechanics.

Maintain docs/architecture.md, decisions and phase status.

Test import boundaries, config validation, snapshot round-trip and deterministic replay within specified runtime/tolerances.

Do not promise cross-platform bitwise determinism.

Avoid premature DB, native wrappers or network deployment.
