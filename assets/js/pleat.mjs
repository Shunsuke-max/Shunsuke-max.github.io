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

function pigment(t, f, opacity) {
  const blue = .5 + .5 * sin(2 * t + .88);
  const shimmer = cos(8 * f + 2 * t) * .052;
  const l = 56 - 16 * f + 12 * sin(3 * t + 1.3) + shimmer * 100;
  return 'hsl(' + (168 + blue * 52) + ' 80% ' + l + '% / ' + opacity + ')';
}

export function weave(canvas, view = 0, steps = 58) {
  const ctx = canvas.getContext('2d');
  const m = canvas.width / 8.1;
  ctx.setTransform(m, 0, 0, m, canvas.width * .455, canvas.height * .493);
  ctx.clearRect(-10, -10, 20, 20);
  const panels = Array.from({length: 24}, (_, i) => {
    const t = tau * i / 24;
    const points = Array.from({length: 19}, (_, j) => section(t + tau * j / 432, view));
    return { t, points, z: points[9].z };
  }).sort((a,b) => a.z - b.z);

  for (const { t, points, z } of panels) {
    const first = points[0], last = points.at(-1);
    const glass = ctx.createLinearGradient(...strand(points[9], -1), ...strand(points[9], 1));
    for (let i = 0; i <= 12; i++) {
      const f = i / 6 - 1;
      glass.addColorStop(i / 12, pigment(t + tau / 48, f, .21 + .17 * cos(6 * f + t)));
    }
    const line = (f, reverse) => {
      for (let j = 0; j < points.length; j++) {
        ctx.lineTo(...strand(points[reverse ? points.length - 1 - j : j], f));
      }
    };
    ctx.beginPath();
    line(-1);
    line(1, true);
    ctx.closePath();
    ctx.fillStyle = 'rgba(248,255,255,.51)';
    ctx.fill();
    ctx.fillStyle = glass;
    ctx.fill();
    for (let i = 0; i < steps; i++) {
      const f = 2 * i / (steps - 1) - 1;
      const grad = ctx.createLinearGradient(first.x, first.y, last.x, last.y);
      const alpha = .48 + .22 * f + .12 * sin(i * 3.1) + .05 * z;
      grad.addColorStop(0, pigment(t, f, alpha));
      grad.addColorStop(1, pigment(t + tau / 24, f, alpha));
      ctx.strokeStyle = i % 7 === 3 ? 'rgba(255,255,255,.79)' : grad;
      ctx.lineWidth = (i === 0 || i === steps - 1 ? 1.55 : .82) / 106;
      ctx.beginPath();
      line(f);
      ctx.stroke();
    }
  }
}
