// Replay the experiment recorded by experiments/world/train.py. Both runs
// share the same observation and the same fixed, open-loop prediction.
const ground = .837;
const width = 16 / 9;
const scale = width / 3; // 3 m across, measured in units of picture height
const actual = '#c34723';
const ink = '#103947';

async function loadImage(name) {
  const img = new Image();
  img.src = new URL(name, import.meta.url);
  await img.decode();
  return img;
}

function shadow(ctx, x, y, w, h, opacity) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(w, h);
  const shade = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  shade.addColorStop(0, 'rgba(8,38,39,' + opacity + ')');
  shade.addColorStop(.42, 'rgba(8,38,39,' + opacity * .5 + ')');
  shade.addColorStop(1, 'rgba(8,38,39,0)');
  ctx.fillStyle = shade;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

function path(ctx, points, begin, end, dashed = false) {
  ctx.save();
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = begin; i <= end; i++) ctx.lineTo(...points[i]);
  if (dashed) ctx.setLineDash([.018, .018]);
  ctx.lineWidth = .013;
  ctx.strokeStyle = '#ffffffca';
  ctx.stroke();
  ctx.lineWidth = .006;
  ctx.strokeStyle = dashed ? ink : actual;
  ctx.stroke();
  ctx.restore();
}

function target(ctx, [x, y], radius) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, 2 * Math.PI);
  ctx.fillStyle = '#ffffff20';
  ctx.fill();
  ctx.strokeStyle = 'white';
  ctx.lineWidth = .012;
  ctx.stroke();
  ctx.strokeStyle = ink;
  ctx.lineWidth = .006;
  ctx.setLineDash([.019, .012]);
  ctx.stroke();
  ctx.restore();
}

const project = ([x, z]) => [x * scale, ground - z * scale * Math.cos(Math.PI / 18)];

export async function recorder(canvas) {
  const [data, sphere, screen] = await Promise.all([
    fetch(new URL('runs.json', import.meta.url)).then(r => r.json()),
    loadImage('ball.webp'), loadImage('screen.webp'),
  ]);
  const { observed, cutoff, forecast, normal, soft, hz } = data;
  const radius = data.radius * scale;
  const predicted = observed.concat(forecast).map(project);
  const paths = { normal: observed.concat(normal).map(project), soft: observed.concat(soft).map(project) };
  const ctx = canvas.getContext('2d', { alpha: false });
  ctx.setTransform(canvas.height, 0, 0, canvas.height, canvas.width / 2, 0);
  const wash = ctx.createLinearGradient(-.78, .8, .59, -.12);
  wash.addColorStop(0, '#f4f4eb');
  wash.addColorStop(.52, '#deece9');
  wash.addColorStop(1, '#bad7d5');

  function draw(frame, floor) {
    const points = paths[floor];
    const [x, y] = points[frame];
    ctx.fillStyle = wash;
    ctx.fillRect(-1, 0, 2, 1);
    shadow(ctx, .14, .866, .61, .086, .17);
    shadow(ctx, 0, .878, .31, .07, .44);
    shadow(ctx, 0, .88, .248, .052, .68);
    const drop = ground - y - radius;
    shadow(ctx, x + drop * .18, ground, .102 + drop * .13, .023 + drop * .046, .56 / (1 + drop * 14));
    path(ctx, points, 0, frame);
    const r = radius * .35 / .34;
    ctx.drawImage(sphere, x - r, y - r, 2 * r, 2 * r);
    ctx.drawImage(screen, -.27, .157, .54, .81);
    if (frame < cutoff) return null;
    // Reveal the simulator's hidden path only after the ball emerges.
    // The model never receives any of this trajectory.
    if (x > .224 + radius) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(-.225, 0, .45, 1);
      ctx.clip();
      path(ctx, points, cutoff, frame);
      ctx.restore();
    }
    ctx.save();
    ctx.beginPath();
    ctx.rect(-1, 0, 2, 1);
    ctx.moveTo(predicted[frame][0] + radius, predicted[frame][1]);
    ctx.arc(...predicted[frame], radius, 0, 2 * Math.PI);
    ctx.clip('evenodd');
    path(ctx, predicted, cutoff, predicted.length - 1, true);
    ctx.restore();
    target(ctx, predicted[frame], radius + .009);
    // Describe the same visual relationship that is visible on screen.
    const gap = y - predicted[frame][1];
    if (Math.abs(gap) < radius * .25) return 'aligned';
    return gap > 0 ? 'below' : 'above';
  }
  // The recorded runs share the same approach. Only a rebound can
  // reveal a change of floor, and the pillar initially hides the ball.
  const emergence = paths.soft.findIndex(([x, y], i) =>
    x > .224 + radius && Math.abs(y - paths.normal[i][1]) > radius);
  return { draw, hz, cutoff, emergence, last: predicted.length - 1 };
}
