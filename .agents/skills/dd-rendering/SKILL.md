---
name: dd-rendering
description: Build Three.js/R3F arena, dragon mesh, characters, fixed camera and rendering performance.
---

# dd-rendering

Read V12 and use real WebGL, not Canvas2D projection.

Render shared snapshots with interpolation; no gameplay physics in render loop.

Reuse buffers, materials, typed arrays and geometry; update dynamic tube with stable transported frames along particle centerline, avoid twist discontinuities and NaN.

Show head/tail/pearl, nine readable performers, hands from validated IK, selected marker, shadows and optional facing arrows/hemisphere/particles.

Fixed elevated default, overhead/low selectable, no automatic follow.

Camera sizing must fit mobile landscape and respect safe areas; no changes to input basis without explicit mapping update.

Use low-poly licensed assets, glTF and compressed textures where useful; document licenses.

UI store holds menus/settings, not per-tick transforms.

Profile CPU/GPU, draw calls, memory; quality tiers adjust shadows/render scale, not physical rules.

Target 60fps on capable phones, graceful 30fps rendering without changing simulation.

Test context loss, resize, orientation and disposal; actual devices required before release.
