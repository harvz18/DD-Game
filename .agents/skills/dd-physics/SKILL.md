---
name: dd-physics
description: Implement or debug dragon fabric XPBD, poles, grip coupling, tension, gravity, character collisions and self-crossing.
---

# dd-physics

Use SI units and fixed 1/120 s target; 129 particles, nine anchors, 128 edges, eight 1.95m spans, 15.6m rest length, poles 1.64m (1.32/.32).

Start with distance constraints and XPBD compliance scaled by dt², then bending, damping, floor friction and capsule/segment collision.

Use Rapier for rigid collision queries behind adapter; avoid double-integrating bodies or contradictory constraints.

Couple anchor Jacobians and constraint reaction to angular grip DOFs; calibrate ordinary supported weight vs external pull using static equilibrium and breakaway thresholds.

Passive grips hold actual pose, no restoring spring, no gravity collapse; active target has higher authority but respects collision/length.

Resolve feet-fixed turning/stick stage separately from walking root solver; enforce invariance on every root, not just selected.

Sweep rotations and movement, use bounded iterations and transactional valid-pose rollback; never roll back vertical integration indefinitely.

Validate root corrections against other players, terrain and fabric.

Full self-collision uses nonadjacent segment capsules, broadphase, thickness and appropriate exclusions only at shared joints.

Dynamic grip: fixed pole, two-hand IK, bounded reach, leg clearance, directional jump, no automatic crossing/teleport.

Test slack sag, static hold, external pull and release, opposing grips, length errors, root drift, ground, collision and self-jump success/failure.

Record max per-edge and span errors, not only total length.

Proposed initial numerical gates: horizontal drift <=1e-6m for isolated turn/stick tests; pole error <=1e-5m; fabric edge strain <=1% after settling, refine from profiling and owner approval.

Do not hide failures using visual spline.

Distinguish target behavior from implemented physics.
