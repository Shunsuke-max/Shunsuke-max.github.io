function rotate3(p, a, b, r) {
  let c = Math.cos(a),
    s = Math.sin(a),
    x = p[0] * c + p[2] * s,
    z = p[2] * c - p[0] * s;
  let y = p[1] * Math.cos(b) - z * Math.sin(b),
    d = z * Math.cos(b) + p[1] * Math.sin(b);
  return [x * Math.cos(r) - y * Math.sin(r), y * Math.cos(r) + x * Math.sin(r), d];
}

// The final pose comes from the reference chain. The path to it is illustrative:
// rotate each link from an open curve to the observed direction, keeping its length.
export function createBackbone(coords) {
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const plus = (a, b) => a.map((q, i) => q + b[i]);
  const minus = (a, b) => a.map((q, i) => q - b[i]);
  const times = (a, b) => a.map((q) => q * b);
  const unit = (a) => times(a, 1 / Math.hypot(...a));
  function basis(a) {
    return [
      [-0.94655388, 0.24147621, 0.21383402],
      [0.31180361, 0.51537429, 0.79822794],
      [0.0825485, 0.82223998, -0.56312269],
    ].map((row) => dot(row, a));
  }
  const ends = coords.map((q) => rotate3(basis(q), -0.14, -0.12, -0.19));
  function openPoint(i) {
    let a = i / (coords.length - 1),
      r = 2 * Math.PI * a;
    return [a * 161, 31 * Math.sin(1.18 * r + 0.24) - 15 * a, 6.2 * Math.sin(1.8 * r - 0.7)];
  }
  const bones = ends.slice(1).map((p, i) => {
    const v = minus(p, ends[i]),
      u = unit(minus(openPoint(i + 1), openPoint(i))),
      w = unit(v);
    const length = Math.hypot(...v),
      angle = Math.acos(Math.min(1, Math.max(-1, dot(u, w))));
    return { length, angle, u, w };
  });
  function backbone(t) {
    const path = [[0, 0, 0]];
    for (let i = 0; i < bones.length; i++) {
      const { length, angle, u, w } = bones[i];
      let f = t + 0.165 * Math.sin(Math.PI * t) * Math.sin(0.14 * i - 0.4 + 1.5 * t);
      const d =
        angle < 1e-6
          ? times(w, length)
          : times(
              plus(times(u, Math.sin((1 - f) * angle)), times(w, Math.sin(f * angle))),
              length / Math.sin(angle)
            );
      path.push(plus(path.at(-1), d));
    }
    return path;
  }
  return backbone;
}

export function drawChain(ctx, backbone, t, W, H, a, b) {
  const c = ctx,
    S = Math.min(W, H),
    p = backbone(t).map((x) => rotate3(x, a, b, 0));
  const [x0, y0, z0] = [0, 1, 2].map((k) => Math.min(...p.map((x) => x[k])));
  const [x1, y1, z1] = [0, 1, 2].map((k) => Math.max(...p.map((x) => x[k])));
  const sx = (x0 + x1) / 2,
    sy = (y0 + y1) / 2,
    sz = (z0 + z1) / 2;
  const scale = Math.min((0.92 * W) / (x1 - x0 + 6), (0.86 * H - 28) / (y1 - y0 + 6), W / 32);
  const R = Math.min(1.51 * scale, S * 0.041),
    hot = [7, 45];
  const points = p.map(([x, y, z], i) => ({
    x: W / 2 + (x - sx) * scale,
    y: H * 0.465 + (y - sy) * scale,
    z: (z - sz) * scale,
    d: 0.5 + (z - sz) / Math.max(1, z1 - z0),
    hot: hot.includes(i),
    i,
  }));

  const wash = c.createRadialGradient(W * 0.5, H * 0.47, 4, W * 0.5, H * 0.47, Math.min(W, H) * 0.46);
  wash.addColorStop(0, 'rgba(126,224,202,.18)');
  wash.addColorStop(1, 'rgba(141,232,217,0)');
  c.fillStyle = wash;
  c.fillRect(0, 0, W, H);
  let cmds = [];
  for (let i = 1; i < points.length; i++) {
    const p1 = points[i - 1],
      p2 = points[i];
    cmds.push({
      d: Math.min(p1.d, p2.d) - 0.008,
      draw: () => {
        const dx = p2.x - p1.x,
          dy = p2.y - p1.y,
          L = Math.hypot(dx, dy) || 1,
          nx = dy / L,
          ny = -dx / L,
          width = R * (0.42 + 0.13 * p1.d),
          mx = (p1.x + p2.x) / 2,
          my = (p1.y + p2.y) / 2;
        c.lineCap = 'round';
        c.globalAlpha = 0.58 + p1.d * 0.38;
        c.beginPath();
        c.moveTo(p1.x, p1.y);
        c.lineTo(p2.x, p2.y);
        c.lineWidth = 2 * width;
        let g = c.createLinearGradient(
          mx - nx * width,
          my - ny * width,
          mx + nx * width,
          my + ny * width
        );
        g.addColorStop(0, '#17636a');
        g.addColorStop(0.2, '#248b8a');
        g.addColorStop(0.53, '#81dccc');
        g.addColorStop(0.72, '#d2fff0');
        g.addColorStop(1, '#45928d');
        c.strokeStyle = g;
        c.stroke();
        c.globalAlpha = 1;
      },
    });
  }
  function bead(pt) {
    const { x, y, d, hot: mark } = pt,
      r = mark ? Math.max(Math.min(8, S * 0.026), R * 1.28) : R * (0.89 + 0.18 * d);
    c.save();
    c.translate(x, y);
    c.beginPath();
    c.arc(0, 0, r, 0, Math.PI * 2);
    let g = c.createRadialGradient(-0.4 * r, -0.55 * r, 0.01 * r, -0.08 * r, -0.12 * r, r * 1.21);
    let colors = mark
      ? ['#fffbe0', '#ffc19d', '#ff8060', '#e9462b', '#b63018', '#ff957f', '#ffe0d7']
      : ['#f7fffe', '#c9fff8', '#71e1d5', '#1eb8af', '#04676f', '#3cbab6', '#c6fff5'];
    for (let i = 0; i < colors.length; i++)
      g.addColorStop([0, 0.09, 0.28, 0.48, 0.73, 0.87, 1][i], colors[i]);
    c.fillStyle = g;
    c.fill();
    c.strokeStyle = mark ? 'rgba(159,57,32,.47)' : 'rgba(16,92,95,.42)';
    c.lineWidth = Math.max(0.34, r * 0.022);
    c.stroke();
    c.clip();
    c.beginPath();
    c.ellipse(-r * 0.37, -r * 0.59, r * 0.39, r * 0.14, -0.48, 0, 2 * Math.PI);
    c.fillStyle = 'rgba(255,255,255,.66)';
    c.fill();
    c.beginPath();
    c.ellipse(0.25 * r, 0.72 * r, 0.59 * r, 0.14, -0.33, 0, 2 * Math.PI);
    c.fillStyle = 'rgba(255,255,255,.26)';
    c.fill();
    if (!mark) {
      c.fillStyle = 'rgba(234,254,248,' + 0.58 * (1 - d) ** 1.2 + ')';
      c.fillRect(-r, -r, 2 * r, 2 * r);
    }
    c.restore();
  }
  for (const pt of points) cmds.push({ d: pt.d, draw: () => bead(pt) });
  cmds.sort((a, b) => a.d - b.d).forEach((k) => k.draw());
  const [p1, p2] = hot.map((q) => points[q]);
  c.save();
  if (t > 0.64) {
    c.globalAlpha = Math.min((t - 0.64) / 0.3, 1);
    c.beginPath();
    c.moveTo(p1.x, p1.y);
    c.lineTo(p2.x, p2.y);
    c.strokeStyle = 'white';
    c.lineWidth = 3.5;
    c.stroke();
    c.strokeStyle = '#a83c22';
    c.lineWidth = 1.6;
    c.setLineDash([3, 3]);
    c.stroke();
    c.setLineDash([]);
  }
  c.restore();
  for (let j = 0; j < 2; j++) {
    const pt = points[hot[j]],
      { x, y } = pt;
    bead(pt);
    let r = Math.max(R * 1.55, Math.min(14, S * 0.036));
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.lineWidth = 2.6;
    c.strokeStyle = 'rgba(255,255,255,.92)';
    c.stroke();
    c.lineWidth = 1;
    c.strokeStyle = '#c84b31';
    c.stroke();
  }
}
