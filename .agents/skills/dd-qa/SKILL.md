---
name: dd-qa
description: Test gameplay invariants, regressions, device compatibility, performance and release readiness.
---

# dd-qa

Read source acceptance tests; map each to automated test or explicit manual protocol.

Vitest unit/property tests for vector math, hemisphere, configs, fixed steps and input zones.

Integration scenarios for passive hold, sag, turn/stick zero root drift across all players, walking pull, fixed pole and per-edge length, floor, collision, self-crossing and competing active inputs.

Test invalid rotation rollback and finite state; test airborne constraints do not freeze falling.

Playwright for browser UI, reconnect, input and HUD persistence; inject multiple pointer events and confirm actual multi-touch on phones.

Collect p50/p95 simulation/render times, dropped steps, memory and network bandwidth, hardware/browser/version and scenario; 120Hz gives 8.33ms tick budget, keep headroom.

Track failures separately from unrun tests; no fake screenshots or performance metrics.

Use reproducible seeds, input traces and diagnostics.

Run actual repo scripts lint/typecheck/test/build/e2e and report exit status and limitations.

Release gate requires owner acceptance for remaining deviations.
