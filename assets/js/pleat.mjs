// Morphē. A folded sheet of curves, independent of the atomic coordinates.
// Positions in a periodic 3D curve are used only for the identity artwork.
const tau = 2 * Math.PI;
const { cos, sin } = Math;

// A three-lobed torus knot. The signed coordinate f (-1 to 1) opens
// the centre line into a sheet that twists twice around its path.
function orbit(t, view, f) {
  const phase = 3 * t + .18;
  const twist = 2 * t + .78 * sin(phase) + .34 * f;
  const width = (.8 + .21 * cos(4 * t + .1)) * f;
  const r = 2.08 + 1.07 * cos(phase) + width * cos(twist);
  const x = r * cos(2 * t), y = r * sin(2 * t), z = 1.36 * sin(3 * t) + width * sin(twist);
  const a = .37 + view, b = .49 - view / 2, c = .035;
  const h = x * cos(a) + z * sin(a);
  const d = z * cos(a) - x * sin(a);
  const v = y * cos(b) + d * sin(b);
  return [h * cos(c) - v * sin(c), v * cos(c) + h * sin(c), d * cos(b) - y * sin(b)];
}

function section(t, view) {
  const [, , z] = orbit(t, view, 0);
  return { z, t, view };
}

function strand(p, f) {
  const [x, y] = orbit(p.t, p.view, f);
  return [x, y];
}

// Interpolate light along the folds rather than filling each segment uniformly.
function pigment(t, f, z, filament) {
  const blue = .5 + .5 * sin(2 * t + .88);
  const highlight = Math.cos(6.6 * f + 2 * t - .2);
  const light = 55 - 13 * f + 13 * sin(3 * t + 1.3) - z * 4 + highlight * 12;
  return 'hsl(' + (167 + blue * 45) + ' ' + (64 + blue * 6) + '% ' +
    (filament ? light - 13 : light + 8) + '% / ' + (filament ? .84 : .58) + ')';
}

export function weave(canvas, view = -.23, count = 36) {
  const ctx = canvas.getContext('2d');
  const m = canvas.width / 9.1;
  ctx.setTransform(m, 0, 0, m, canvas.width * .468, canvas.height * .541);
  ctx.clearRect(-10, -10, 20, 20);
  const panels = Array.from({ length: 36 }, (_, i) => {
    const t = tau * i / 36;
    const points = Array.from({ length: 13 }, (_, j) => section(t + tau * j / 432, view));
    return { t, points, z: points[6].z };
  }).sort((a, b) => a.z - b.z);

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
