# Characterverse

A separate page from Colorverse. The illustrated character performs on a color field. Colorverse keeps its geometric modes and does not load this picture.

There is no build step. The page uses the p5.js 2.4.0 and p5.sound 0.4.2 copies in `../vendor/`. Place the original artwork at `assets/Nexivixen.png`. Until that file is there, the field still runs and shows a short note.

## Setup

This page lives in the Colorverse folder, at `colorverse/characterverse/`. It uses ES modules, so it needs to be served over HTTP. From the `colorverse` folder:

```
python3 -m http.server 8080
```

Then open `http://localhost:8080/characterverse/`.

With MAMP, the same folder is `http://localhost:8888/portfolio_update_2026/colorverse/characterverse/`.

## Controls

The artwork fills the window. **Controls** opens the panel. Escape closes it. The panel stays closed on a first visit.

| Action | Key | Panel |
| --- | --- | --- |
| Pause or resume | Space | Pause |
| New seed | R | Regenerate |
| Clear the field | C | Clear |
| Save a PNG | S | Export |
| Sound on or off | M | Ambient, Rhythmic, or Experimental |
| Hold or fade the trails | / | Trails |
| Open or close the panel | ? | Controls |
| Close the panel | Escape | Close |

Click adds a character in front and plays one note once sound is on. Drag a character to move them. Drag empty space to pull the group. Shift-click brings one forward. The field keeps moving when the pointer is still.

Movement is Drift, Bounce, Sway, Orbit, or Gather. Feet are the anchor. The picture keeps its colors, transparency, and proportions, and it is drawn without smoothing. A later cut into aligned layers is described in `assets/CHARACTER_RIG.md`. Limb animation is not in this version.

Palette keys are 1 Turquoise, 2 Mineral, 3 Dusk, 4 Ember.

## Composition

The address bar stores the seed and the settings. **Copy** copies that link. Paste a seed number, or a full link, into Seed and press Apply.

| Parameter | Meaning |
| --- | --- |
| `seed` | Integer, up to 9 digits |
| `behavior` | `drift`, `bounce`, `sway`, `orbit`, or `gather` |
| `characters` | 1–12 |
| `cscale` | Character scale, 0.40–1.25 |
| `motion` | Motion intensity, 0–1 |
| `music` | Musical interaction, 0–1, used only after sound is on |
| `palette` | `turquoise`, `mineral`, `dusk`, or `ember` |
| `speed` | 0.20–2. 0.35 when the browser asks for reduced motion and the link has no speed |
| `trail` | 0 fades, 1 holds |
| `volume` | 0–1, used only after sound is on |
| `tone` | `rhythmic` or `experimental`. Ambient is the default and is left off the link |
| `embed` | `1` hides the Colorverse and Portfolio links and keeps the panel closed |
| `return` | Relative path for the Portfolio link. Absolute and script URLs are ignored |

Sound stays off until a mode is chosen. It uses soft keys, mallet, bass, and percussion on the musical clock. Sway changes the bass tone, bounce lines up with the mallet, and overlap adds a quiet delayed harmony. A new note is not fired on every frame.

## Structure

```
index.html                 page and panel
css/characterverse.css     panel and field styling
assets/Nexivixen.png       illustrated character, added locally
assets/CHARACTER_RIG.md    how a later rig would split that picture
js/main.js                 boot and library check
js/sketch.js               canvas, sprite load, draw loop
js/field.js                agents, trail, and the still frame used for export
js/character.js            sprite layers and whole-body motion
js/interaction.js          pointer and keyboard
js/guide.js                panel
js/seed.js                 seed and address parameters
js/export.js               high-resolution PNG
js/sound.js                soft keys, mallet, bass, percussion
js/audio.js                library check
js/state.js                settings
js/palettes.js             turquoise, mineral, dusk, ember
js/animation.js            ground, trail fade, resize
```

The p5 libraries stay with Colorverse and are loaded from `../vendor/`.
