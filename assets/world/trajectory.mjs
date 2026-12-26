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
    // Once the ball is clear, look through the occluder to the floor
    // behind it. Keep the original path underneath the ribs throughout.
    const reveal = Math.min(1, Math.max(0, (x - .224 - radius) / .07));
    if (reveal) {
      const [impact] = points[bounce];
      ctx.save();
      ctx.globalAlpha = reveal;
      ctx.beginPath();
      ctx.ellipse(impact, ground, radius * 1.21, radius * .27, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffffd8';
      ctx.fill();
      ctx.lineWidth = .007;
      ctx.strokeStyle = actual;
      ctx.stroke();
      ctx.restore();
    }
    ctx.globalAlpha = 1 - reveal * .76;
    ctx.drawImage(screen, -.27, .157, .54, .81);
    ctx.globalAlpha = 1;
    if (frame < cutoff) return null;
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
  const bounce = paths.soft.findIndex(([,y], i, path) =>
    i > cutoff && y >= path[i - 1][1] && y > path[i + 1][1]);
  const emergence = paths.soft.findIndex(([x, y], i) =>
    x > .224 + radius && Math.abs(y - paths.normal[i][1]) > radius);
  // Both floor keys show exactly the same instant, including the part
  // behind the pillar. Their axes and the predicted trajectory are shared.
  function outcome(floor) {
    const frame = Math.round(hz * .9);
    const ns = 'http://www.w3.org/2000/svg';
    function node(name, attrs) {
      const el = document.createElementNS(ns, name);
      for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
      return el;
    }
    const icon = node('svg', { viewBox: '0 0 134 66', 'aria-hidden': true, class: 'outcome' });
    const point = ([x, y]) => [89 + x * 92, y * 92 - 14].map(v => v.toFixed(2));
    const curve = (path, start, stroke, dash) => node('path', {
      d: 'M' + path.slice(start, frame + 1).map(point).join('L'),
      fill: 'none', stroke, 'stroke-width': dash ? 1.8 : 2.25,
      'stroke-linecap': 'round', 'stroke-dasharray': dash ? '3 4' : 'none',
    });
    const dot = (path, target) => {
      const [cx,cy] = point(path[frame]);
      return node('circle', { cx, cy, r: target ? 8 : 5.8, fill: target ? 'none' : '#e35532',
        stroke: target ? ink : 'none', 'stroke-width': 1.85, 'stroke-dasharray': '3 2' });
    };
    icon.append(curve(paths[floor], 0, actual), curve(predicted, cutoff, ink, true),
      dot(paths[floor], false), dot(predicted, true));
    return icon;
  }

  function locate(key, frame, floor) {
    // Move the legend alongside the matching objects once they separate.
    const active = floor === 'soft' && frame >= emergence && frame <= Math.round(hz * 1.08);
    key.classList.toggle('at-ball', active);
    if (!active) return;
    const [x, y] = predicted[frame];
    key.style.setProperty('--x', (50 + x / width * 100).toFixed(2) + '%');
    key.style.setProperty('--ring', (100 * (y - radius - .034)).toFixed(2) + '%');
    key.style.setProperty('--ball', (100 * (paths.soft[frame][1] + radius + .022)).toFixed(2) + '%');
  }
  return { draw, hz, cutoff, emergence, outcome, locate, last: predicted.length - 1 };
}
