# AGENTS.md — Dragon Dance Simulator

## Mission and source of truth
Build the mobile-browser-first multiplayer 3D dragon dance game. Read `DD Game Mechanics.md` in full before changing gameplay. V12 is the approved design, not a validated physics implementation. Do not silently change its rules or defaults. If requirements conflict, ask the owner. This file defines engineering policy, not replacement gameplay requirements.

## Stack and boundaries
- TypeScript strict mode, npm workspaces, React + Vite, Three.js / React Three Fiber, Zustand for UI state only. WebGL2 capability detection and a useful unsupported-device screen.
- Shared headless simulation in `packages/simulation`; no React, DOM, renderer, wall-clock or network dependencies. Fixed simulation clock, explicit input frames, seeded randomness, serializable snapshots. Rapier WASM behind a collision adapter; custom XPBD fabric/attachment solver. Validate WASM in each target runtime before committing to it server-side.
- `apps/web` owns rendering, input, HUD, audio and PWA. `packages/protocol` owns validated network schemas; `packages/config` owns versioned, typed defaults. `apps/server` owns authoritative room lifecycle and simulation. `apps/mobile` reserved for Capacitor Android/iOS packaging or native projects at workspace root when tooling requires it.
- Cloudflare Workers Static Assets for web; Workers + SQLite Durable Objects candidate for rooms. Portable Node WebSocket server adapter for local development and fallback if CPU/cost benchmarks fail. D1/R2 optional only when persistent cross-room records or large assets are needed. New Cloudflare projects use cf CLI; preserve existing Wrangler projects. Verify current official docs before provisioning. No paid resources or deployment without consent.

## Skill routing
Read the relevant `.agents/skills/<name>/SKILL.md` before work: `dd-physics`, `dd-controls`, `dd-rendering`, `dd-multiplayer`, `dd-mobile`, `dd-qa`, `dd-deployment`, `dd-architecture`. Combine skills when crossing boundaries. Child AGENTS.md may refine implementation rules but must not contradict V12.

## Nonnegotiable gameplay invariants
Nine independent performers plus optional pearl; reset faces head, fixed camera. Left hybrid joystick turn-only 6–40% default, analog walk outside; right forward hemisphere, center touched forward, outer 90% clock rim, release holds. No ordinary facing lock or automatic stick reset. Simultaneous independent inputs. No horizontal root displacement from stick-only or turn-only operations. Only actual walking may trigger root pulling. Passive sticks support ordinary weight, yield to external tension and hold resulting orientation. Preserve pole and fabric length with measured tolerance, gravity, inertia, ground contact and physically feasible self-crossings. No scripted gameplay formations or teleporting to finish crosses.

## Workflow
1. Inspect repository, git status, lockfile, scripts, existing tests and applicable instructions. Never discard user changes.
2. Identify the requested phase, affected boundaries and acceptance tests. Implement only that scope; do not replace working systems gratuitously.
3. Centralize V12 defaults; validate ranges and document units. Use typed APIs, small modules, dependency injection where needed. Avoid frame-by-frame React state and unnecessary packages.
4. Add regression tests for behavior; run actual existing lint, typecheck, unit/integration, build and applicable browser tests. For new scaffolding establish these scripts. Record commands, actual results and unrun tests. Never fabricate a pass.
5. Update docs/IMPLEMENTATION_STATUS.md with completed work, remaining limitations, known bugs and next phase. Do not mark full physics complete until numerical and device acceptance tests pass.
6. Report changed files, decisions, test evidence and blockers. No secrets, destructive migrations, force pushes, public deployment or paid provisioning without explicit permission.

## Phase gates
Foundation → independent movement and hybrid controls → fixed pole and grip → XPBD fabric and coupling → collisions/self-crossing → HUD and mobile optimization → authoritative multiplayer → rooms/AI → training/visual polish → QA/deployment → optional Capacitor native releases. Finish local mechanics before online gameplay. Never hide missing physics behind animations. Keep performance targets measurable, not guarantees.

## Security and quality
Validate every network input and config; enforce slot ownership, room permissions, monotonic input sequences, rate/size limits, reconnect expiry. Never trust client transforms. Keep secrets server-side; no per-frame database writes. Pin compatible dependency versions and commit lockfile. Use SI units, finite-number guards, capped catch-up and explicit lifecycle cleanup. Preserve accessibility of menus and safe touch handling. Do not claim mobile support without real-device evidence.
