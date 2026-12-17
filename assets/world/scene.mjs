// Orthographic Blender renders. The ring has 84 identical ribs, so eight
// sub-steps of a single rib are enough for any angle of roll (4 x 2 atlas).
const size = 720;
const radius = .4205;
const ballSize = .7;
const ringSize = .88;

async function image(name) {
  const result = new Image();
  result.src = new URL(name, import.meta.url);
  await result.decode();
  return result;
}

function surface(width, height, read = false) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext('2d', { willReadFrequently: read });
}

// Units are fractions of frame height. The ball travels on a parallel track
// behind the wheel. A single pose drives the photo, masks and measurement.
export function pose(t) {
  const spread = Math.cos(t * Math.PI);
  const x = -.405 * spread;
  const roll = (x + .405) / (radius * Math.cos(26 * Math.PI / 180));
  const tile = Math.round(roll / (Math.PI * 2) * 84 * 8) % 8;
  return {
    wheel: { x, y: .49, size: ringSize, tile },
    ball: { x: .465 * spread, y: .455, size: ballSize, tile: 0 },
  };
}

function paint(ctx, sprite, { x, y, size: width, tile }) {
  ctx.drawImage(sprite, tile % 4 * size, Math.floor(tile / 4) * size, size, size,
    x - width / 2, y - width / 2, width, width);
}

function shadow(ctx, x, y, rx, ry, opacity) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(rx, ry);
  const fade = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  fade.addColorStop(0, 'rgba(8, 48, 49, ' + opacity + ')');
  fade.addColorStop(.4, 'rgba(8, 48, 49, ' + opacity * .51 + ')');
  fade.addColorStop(1, 'rgba(8, 48, 49, 0)');
  ctx.fillStyle = fade;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

function light(ctx, { wheel, ball }) {
  const wash = ctx.createLinearGradient(-.65, .9, .45, -.18);
  wash.addColorStop(0, '#f0f3ec');
  wash.addColorStop(.6, '#deeae7');
  wash.addColorStop(1, '#c6dcda');
  ctx.fillStyle = wash;
  ctx.fillRect(-1, 0, 2, 1);
  shadow(ctx, ball.x + .126, .778, .54, .108, .22);
  shadow(ctx, ball.x, .789, .235, .048, .55);
  shadow(ctx, ball.x, .79, .092, .019, .7);
  shadow(ctx, wheel.x + .13, .878, .59, .108, .19);
  shadow(ctx, wheel.x, .897, .32, .046, .36);
  shadow(ctx, wheel.x, .904, .136, .017, .82);
}

// Projected area, not a model metric. Count alpha coverage in the ball's
// bounding box before and after removing the foreground silhouette.
function areaMeter(ballImage, wheelImage) {
  const width = 224;
  const ctx = surface(width, width, true);
  const scale = width / ballSize;
  const coverage = () => {
    const { data } = ctx.getImageData(0, 0, width, width);
    let total = 0;
    for (let i = 3; i < data.length; i += 4) total += data[i];
    return total;
  };
  ctx.drawImage(ballImage, 0, 0, width, width);
  const full = coverage();
  const cache = new Map();
  return (t, { ball, wheel }) => {
    if (!cache.has(t)) {
      ctx.setTransform(scale, 0, 0, scale, width / 2 - ball.x * scale, width / 2 - ball.y * scale);
      ctx.globalCompositeOperation = 'copy';
      paint(ctx, ballImage, ball);
      ctx.globalCompositeOperation = 'destination-out';
      paint(ctx, wheelImage, wheel);
      cache.set(t, Math.round(100 * coverage() / full));
    }
    return cache.get(t);
  };
}

function silhouette(sprite, tile, fill) {
  const ctx = surface(size, size);
  ctx.drawImage(sprite, -(tile % 4) * size, -Math.floor(tile / 4) * size);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = fill;
  ctx.fillRect(0, 0, size, size);
  return ctx.canvas;
}

function stripes() {
  const stripe = surface(24, 24);
  stripe.fillStyle = '#e35734';
  stripe.fillRect(0, 0, 24, 24);
  stripe.strokeStyle = '#ffab7f';
  stripe.lineWidth = 3;
  for (let x = -24; x <= 24; x += 24) {
    stripe.moveTo(x, 24);
    stripe.lineTo(x + 24, 0);
  }
  stripe.stroke();
  return stripe.createPattern(stripe.canvas, 'repeat');
}

export async function createScene(scene, mask) {
  const [ballImage, wheelImage] = await Promise.all([image('ball.webp'), image('ring.webp')]);
  const measure = areaMeter(ballImage, wheelImage);
  const photo = scene.getContext('2d', { alpha: false });
  const labels = mask.getContext('2d', { alpha: false });
  for (const ctx of [photo, labels]) {
    const { width, height } = ctx.canvas;
    ctx.setTransform(height, 0, 0, height, width / 2, 0);
  }
  const wheels = [];
  let sphere;
  return (t, view) => {
    const pair = pose(t);
    const { ball, wheel } = pair;
    light(photo, pair);
    paint(photo, ballImage, ball);
    paint(photo, wheelImage, wheel);
    if (view !== 'scene') {
      // Visible instance labels come from the same two alpha mattes, in
      // depth order. The hatch stays continuous across the entire ball.
      sphere ??= silhouette(ballImage, 0, stripes());
      const rim = wheels[wheel.tile] ??= silhouette(wheelImage, wheel.tile, '#08726b');
      labels.fillStyle = '#e8efec';
      labels.fillRect(-1, 0, 2, 1);
      paint(labels, sphere, ball);
      labels.drawImage(rim, wheel.x - ringSize / 2, wheel.y - ringSize / 2, ringSize, ringSize);
    }
    return measure(t, pair);
  };
}
