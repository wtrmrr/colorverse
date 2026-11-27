# Character rig

Characterverse draws one illustrated sprite, `Nexivixen.png`, as a whole body. The file is the original artwork. The sketch does not rebuild the figure from ellipses or rectangles.

The picture is about 412 × 1055 pixels, with a transparent background. The loader measures the opaque pixels: the feet are the lowest solid row, and the center of balance is the vertical center of that solid mass. Those two points are the only pivots the current motion uses.

## What moves today

Every character is one agent. The renderer places the feet, then scales, then rotates around the center of balance. Bounce is a vertical shift of that whole pose. Scale changes are uniform, so the face and the costume keep their proportions.

Under that transform the drawer walks a list of layers. The first version has a single layer, `body`, whose pivot sits on the center of balance and whose local offset and rotation are zero. A later rig can replace that list. Locomotion, layering, and the musical identity stay on the agent.

## Layers to cut later

Cut each part from the same pixel grid as `Nexivixen.png`. Every file should be 412 × 1055 with the part in its original place and everything else transparent. Do not crop the files to the part, or the pivots will drift.

Suggested files, back to front:

| File | Joint | Motion later |
| --- | --- | --- |
| `Nexivixen-hair-back.png` | crown / scalp | slow follow after a turn |
| `Nexivixen-leg-left.png` | hip | step, weight shift |
| `Nexivixen-leg-right.png` | hip | step, weight shift |
| `Nexivixen-body.png` | center of balance | already the root of the pose |
| `Nexivixen-arm-back.png` | shoulder | gesture, swing |
| `Nexivixen-head.png` | neck | turn, nod |
| `Nexivixen-hair-front.png` | crown / scalp | a little later than the head |
| `Nexivixen-arm-front.png` | shoulder | gesture, swing |

Keep the costume, the face, and the textured edge in the source pixels. Do not redraw those shapes in code.

Each layer needs three numbers, in fractions of the bitmap:

- `pivotX`, `pivotY` — the joint, in the same 0–1 space as the current balance point
- `offsetX`, `offsetY` — where that joint sits relative to the body balance point, in fractions of the drawn width and height
- `rotation` — local angle in radians, added after the whole-body sway

The body layer keeps offset `(0, 0)` and uses the balance point as its pivot. A head layer would place its pivot on the neck and set `offsetY` upward. Arms pivot at the shoulders. Legs pivot at the hips. Hair can share the head joint and add a short delay.

## What not to build yet

Do not animate limbs, walk cycles, or face shapes until the whole-body drift, bounce, sway, orbit, and gather have been watched on the real picture. The layer list is the seam. It is not a skeleton.
