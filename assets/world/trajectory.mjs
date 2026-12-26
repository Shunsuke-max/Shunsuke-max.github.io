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

  function draw(frame, floor, compare = false) {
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
    path(ctx, predicted, cutoff, compare ? frame : predicted.length - 1, true);
    ctx.restore();
    target(ctx, predicted[frame], radius + .009);
    const distance = errorAt(frame, floor);
    // Bracket the two centres only on the selected example. The distance
    // is measured in the trajectory data, not in projected screen pixels.
    if (compare && floor === 'soft') {
      const [px, py] = predicted[frame];
      const edge = Math.max(px, x) + radius + .043;
      const mid = (py + y) / 2;
      ctx.save();
      ctx.strokeStyle = ink;
      ctx.lineWidth = .005;
      ctx.beginPath();
      ctx.moveTo(px + radius + .023, py);
      ctx.lineTo(edge + .014, py);
      ctx.moveTo(edge, py);
      ctx.lineTo(edge, y);
      ctx.moveTo(x + radius + .023, y);
      ctx.lineTo(edge + .014, y);
      ctx.stroke();
      ctx.fillStyle = ink;
      ctx.textBaseline = 'middle';
      ctx.font = '500 44px DM, sans-serif';
      ctx.scale(1 / 720, 1 / 720);
      ctx.fillText(distance.toFixed(1) + ' cm', (edge + .035) * 720, mid * 720, 238);
      ctx.restore();
    }
    return distance;
  }
  function errorAt(frame, floor) {
    if (frame < cutoff) return null;
    const [px, pz] = frame === cutoff ? observed[frame] : forecast[frame - cutoff - 1];
    const [ax, az] = frame === cutoff ? observed[frame] : data[floor][frame - cutoff - 1];
    return Math.hypot(px - ax, pz - az) * 100;
  }
  return { draw, errorAt, hz, cutoff, last: predicted.length - 1 };
}
