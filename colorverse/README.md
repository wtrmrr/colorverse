# Colorverse

A full-screen color field. Forms are built from the same rounded rectangles and ellipses as the original letter keys. The field can rest until you draw, or keep moving on its own.

There is no build step. The only libraries are the copies of p5.js 2.4.0 and p5.sound 0.4.2 in `vendor/`. The piece does not load images or other files from an older site. Everything on screen is drawn in the browser. The original sketch is kept, unchanged, in `legacy/`.

## Setup

The page uses ES modules, so it needs to be served over HTTP. Opening `index.html` from the Finder will not run it.

With MAMP, the folder is already on the server:

`http://localhost:8888/portfolio_update_2026/colorverse/`

From this folder, any static server works:

```
python3 -m http.server 8080
```

Then open `http://localhost:8080/`.

## Controls

The artwork fills the window. **Controls** opens the panel. Escape closes it. The panel stays closed on a first visit.

| Action | Key | Panel |
| --- | --- | --- |
| Pause or resume | Space | Pause |
| New seed | R | Regenerate |
| Clear the field | C | Clear |
| Save a PNG | S | Export |
| Sound on or off | M | Ambient, Rhythmic, or Experimental |
| Flow | Z | Flow |
| Recurse | X | Recurse |
| Attract | Q | Attract |
| Oscillate color | V | Oscillate |
| Hold or fade the trail | / | Trail |
| Open or close the panel | ? | Controls |
| Close the panel | Escape | Close |

Letter keys stamp a shape: L, A, K, D, E, F, G, H, J. In Legacy mode the original letters apply, including S for offset circles. Character mode does not stamp letters.

Move to steer. Click to add a form. Drag to draw and pull. Sound stays off until you turn it on.

## Characterverse

Character is a fourth mode on the same field. It keeps the geometric modes and draws `assets/Nexivixen.png` instead of the letter shapes. The picture stays whole: original colors, transparent ground, and the pixel edge. Feet are the anchor. Newly made figures paint in front. Shift-click brings one forward. Drag a figure to move it, or drag empty space to pull the group.

The movement buttons are Drift, Bounce, Sway, Orbit, and Gather. Characters, movement, and trails reuse the density, speed, and trail controls. Scale, motion intensity, and musical interaction are their own sliders. Sound is still Ambient, Rhythmic, or Experimental, with soft keys, mallet, bass, and percussion following the musical clock. The drone bed stays on the geometric modes.

A later cut of the picture into aligned layers is described in `assets/CHARACTER_RIG.md`. Limb animation is not in this version.

| Parameter | Meaning |
| --- | --- |
| `conduct=character` | Characterverse |
| `behavior` | `drift`, `bounce`, `sway`, `orbit`, or `gather` |
| `characters` | 1–12 |
| `cscale` | Character scale, 0.40–1.25 |
| `motion` | Motion intensity, 0–1 |
| `music` | Musical interaction, 0–1, used only after sound is on |

Palette keys are 1 Turquoise, 2 Mineral, 3 Dusk, 4 Ember. Legacy always uses the original turquoise.

## Composition

The address bar stores the seed and the settings. **Copy** copies that link. Paste a seed number, or a full link, into Seed and press Apply.

A number rebuilds the field and keeps the current settings. A link restores the mode, palette, algorithms, density, speed, trail, volume, and sound setting. Sound stays off until you enable it again.

| Parameter | Meaning |
| --- | --- |
| `seed` | Integer, up to 9 digits |
| `conduct` | `autonomous`, `manual`, `character`, or `legacy` |
| `palette` | `turquoise`, `mineral`, `dusk`, or `ember` |
| `flow`, `recurse`, `attract`, `oscillate` | `1` on, `0` off |
| `density` | Live forms, 4–24 |
| `speed` | 0.20–2. 0.35 when the browser asks for reduced motion and the link has no speed |
| `trail` | 0 fades, 1 holds |
| `volume` | 0–1, used only after sound is on |
| `tone` | `rhythmic` or `experimental`. Ambient is the default and is left off the link |
| `embed` | `1` hides the Portfolio link and keeps the panel closed |
| `return` | Relative path for the Portfolio link. Absolute and script URLs are ignored |

## Embedding

Paths inside the folder are relative, so the folder can move next to the portfolio page.

```html
<iframe src="colorverse/?embed=1" title="Colorverse"></iframe>
```

`?return=../index.html` points Portfolio at a relative page. The default link is already `../index.html`.

## Limits

- Live forms stay between 4 and 24. Recursion and new clicks stop at the density setting.
- Sound uses at most 5 voices, and at most 2 new notes are started in one frame. The audio graph is created only after sound is turned on.
- The canvas uses the device pixel ratio, capped at 2. Resizing waits briefly, then stretches the current field into the new size. The trail buffers are rebuilt to match.
- Export renders one PNG whose longer side is at least 3200 device pixels and at most 4096, then discards that buffer. Legacy mode saves the screen canvas as it is.
- A short WebM recording is not included. It can be added later in `js/export.js` where the browser provides `MediaRecorder`.

## Structure

```
index.html          page, panel, and script tags
css/colorverse.css  panel and field styling
vendor/             p5.js 2.4.0 and p5.sound 0.4.2
legacy/             original sketch, left as it was
js/main.js          boot, library check, embed frame
js/sketch.js        canvas, pixel density, resize, draw loop
js/field.js         forms, trail, and the still frame used for export
js/character.js     character agents, sprite layers, and whole-body motion
js/shapes.js        letter-key geometry
assets/Nexivixen.png  illustrated character used by Characterverse
assets/CHARACTER_RIG.md  how a later rig would split that picture
js/animation.js     ground, trail fade, resize
js/algorithms/      flow, recurse, attract, oscillate
js/interaction.js   pointer and keyboard
js/controls.js      key map
js/guide.js         panel
js/seed.js          seed, address parameters, copy and restore
js/export.js        high-resolution PNG
js/sound.js         voices, drone, and pulses
js/audio.js         library check and the sound controls the panel calls
js/state.js         shared settings, including the form limit
js/palettes.js      turquoise, mineral, dusk, ember
```

If p5 does not load, the page shows a short message and does not draw. If the clipboard or PNG encoder is missing, the piece keeps running and the panel says the action did not complete.
