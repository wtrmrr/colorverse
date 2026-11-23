// About 0.37/255 per 60fps frame. Half the color is gone in roughly eight seconds,
// so the field keeps a long memory and still lets new marks through.
const VEIL_PER_FRAME = 0.37;

export function paintGround(p, palette) {
  p.background(palette.ground[0], palette.ground[1], palette.ground[2]);
}

export function applyVeil(p, palette, trail = 1) {
  const hold = Math.max(0, Math.min(1, trail));
  if (hold >= 0.985) return;
  const frames = Math.min(Math.max(p.deltaTime || 16.67, 0) / 16.67, 4);
  if (frames === 0) return;
  const fade = (1 - hold) ** 2;
  const alpha = Math.min(22, VEIL_PER_FRAME * 3.2 * fade * frames);
  if (alpha < 0.02) return;
  const ground = palette.ground;
  // Blend in bitmap pixels so the veil covers a retina canvas even if p5's
// transform or composite mode would otherwise leave part of the field untouched.
const context = p.drawingContext;
context.save();
context.setTransform(1, 0, 0, 1, 0, 0);
context.globalCompositeOperation = 'source-over';
context.globalAlpha = alpha / 255;
context.fillStyle = `rgb(${ground[0]}, ${ground[1]}, ${ground[2]})`;
context.fillRect(0, 0, context.canvas.width, context.canvas.height);
context.restore();
}

export function resizeField(p, frame) {
  const nextWidth = frame && frame.width > 1 ? frame.width : p.windowWidth;
  const nextHeight = frame && frame.height > 1 ? frame.height : p.windowHeight;
  if (nextWidth < 2 || nextHeight < 2) return;
  if (nextWidth === p.width && nextHeight === p.height) return;
  const previous = p.get();
  p.resizeCanvas(nextWidth, nextHeight, true);
  p.image(previous, 0, 0, p.width, p.height);
}
