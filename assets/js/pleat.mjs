// Morphē. A folded sheet of curves, independent of the atomic coordinates.
// Positions in a periodic 3D curve are used only for the identity artwork.
const tau = 2 * Math.PI;
const { cos, sin } = Math;

function orbit(t, view) {
  const r = 2.08 + 1.01 * cos(3 * t + .18);
  const x = r * cos(2 * t), y = r * sin(2 * t), z = 1.26 * sin(3 * t);
  const a = .37 + view, b = .49 - view / 2, c = -.64;
  const h = x * cos(a) + z * sin(a);
  const d = z * cos(a) - x * sin(a);
  const v = y * cos(b) + d * sin(b);
  return [h * cos(c) - v * sin(c), v * cos(c) + h * sin(c), d * cos(b) - y * sin(b)];
}

function section(t, view) {
  const [x, y, z] = orbit(t, view);
  const [u, v, w] = orbit(t + .0001, view);
  const dx = u - x, dy = v - y, dz = w - z;
  const len = Math.hypot(dx, dy), tilt = dz / Math.hypot(dx, dy, dz);
  const a = 2 * t + 1.05 * sin(3 * t) + 1.36 - view * 2;
  const spread = .71 + .24 * sin(3 * t - .72);
  return { x, y, z, nx: -dy / len, ny: dx / len, tilt, a, spread };
}

function strand(p, f) {
  const angle = p.a + .42 * f;
  const h = f * p.spread * cos(angle);
  const d = f * p.spread * sin(angle) * p.tilt;
  return [p.x + p.nx * h + p.ny * d, p.y + p.ny * h - p.nx * d];
}

// Interpolate light along the folds rather than filling each segment uniformly.
function pigment(t, f, z, filament) {
  const blue = .5 + .5 * sin(2 * t + .88);
  const highlight = Math.cos(6.6 * f + 2 * t - .2);
  const light = 53 - 14 * f + 13 * sin(3 * t + 1.3) - z * 3 + highlight * 10;
  return 'hsl(' + (169 + blue * 44) + ' ' + (56 + blue * 12) + '% ' +
    (filament ? light - 13 : light + 8) + '% / ' + (filament ? .76 : .52) + ')';
}

export function weave(canvas, view = 0, count = 36) {
  const ctx = canvas.getContext('2d');
  const m = canvas.width / 8.5;
  ctx.setTransform(m, 0, 0, m, canvas.width * .474, canvas.height * .5);
  ctx.clearRect(-10, -10, 20, 20);
  const panels = Array.from({ length: 36 }, (_, i) => {
    const t = tau * i / 36;
    const points = Array.from({ length: 13 }, (_, j) => section(t + tau * j / 432, view));
    return { t, points, z: points[6].z };
  }).sort((a,b) => a.z - b.z);

  for (const { t, points } of panels) {
    const first = points[0], last = points.at(-1);
    function color(f, filament) {
      const grad = ctx.createLinearGradient(...strand(first, f), ...strand(last, f));
      grad.addColorStop(0, pigment(t, f, first.z, filament));
      grad.addColorStop(1, pigment(t + tau / 36, f, last.z, filament));
      return grad;
    }
    let edge = points.map(p => strand(p, -1));
    for (let i = 0; i < count; i++) {
      const f = (2 * (i + 1) / count) - 1;
      const next = points.map(p => strand(p, f));
      ctx.beginPath();
      for (const v of edge) ctx.lineTo(...v);
      for (let k = next.length - 1; k >= 0; k--) ctx.lineTo(...next[k]);
      ctx.closePath();
      ctx.fillStyle = color(f, false);
      ctx.fill();
      ctx.beginPath();
      for (const v of next) ctx.lineTo(...v);
      ctx.strokeStyle = i % 5 === 1 ? 'rgba(255,255,255,.95)' : color(f, true);
      ctx.lineWidth = (i === count - 1 ? 1.4 : .79) / 100;
      ctx.stroke();
      edge = next;
    }
  }
}
