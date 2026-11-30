// Shape vocabulary transcribed from legacy/colorfields_LW_slideB.js.
// Anchors are composed on a 1440×1080 stage and mapped onto the live canvas.

const STAGE_W = 1440;
const STAGE_H = 1080;
let strokeScale = 1;

export function setStrokeScale(value) {
  strokeScale = value > 0 ? value : 1;
}

function clamp(value) {
  return Math.max(0, Math.min(255, value));
}

function mix(ctx, r, g, b) {
  const raw = [clamp(r), clamp(g), clamp(b)];
  if (ctx.mode === 'legacy' || ctx.palette.id === 'turquoise') return raw;
  const tint = ctx.palette.tint;
  return raw.map((channel, index) => clamp(channel * 0.55 + tint[index] * 0.45));
}

function styled(ctx, stroke, fill, draw) {
  const p = ctx.p;
  p.push();
  p.strokeWeight(strokeScale);
  p.stroke(stroke[0], stroke[1], stroke[2]);
  p.fill(fill[0], fill[1], fill[2]);
  draw();
  p.pop();
}

function slab(ctx, x, y, w, h, radius) {
  const { p, m } = ctx;
  p.rect(m.x(x), m.y(y), m.x(w), m.y(h), m.u(radius));
}

function oval(ctx, x, y, w, h) {
  const { p, m } = ctx;
  p.ellipse(m.x(x), m.y(y), m.x(w), m.y(h));
}

// The original file contained two `if (key == 'd')` blocks. Together they are D.
// E keeps only the second pair, which the original always drew with D.
function drawDee(ctx, outerPair) {
  const { mx, my, cx, cy } = ctx;
  styled(ctx, mix(ctx, cy, 10, 80), mix(ctx, cx, 80, cy), () => {
    if (outerPair) {
      slab(ctx, mx, 40, mx, mx, 1000);
      slab(ctx, 1100, 500, my, my, 1000);
    }
    slab(ctx, 200, 400, my, my, mx);
    slab(ctx, 100, 400, mx, my, mx);
  });
}

export const motifs = [
  {
    key: 'l',
    legacy: true,
    label: 'Mirrored slabs',
    draw(ctx) {
      const { mx, my, cx } = ctx;
      styled(ctx, mix(ctx, 160, 160, 160), mix(ctx, 17, 154, cx), () => {
        slab(ctx, 40, 40, mx, my, 600);
        slab(ctx, 800, 40, mx, my, 600);
      });
    },
  },
  {
    key: 'a',
    legacy: true,
    label: 'Paired ellipses',
    draw(ctx) {
      const { mx, my, cy } = ctx;
      styled(ctx, mix(ctx, 160, 160, 160), mix(ctx, 17, 180, cy), () => {
        oval(ctx, 200, 700, my, mx);
        oval(ctx, 1100, 700, my, mx);
      });
    },
  },
  {
    key: 's',
    legacy: true,
    label: 'Offset circles',
    draw(ctx) {
      const { mx, my, cx, cy } = ctx;
      styled(ctx, mix(ctx, 160, 160, 160), mix(ctx, cx, 180, cy), () => {
        oval(ctx, 200, 750, mx, mx);
        oval(ctx, 1100, 750, my, my);
      });
    },
  },
  {
    key: 'd',
    legacy: true,
    label: 'Rounded blocks',
    draw(ctx) {
      drawDee(ctx, true);
    },
  },
  {
    key: 'e',
    legacy: false,
    label: 'Inner blocks',
    draw(ctx) {
      drawDee(ctx, false);
    },
  },
  {
    key: 'f',
    legacy: true,
    label: 'Low rounds',
    draw(ctx) {
      const { mx, my, cx, cy } = ctx;
      styled(ctx, mix(ctx, cy, 10, 80), mix(ctx, cx, 145, cy), () => {
        slab(ctx, 200, 550, my, my, 400);
        slab(ctx, 1100, 550, mx, mx, 400);
      });
    },
  },
  {
    key: 'g',
    legacy: true,
    label: 'Wide bars',
    draw(ctx) {
      const { mx, my, cx, cy } = ctx;
      styled(ctx, mix(ctx, cy, 10, 80), mix(ctx, 120, 135, cx), () => {
        slab(ctx, mx, 300, mx, my, my);
        slab(ctx, 1100, 300, mx, my, my);
      });
    },
  },
  {
    key: 'h',
    legacy: true,
    label: 'Tall rounds',
    draw(ctx) {
      const { mx, my, cx, cy } = ctx;
      styled(ctx, mix(ctx, cy, 10, cx), mix(ctx, 120, cy, cx), () => {
        slab(ctx, my, 350, mx, my, 800);
        slab(ctx, mx, 350, mx, my, mx);
      });
    },
  },
  {
    key: 'j',
    legacy: true,
    label: 'Crossing fields',
    draw(ctx) {
      const { mx, my, cx, cy } = ctx;
      styled(ctx, mix(ctx, cy, 10, 80), mix(ctx, 120, 8, cx), () => {
        slab(ctx, mx, my, my, 500, 600);
        slab(ctx, my, 350, mx, my, 600);
      });
    },
  },
];

// Same marks as the letter keys: stage units, a one-pixel stroke, opaque fill.
const recipes = [
  { kind: 'slab', w: (m) => m.mx, h: (m) => m.my, r: () => 600, stroke: () => [160, 160, 160], fill: (m) => [17, 154, m.cx] },
  { kind: 'oval', w: (m) => m.my, h: (m) => m.mx, r: () => 0, stroke: () => [160, 160, 160], fill: (m) => [17, 180, m.cy] },
  { kind: 'oval', w: (m) => m.mx, h: (m) => m.mx, r: () => 0, stroke: () => [160, 160, 160], fill: (m) => [m.cx, 180, m.cy] },
  { kind: 'oval', w: (m) => m.my, h: (m) => m.my, r: () => 0, stroke: () => [160, 160, 160], fill: (m) => [m.cx, 180, m.cy] },
  { kind: 'slab', w: (m) => m.mx, h: (m) => m.mx, r: () => 1000, stroke: (m) => [m.cy, 10, 80], fill: (m) => [m.cx, 80, m.cy] },
  { kind: 'slab', w: (m) => m.my, h: (m) => m.my, r: (m) => m.mx, stroke: (m) => [m.cy, 10, 80], fill: (m) => [m.cx, 80, m.cy] },
  { kind: 'slab', w: (m) => m.my, h: (m) => m.my, r: () => 400, stroke: (m) => [m.cy, 10, 80], fill: (m) => [m.cx, 145, m.cy] },
  { kind: 'slab', w: (m) => m.mx, h: (m) => m.my, r: (m) => m.my, stroke: (m) => [m.cy, 10, 80], fill: (m) => [120, 135, m.cx] },
  { kind: 'slab', w: (m) => m.mx, h: (m) => m.my, r: () => 800, stroke: (m) => [m.cy, 10, m.cx], fill: (m) => [120, m.cy, m.cx] },
  { kind: 'slab', w: (m) => m.my, h: () => 500, r: () => 600, stroke: (m) => [m.cy, 10, 80], fill: (m) => [120, 8, m.cx] },
];

function stageMap(p) {
  const sx = p.width / STAGE_W;
  const sy = p.height / STAGE_H;
  return {
    x: (value) => value * sx,
    y: (value) => value * sy,
    u: (value) => value * Math.min(sx, sy),
  };
}

export function paintAgent(p, mode, palette, pointer, agent, colorOffset = 0) {
  const recipe = recipes[agent.recipe % recipes.length];
  const measured = {
    mx: pointer.nx * STAGE_W,
    my: pointer.ny * STAGE_H,
    cx: pointer.nx * 255,
    cy: pointer.ny * 255,
  };
  const scale = agent.scale || 1;
  const sw = recipe.w(measured) * scale;
  const sh = recipe.h(measured) * scale;
  if (sw < 1 && sh < 1) return;

  const map = stageMap(p);
  const ctx = { p, mode, palette };
  const stroke = mix(ctx, ...recipe.stroke(measured));
  const fill = mix(ctx, ...recipe.fill(measured).map((channel) => clamp(channel + colorOffset)));
  const radius = Math.max(0, recipe.r(measured) * scale);

  const drawAt = (x, y) => {
    styled(ctx, stroke, fill, () => {
      if (recipe.kind === 'oval') {
        p.ellipse(x, y, map.x(sw), map.y(sh));
        return;
      }
      p.rectMode(p.CENTER);
      p.rect(x, y, map.x(sw), map.y(sh), map.u(radius));
      p.rectMode(p.CORNER);
    });
  };

  drawAt(agent.nx * p.width, agent.ny * p.height);
  if (agent.mirror) drawAt(p.width - agent.nx * p.width, agent.ny * p.height);
}

export function keysForMode(mode) {
  return motifs.filter((motif) => mode !== 'legacy' || motif.legacy).map((motif) => motif.key);
}

export function makeContext(p, mode, palette, pointer) {
  const sx = p.width / STAGE_W;
  const sy = p.height / STAGE_H;
  const su = Math.min(sx, sy);
  return {
    p,
    mode,
    palette,
    mx: pointer.nx * STAGE_W,
    my: pointer.ny * STAGE_H,
    cx: pointer.nx * 255,
    cy: pointer.ny * 255,
    m: {
      x: (value) => value * sx,
      y: (value) => value * sy,
      u: (value) => value * su,
    },
  };
}

function drawDust(ctx) {
  const { p, m, mx, my, cx, cy, mode, palette } = ctx;
  p.push();
  p.noFill();
  if (mode === 'legacy') {
    p.stroke(clamp(cx), 255, 45, clamp(cy));
    p.strokeWeight(0.12);
    p.rect(p.random(p.width), p.random(p.height), m.x(mx), m.y(my));
    p.pop();
    return;
  }
  p.stroke(palette.dust[0], palette.dust[1], palette.dust[2], 34);
  p.strokeWeight(0.7);
  p.rect(p.random(p.width), p.random(p.height), m.x(mx) * 0.22, m.y(my) * 0.22, m.u(36));
  p.pop();
}

export function paintMotif(p, mode, palette, pointer, key) {
  const motif = motifs.find((item) => item.key === key);
  if (!motif || (mode === 'legacy' && !motif.legacy)) return;
  p.rectMode(p.CORNER);
  p.ellipseMode(p.CENTER);
  motif.draw(makeContext(p, mode, palette, pointer));
}

export function drawField(ctx, keys) {
  const active = new Set(keys);
  for (const motif of motifs) {
    if (!active.has(motif.key)) continue;
    if (ctx.mode === 'legacy' && !motif.legacy) continue;
    motif.draw(ctx);
  }
  drawDust(ctx);
}
