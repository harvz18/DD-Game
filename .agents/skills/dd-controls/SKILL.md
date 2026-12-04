---
name: dd-controls
description: Implement dual hybrid joysticks, facing, adaptive controls, multi-touch and customizable HUD.
---

# dd-controls

Read V12 controls.

Camera-relative movement uses deadzone .06, turn threshold .40 adjustable .20–.65; normalize radial input, facing from direction, speed = max(0,(r-threshold)/(1-threshold))*mode speed.

Release retains facing.

Turn stage changes yaw only.

Right touched center forward; map radial r to tilt theta=pi/2*clamp(r/.9,0,1), azimuth from joystick, local vector (sin(theta)*cos(a),sin(theta)*sin(a),cos(theta)); enforce z>=0 in player frame (Y up).

Release holds actual pose, not last rejected command.

Adaptive screen mapping must handle edge-on ambiguity with hysteresis and continuous transitions; no instant reversal or ordinary facing lock.

Use independent pointer IDs and pointer capture; clear on cancel/lost capture/blur/background; separate HUD edit from gameplay.

Default left/right bottom, upper-right jump/run/crouch; 2/3/4 finger presets, drag, 65–130% size, 25–100% opacity, local versioned persistence.

Use safe areas, measured joystick bounds and non-scrolling game surface only.

Desktop WASD, Alt+WASD, arrows, F, Space, Shift, C.

Test center-touch vs release, radial boundaries, simultaneous pointers and facing/stick across 180 degrees; verify all roots stationary during inner-zone turn and stick-only operations.
