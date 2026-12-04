# DD Game Mechanics

**Dragon Dance Simulator --- V12 Master Specification**\
Status: User-approved gameplay design and configuration baseline. Supersedes earlier prototypes, including clock-only stick control. Production implementation and QA remain pending.

## 1. Core gameplay

-   Mobile-web-first, landscape gameplay with nine independent dragon performers and an optional pearl bearer.
-   Each real player controls their own character and assigned pole. Private multiplayer rooms and optional AI fill for unoccupied positions.
-   Initial straight formation: player 1 faces the leading direction; players 2--9 face toward the head. Performers can subsequently turn independently.
-   Fixed camera position and orientation during play; no automatic follow. Manually selectable elevated (default), overhead and low-angle views.
-   Dragon formations, coils, waves and spiral crossings emerge from coordinated player inputs and physics, not scripted gameplay animations.

## 2. Dual hybrid joysticks

### Left joystick --- facing and movement

  -------------------------------------------------------------------------------------------
  Radial input                        Behavior
  ----------------------------------- -------------------------------------------------------
  0--6%                               Dead zone; stationary

  Above 6% through 40%                Turn in place; no root translation

  Above 40% through 100%              Analog walking, increasing continuously to full speed

  Released                            Stop movement and retain last facing
  -------------------------------------------------------------------------------------------

Direction is relative to the fixed camera. Facing follows the requested direction. Turn-only threshold is adjustable from 20% to 65%, default 40%. Walking speed scales as `(radius - threshold) / (1 - threshold)` outside the turn zone. Run and crouch modify walking speed. Turning must not invoke the root-translation solver. Invalid turns are restricted rather than moving the player's feet.

### Right joystick --- forward 3D hemisphere

-   The allowed stick direction is a player-relative forward hemisphere: front, sides, overhead, down and diagonals; no rearward extension.
-   Center while touched: extend forward. Inner radial zone: combine forward extension with directional tilt. Outer rim: original 360-degree clock rotation in the local lateral/vertical plane.
-   Joystick direction determines tilt direction; radial distance determines tilt away from forward. V12 prototype reaches the clock rim at 90% radial input.
-   Release retains the actual stick orientation; no automatic return to center or upright.
-   Hemisphere turns with performer facing, independent of camera orientation. Adaptive horizontal input mapping with hysteresis should avoid reversed controls and abrupt flips; continuous mapping needs further refinement.
-   Both joysticks work independently and simultaneously. No ordinary facing lock or extra manipulation-plane button. Temporary crossing posture stabilization is allowed only when necessary.

## 3. Physics and collision requirements

  ------------------------------------------------------------------------------------------------------------------------------------
  Mechanic                            Target behavior
  ----------------------------------- ------------------------------------------------------------------------------------------------
  Gravity                             Unsupported fabric naturally falls and sags

  Fabric length                       Flexible but nonstretchable within numerical tolerance; compression creates slack and bends

  Pole length                         Fixed; no telescoping

  Passive grip                        Supports normal fabric weight and holds current orientation

  External pull                       Connected passive sticks yield naturally when sufficient external tension acts

  Release                             Hold resulting orientation; no passive falling or spring-back

  Active grip                         Immediate valid response to input; opposing active inputs resolve through physical equilibrium

  Stick-only manipulation             Never translate any performer root

  Turning in place                    Never translate any performer root

  Walking                             Can transmit tension and pull connected performers; optional foot resistance

  Invalid rotation                    Restrict to feasible pose rather than translating performers

  Momentum                            Fabric responds with natural inertia and damping

  Ground contact                      Fabric and poles must not sink through the floor

  Self-crossing                       Directional jumps over own lowered stick/body or other dragon sections

  Dynamic grip                        Maintain fixed pole length and realistic hand/arm reach; no teleporting
  ------------------------------------------------------------------------------------------------------------------------------------

Use particle-based position constraints for fabric, with gravity, damping, bending, ground contact and eventual full self-collision. Production solver should couple fabric forces and stick angular response in both directions, distinguishing ordinary supported weight from external pull. Resolve turning and stick manipulation separately from walking-induced root translation. Only actual translational movement can trigger pulling of performer roots. Preserve valid collision and length constraints during simultaneous input. Implement two-handed anatomical grip/IK and crossing clearance in production. Jump assistance should support arm reach and leg clearance without automatically completing the crossing.

## 4. Game configuration defaults

These are prototype tuning values, not verified measurements of a real dragon. Keep configurable rather than hardcoded.

  Parameter                                   Default Range / notes
  -------------------------------- ------------------ ---------------------------------
  Gravity                            9.81 m/s² (100%) 0--200%
  Passive grip resistance                         15% 0--100%
  Fabric damping                                  30% 0--100%
  Bending resistance                              25% 0--100%
  Solver iterations                                40 16--64, step 8
  Turn-only threshold                             40% 20--65%
  Joystick dead zone                               6% Initial tuning
  Reactive sticks                                  On Toggle
  Adaptive stick direction                         On Toggle
  Foot resistance                                 Off Toggle
  Dynamic grip / jump assistance                   On Toggle
  Dragon body length                          15.60 m Eight spans
  Length between attachments                   1.95 m Fixed rest length per span
  Pole length                                  1.64 m 1.32 m above grip, 0.32 m below
  Fabric particles                                129 16 segments per span
  Attachment points                                 9 One per dragon performer
  Physics update target                        120 Hz Fixed timestep
  Walking speed                               2.7 m/s Full analog input
  Running speed                               4.4 m/s Run button
  Crouching speed                            1.25 m/s Crouch button
  Jump height                                   1.1 m Initial tuning
  Default camera                             Elevated Fixed during play
  Facing arrows                                    On Toggle
  Hemisphere visualization                        Off Toggle
  Particle visualization                          Off Toggle

### Default configuration example

``` json
{
  "gravity": 9.81,
  "gripResistance": 0.15,
  "fabricDamping": 0.30,
  "bendingResistance": 0.25,
  "solverIterations": 40,
  "turnOnlyThreshold": 0.40,
  "joystickDeadZone": 0.06,
  "reactiveSticks": true,
  "adaptiveControls": true,
  "footResistance": false,
  "jumpAssistance": true,
  "dragonBodyLength": 15.6,
  "spanLength": 1.95,
  "poleLength": 1.64,
  "fabricParticles": 129,
  "attachmentPoints": 9,
  "physicsHz": 120,
  "walkSpeed": 2.7,
  "runSpeed": 4.4,
  "crouchSpeed": 1.25,
  "jumpHeight": 1.1
}
```

## 5. Mobile HUD and input

-   Left movement joystick at lower left; right stick joystick at lower right. Jump, run and crouch buttons at upper right by default.
-   Independent pointer tracking for simultaneous multi-touch. Support two-, three- and four-finger layouts.
-   Drag controls to reposition them; adjustable size (65--130%) and opacity (25--100%). Save HUD locally; allow restoring defaults.
-   Fixed camera presets: elevated, overhead and low angle.
-   Desktop testing: WASD walk; Alt + WASD turn in place; arrow keys manipulate stick; F extends forward; Space jumps; Shift runs; C crouches.

## 6. Game modes and practice scenarios

  -------------------------------------------------------------------------------------------------------------------
  Mode / scenario                     Purpose
  ----------------------------------- -------------------------------------------------------------------------------
  Free practice / reset formation     Experiment with independent movement

  Multiplayer room                    Coordinate with real performers

  AI-assisted practice                Fill unoccupied positions

  Hemisphere test                     Practice full stick movement, including isolated pearl bearer

  Turn-in-place test / auto turn      Verify stationary rotation

  Gravity test                        Observe sag and stable grips

  Chain reaction test                 Observe neighboring stick response

  Auto wave                           Demonstrate fabric response; practice only, not scripted multiplayer movement

  Ground contact                      Verify lowered fabric and floor constraints

  Pulling test                        Understand tension and foot resistance

  Self-jump                           Practice crossing own lowered dragon section

  Coil / formation practice           Practice coils, waves and other routines
  -------------------------------------------------------------------------------------------------------------------

Quick stick poses: overhead, forward, lower, left and right.

## 7. Developer tools and diagnostics

-   Tension indicator, measured fabric length and target length.
-   Passive stick response count and grip status.
-   Turn-only and stick-only horizontal displacement monitoring (target zero).
-   Selected performer, facing angle, movement mode, actual speed, stick height and local side/forward components.
-   Particle visualization, hemisphere wireframe, facing arrows and original ground marker.
-   Adjustable physics settings, pause, resume and single-step simulation.

## 8. Acceptance tests

1.  Reset: player 1 faces the leading direction; players 2--9 face toward the head.
2.  Turn in place: a full feasible rotation within the inner joystick zone causes zero horizontal root displacement.
3.  Walking: outer-zone input produces proportional movement and can pull connected performers at the length limit.
4.  Stick-only input: no performer root displacement, even when an attempted pose is invalid.
5.  Simultaneous input: turn or walk while independently manipulating the stick; hemisphere follows facing.
6.  Passive grip: ordinary gravity causes fabric sag, not passive pole collapse; after external pull ends, the resulting pole pose holds.
7.  Chain reaction: neighboring poles yield to transmitted tension without forced walking from stick-only input.
8.  Length and ground: maintain fixed poles, fabric rest length within solver tolerance, and ground clearance.
9.  Self-crossing: allow physically feasible directional jumps over own or other lowered sections with grip maintained; block invalid intersections.
10. Release: stop walking, retain facing and stick pose. Multi-touch and HUD settings work independently and persist.

## 9. Implementation baseline and outstanding work

Planned architecture: React/Vite/TypeScript with Three.js or React Three Fiber for real WebGL; shared simulation and authoritative multiplayer with local prediction/reconciliation; private rooms via Cloudflare Workers/Durable Objects WebSockets and static assets, subject to verification of hosting quotas and compatibility.

V12 is an approved design baseline, not a production validation. The current interactive prototype uses software-rendered 3D coordinates and approximate position-based particle constraints. Passive pulling uses attachment separation as a proxy rather than measured physical force. Full two-way force coupling, anatomical hand constraints, complete fabric/stick/player collision and self-collision, reliable self-crossing, continuous adaptive mapping, real multiplayer and browser/device QA remain pending.

Future Codex phases must preserve the approved V12 mechanics unless the user explicitly approves a revision. Implement and test the physics before treating visual polish or multiplayer as complete.
