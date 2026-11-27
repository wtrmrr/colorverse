export const palettes = [
  {
    id: 'turquoise',
    name: 'Turquoise',
    ground: [17, 180, 190],
    tint: [17, 180, 190],
    dust: [210, 255, 90],
  },
  {
    id: 'mineral',
    name: 'Mineral',
    ground: [198, 186, 166],
    tint: [96, 78, 62],
    dust: [122, 96, 64],
  },
  {
    id: 'dusk',
    name: 'Dusk',
    ground: [24, 22, 48],
    tint: [196, 104, 214],
    dust: [126, 214, 255],
  },
  {
    id: 'ember',
    name: 'Ember',
    ground: [78, 24, 20],
    tint: [255, 146, 72],
    dust: [255, 214, 130],
  },
];

export function getPalette(id) {
  return palettes.find((palette) => palette.id === id) || palettes[0];
}

export function resolvePalette(mode, paletteId) {
  if (mode === 'legacy') return palettes[0];
  return getPalette(paletteId);
}

export function cssColor(channels) {
  return `rgb(${channels[0]}, ${channels[1]}, ${channels[2]})`;
}
