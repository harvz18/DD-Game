# Implementation status

## Completed: Phases 1-3 foundations, controls, and pole geometry; partial Phases 4-6 local mechanics and HUD

- npm workspace structure separates the web client, server, configuration, protocol, and headless simulation.
- Strict TypeScript, versioned V12 defaults with units and validation, fixed-step seeded snapshots, and lint/typecheck/test/build/boundary scripts are in place.
- The browser shell has a WebGL2 unsupported-device screen, a real R3F practice scene, independent Pointer Event joysticks, desktop input, performer selection, and a fixed elevated camera.
- Nine independent performer roots reset in the owner-approved formation: performer 1 leads and performers 2-9 face the head.
- The 120 Hz simulation implements camera-relative left hybrid input (6% dead zone; 6-40% turn-only; proportional walking, running, and crouching above it), a held right-stick hemisphere target, and simultaneous input with zero root displacement from stick-only or turn-only operations.
- Fixed default 1.64 m poles preserve the V12 1.32 m upper and 0.32 m lower split about the grip, serialize their poses, and restrict infeasible downward targets without moving roots. A validated `poleLengthMeters` override now preserves that approved above/below-grip ratio rather than being ignored by the solver.
- Each performer now has serializable two-hand grip kinematics: shoulder anchors, deterministic elbows, and separated hand contacts derive from the fixed pole. The geometric solver preserves two 0.30 m arm segments per arm; a 0.50 m reach envelope deterministically clamps an unreachable stick target toward the last feasible pole pose, then holds that actual pose on release without root movement.
- The R3F practice renderer draws shared shoulder-to-elbow-to-hand lines from the simulation snapshot in a reusable buffer. It is a kinematic visualization only; no rendering code alters the simulation.
- The local fabric solver has 129 serializable particles, 128 distance edges, gravity, damping, ground clamping, iterative length projection, bending, and direct R3F centerline rendering from shared state. Diagnostics now report maximum per-edge and per-span length error against the configured target lengths.
- Fabric has particle self-separation, deterministic uniform-grid broadphases for particle and non-adjacent segment separation, particle/pole capsule clearance, and fabric-segment/pole capsule clearance. The segment regressions catch crossings between clear endpoints while preserving all performer roots.
- The simulation now routes segment closest-point and separating-normal queries through a pure analytic collision adapter. It preserves current deterministic behavior and supplies a contract for a future Rapier adapter; no WASM backend has been selected or claimed as validated.
- Conservative capsule AABB rejection and split collision cadence retain high-cadence pole contacts for passive chain response while sampling secondary body/self-separation passes less often, always including a final clearance pass. The full body-capsule update measured p50 7.250 ms / p95 9.208 ms in the local headless 24-sample trace. This exceeds the 8.33 ms 120 Hz target and is not browser, device, or release-performance evidence.
- Reset holds now use a feasible lateral pole direction. V12 specifies reset facing but not a reset pole angle; this routes initial attachments beside (rather than through) the performer and preserves the full permitted right-stick hemisphere during play.
- Fabric segments now clear deterministic lower/upper-torso, head, lower-leg, and two-segment arm capsules. The attachment span adjacent to its own pole is excluded only from that owner's arm capsules so a valid hand/pole attachment cannot generate artificial tension; torso/head, lower-leg, and all other pairings remain active. Direct regression traces cover lower torso, upper torso, and head capsule projection without moving roots.
- Changed active, turning, or walking pole poses now use a bounded 24-step rollback against other performers' torso, head, and arm capsules. An invalid pose is restricted from its prior orientation without moving either root; immediate anchor-span neighbours are included because feasibility projection can rotate them. Passive post-solve pole reactions are not yet subject to this kinematic body-clearance clamp.
- Performer roots now retain torso-envelope clearance during actual walking and during the bounded, walking-induced passive root-pull path. This blocks overlap without allowing turn-only or stick-only input to displace a root.
- A fixed-step lower-leg crossing gate blocks player-directed walking into non-adjacent fabric without moving the root. An assisted jump rises in place while the body still overlaps fabric, then permits the directed move only after actual geometric clearance while retaining a feasible grip; disabling jump assistance retains the vertical jump but blocks that crossing exception. It is a partial crossing rule, not an automatic formation or complete crossing solver.
- Preliminary bounded passive fabric-reaction response yields passive poles under an external disturbance without root correction, keeps active right-stick input authoritative, preserves a held resulting pose, and passes ordinary-sag, chain-reaction, and opposing-active regression cases.
- The V12 `reactiveSticks` toggle now disables only passive fabric-driven pole response while retaining the measured anchor constraint corrections in diagnostics. Disabled sticks report zero actual passive responses even when a constraint correction is present; corrections are reported in meters, not mislabeled as calibrated force.
- A bounded 1.1 m simulation jump launches only from ground, retains pole/grip attachment, returns to the ground, and does not perform automatic collision bypasses. Desktop Space sends a one-shot jump request.
- Actual walking input can transmit fabric tension to a connected passive root; the bounded correction is unreachable without at least one walking input, so stick-only, turning, jumping, and external fabric disturbances cannot trigger root pulling. The optional foot-resistance setting demonstrably reduces this modeled pull.
- HUD settings are versioned and persisted locally: documented size/opacity bounds, defaults restoration, drag-edit mode, and 2-, 3-, and 4-finger layout presets. The v3 presets reserve the upper-right header/camera lane, place stacked actions in a separate mid-right lane, and keep four-finger actions center-bottom. Saved v2 default presets migrate to those safe positions; manual/custom layouts remain unchanged.
- Mobile action controls now include one-shot Jump alongside held Run and Crouch. A portrait rotate overlay blocks accidental play outside the landscape layout; keyboard/pointer inputs clear on browser blur or backgrounding.
- Fixed camera presets now include elevated (default), overhead, and low views. They remain fixed during play and do not alter simulation-space input.
- The practice HUD now renders a throttled 4 Hz, read-only simulation diagnostics panel with tick, selected performer/mode/speed/facing/stick components, measured versus target fabric length, passive-response count, maximum pole/edge/span error, and anchor correction. The displayed tension proxy is explicitly a constraint correction in meters, not calibrated force. It consumes shared diagnostics without writing simulation state.
- Local practice developer controls now include pause/resume and a one-tick Step action. Pausing stops fixed-step accumulation; Step consumes one request and advances a single fixed simulation tick with the current explicit input state.
- A minimal PWA manifest and versioned service worker cache the local app shell plus same-origin static assets after first successful fetch; future API/WebSocket paths are bypassed.

## In progress: Phase 4 physics validation and collision coverage

- Passive coupling is a bounded reaction model, not a calibrated two-way force/torque solution.
- Pole clearance and non-adjacent segment separation are present, while fabric/body coverage now includes capsule proxies for legs, torso, head, and arms. Walking-root torso-envelope clearance is also enforced. Active/turning/walking pole targets clear other performer body capsules, but passive post-solve pole response, full arm/body performer contact, calibrated anatomical geometry, and validated self-crossing remain incomplete.
- The collision-safe lateral reset pose resolves the former forward-attachment/upper-torso conflict without a broad torso exclusion. It is a V12-compatible engineering choice, but still needs browser/device and player-experience validation.
- The five-second neutral-sag trace is finite with zero pole-length error and now enforces the proposed one-percent limits: 0.00081108 m maximum edge error (limit 0.00121875 m) and 0.01209418 m maximum span error (limit 0.0195 m). Varied long traces, simultaneous-input traces, and target-device performance remain unvalidated.
- A deterministic five-second trace with all nine performers receiving simultaneous walk/stick inputs remains finite with zero pole-length error, but reports 0.21491251 m maximum edge error, 2.20149574 m maximum span error, and three segment self-contacts. This is an active coupled length/self-collision solver defect, not a release pass; the trace is retained to prevent it being obscured by neutral-sag results.
- Active stick targets now pass through a bounded 64-pass adjacent-anchor feasibility projection before fabric solving. It preserves roots and fixed pole lengths, yields passive poles before active targets, and keeps opposing active targets within the configured span. The same all-nine trace improves to 0.11523438 m maximum edge error, 0.86208196 m maximum span error, and two segment self-contacts, but still fails the numerical/collision release gate.
- Owner-approved active-walker authority distributes horizontal excess between two adjacent performers only when both are walking. It never applies to stick-only or turn-only inputs. The current all-nine trace with this rule reports 0.13947092 m maximum edge error, 1.01225638 m maximum span error, and three segment self-contacts; it is retained as an explicit, non-release-quality local solver choice pending a fuller simultaneous constraint solve.
- Decision record 003 defines the replacement boundary: a deterministic coupled fabric/anchor/root constraint stage in which only actual walking grants root mobility. It is planned architecture, not implemented behavior.
- The deterministic simultaneous trace now has a release-and-settle regression: after five seconds of adversarial all-nine walk/stick input, the held-pose simulation is stepped for two seconds with no inputs. It must return to one-percent edge/span error with zero particle and segment self-contacts. Latest settling values were 0.00067258 m edge error and 0.00993643 m span error. This is recovery evidence only: the active trace above still exceeds the numerical/contact gate while inputs continue.

## Not implemented

- Validated two-way pole/fabric force coupling and full anatomical joint limits/arm-body collision.
- Passive pole/body response and full arm/body performer collision, plus production-quality directional self-crossing validation.
- Walking-tension calibration at the fabric length limit, including a validated foot-resistance model.
- Browser interaction tests, real-device validation, measured mobile performance, and PWA install/offline validation.
- Authoritative multiplayer listener/rooms, reconciliation, AI slot fill, persistence, Cloudflare integration, and deployment.

## Known decisions and limitations

- Rapier WASM compatibility and performance are unvalidated in browser and server targets.
- No actual mobile-device test has occurred. The application must not be described as mobile-ready beyond its architecture.
- Git history is established and synchronized with the configured `origin` remote after each validated implementation increment.
- `render.yaml` defines an unprovisioned static-only Render Blueprint named `DDGame`. It builds the root npm workspace and publishes `apps/web/dist`; it creates no server, room host, database, secret, paid resource, or deployment by itself.
- The current Vite bundle is about 1.15 MB before gzip (about 315 KB gzip) because it includes Three/R3F. It builds successfully but needs measured loading/device profiling and bundle optimization.
- Browser smoke interaction remains unrun: a 2026-12-07 recheck started Vite successfully at `http://localhost:5173`, but the browser access host was unavailable. This is not browser or device evidence.
- Jump is a bounded vertical primitive with geometry-gated lower-body crossing clearance. Complete directional self-crossing and hand-reach validation remain pending.
- HUD repositioning, layout presets, orientation behavior, and camera controls are not browser/device validated. The manifest deliberately has no app icons.

## Verification (2026-12-07)

- Passed: `npm.cmd run lint`
- Passed: `npm.cmd run typecheck`
- Passed: focused `npm.cmd test --workspace=@dragon-dance/simulation` - 43 simulation tests, including neutral-sag numerical limits, walking performer-root clearance, post-release all-nine recovery, and active pole/body restriction.
- Completed with limitation: `npm.cmd run measure:simulation` - latest local headless sample was p50 7.057 ms / p95 8.389 ms against the 8.333 ms target, and repeat p95 samples are not consistently below budget.
- Passed: `npm.cmd run build` - Vite production build, with the documented 1.17 MB (322 KB gzip) chunk-size warning.
- Not run: browser end-to-end interaction, real-device tests, WASM/Rapier validation, performance profiling, multiplayer integration, and deployment checks. These require later implementation and/or target environments.

## Next phase

Complete body and segment collision, directional self-crossing, and walking-tension requirements before authoritative multiplayer. Browser and physical-device verification remain required before claiming mobile support.
