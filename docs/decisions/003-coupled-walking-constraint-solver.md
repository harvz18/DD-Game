# 003: Coupled walking constraint solver

## Status

Proposed implementation boundary. It does not alter V12 gameplay defaults or
authorize a release claim.

## Problem

The current fabric solve pins all nine pole anchors, then applies walking-root
pull and passive pole response after the fabric constraints. Under coordinated
continuous walk/stick input, this can present the fabric with an anchor span
that is longer than its configured rest length. Simple stride clipping breaks
walking-tension behavior; pre-emptive passive-root movement can invert the
foot-resistance result.

## Decision

Replace the post-solve walking correction with a deterministic coupled
constraint stage inside the fixed 120 Hz simulation:

1. Represent each attachment anchor as a position constraint coupled to its
   pole direction and the performer root.
2. Treat roots as kinematic while idle, turning, or manipulating a stick.
3. Give only roots admitted by actual walking input a non-zero inverse mass for
   that tick. A constraint reaction may transfer motion to an adjacent passive
   root only when at least one endpoint has that walking authority.
4. Solve each span's sixteen fabric edges, anchor constraints, collision
   constraints, and eligible root corrections in bounded, deterministic
   iterations. Apply root corrections through the existing body-clearance and
   fixed-pole/grip path.
5. Model foot resistance as reduced root inverse mass or increased constraint
   compliance, not as an unrelated post-solve displacement cap.

No stick-only, turn-only, jump-only, or external fabric disturbance may give a
root inverse mass. Active stick targets remain higher-authority orientation
targets but must yield to feasible length, reach, ground, and body constraints.

## Acceptance evidence

- Existing zero root-drift turn/stick tests remain exact.
- Existing walking-pull and foot-resistance tests remain valid.
- The deterministic all-nine active trace must keep anchor and fabric span
  error at or below the one-percent tolerance, with no final self-contact.
- Passive gravity sag, release/hold, fixed-pole, root/body clearance, and
  jump-crossing tests remain green.
- Headless p95 timing is measured against the 8.333 ms fixed-tick budget;
  passing numerical constraints does not waive the performance gate.
