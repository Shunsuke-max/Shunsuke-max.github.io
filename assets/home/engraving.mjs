const { cos, sin, PI } = Math;
const tau = PI * 2;
const paper = '#fdfdfb';
const coral = '#e96040';
const ink = '#00575a';

// The miniature and folio use the same 280 × 160 plate. On the small
// impression use fewer, heavier strokes so the hatching stays legible.
function pen(p, small) {
  const tone = p.createLinearGradient(-100, -50, 110, 65);
  tone.addColorStop(0, '#00635c');
  tone.addColorStop(0.32, '#32ae9c');
  tone.addColorStop(0.53, '#07595f');
  tone.addColorStop(0.79, '#21958b');
  tone.addColorStop(1, '#025657');
  const edge = small ? 5 : 1.6;
  const fine = small ? 2.9 : 0.83;
  function stroke(path, color = tone, width = edge, opacity = 1, fill) {
    if (typeof path === 'string') path = new Path2D(path);
    p.globalAlpha = opacity;
    if (fill) {
      p.fillStyle = fill;
      p.fill(path);
    }
    p.strokeStyle = color;
    p.lineWidth = width;
    p.stroke(path);
  }
  function thread(path, color = coral, width = edge * 1.3) {
    stroke(path, paper, width + edge * 1.55);
    stroke(path, color, width);
  }
  function dot(x, y, r, fill = coral) {
    stroke(oval(x, y, r), paper, edge * 0.72, 1, fill);
  }
  function series(count, miniature, draw) {
    const n = small ? miniature : count;
    for (let i = 0; i < n; i++) draw(i / (n - 1), i);
  }
  return { p, small, tone, edge, fine, stroke, thread, dot, series };
}

function oval(x, y, w, h = w) {
  const path = new Path2D();
  path.ellipse(x, y, w, h, 0, 0, tau);
  return path;
}

function curve(at, steps = 120) {
  const path = new Path2D();
  for (let i = 0; i <= steps; i++) path.lineTo(...at(i / steps));
  return path;
}

// Illustrative motifs, independent of the research figures.
const plates = {
  '#work-foldlens'({ series, stroke, thread, dot, tone, edge, fine, small }) {
    const coil = (f) => curve((t) => {
      const angle = tau * 3 * t;
      return [-115 + 130 * t - 11 * cos(angle) + 9 * f,
        34 - 43 * t + 30 * sin(angle) - 4 * f];
    });
    series(25, 7, (t) => stroke(coil(2 * t - 1), tone, fine, 0.35 + 0.49 * t));
    thread(coil(0), coral, edge);
    // The five strands share a helix, then fan apart at its tip.
    const tips = [[99, -66], [123, -39], [112, -12], [123, 16], [97, 45]];
    tips.forEach(([x, y], i) => {
      const f = i - 2;
      const color = [ink, '#21958b', coral, '#bb7344', ink][i];
      stroke(`M${4 + 4 * f} ${-9 - 2 * f} C${10 + 4 * f} ${-51 + f * 6} 24 ${-50 + f * 15} 39 ${-18 + f * 16}
        S69 ${-39 + f * 23} 81 ${-23 + f * 24} Q${(x + 81) / 2} ${y + 26} ${x} ${y}`, color, edge);
      dot(x, y, small ? 9 : 4, color);
    });
  },

  // A small partner fits the pocket of a larger target.
  design({ series, stroke, dot, tone, fine, edge }) {
    const target = new Path2D('M13 -41 C-7 -79 -67 -82 -72 -47 C-135 -45 -120 23 -88 30 C-88 66 -37 78 -15 53 C15 68 39 45 25 22 C-7 28 -32 14 -26 -9 C-21 -31 6 -13 13 -41Z');
    const partner = new Path2D('M-15 -6 C-9 -24 18 -10 23 -40 C55 -67 80 -47 80 -24 C134 -18 114 40 80 34 C65 62 42 52 35 18 C22 6 -21 22 -15 -6Z');
    for (const [shape, x, color] of [[target, -63, tone], [partner, 56, coral]]) {
      stroke(shape, color, edge);
      series(29, 8, (t) => {
        const s = 0.97 - 0.9 * t;
        const path = new Path2D();
        path.addPath(shape, new DOMMatrix([s, 0, 0, s, x * (1 - s), 0]));
        stroke(path, color, fine, 0.85 - 0.59 * t);
      });
    }
    dot(-8, -3, edge + 3);
  },

  '#work-world'({ p, series, stroke, thread, dot, tone, fine, edge, small }) {
    series(49, 15, (t) => {
      const a = PI * t;
      const x = -19 - 38 * cos(a);
      stroke(`M${x} ${-51 + 10 * sin(a)} V${52 + 11 * sin(a)}`, tone, fine, 0.72);
    });
    stroke(oval(-19, -51, 38, 10), tone, edge, 1, paper);
    stroke('M-57 52 C-57 67 19 67 19 52', tone, edge);
    const prediction = 'M-47 -14 Q-30 5 -16 34 Q45 -106 118 4';
    stroke(prediction, paper, edge * 2.1);
    p.setLineDash(small ? [9, 10] : [4, 5]);
    stroke(prediction, ink, edge);
    stroke(oval(118, 4, 12), ink, edge);
    p.setLineDash([]);
    thread('M-127 -25 Q-74 -72 -16 34 Q20 -29 59 34 Q79 13 100 34');
    dot(108, 34, small ? 15 : 11);
  },

  // The lens singles out an overlap between neighbouring atoms.
  ensemble({ series, stroke, dot, tone, fine, edge, small }) {
    const handle = 'M22 33 L96 65';
    stroke(handle, ink, 18);
    stroke(handle, paper, 10);
    stroke(handle, tone, edge);
    stroke(oval(-18, -7, 62), tone, edge, 1, paper);
    stroke(oval(-18, -7, 55), tone, fine);
    stroke('M-67 12 L-39 -2 M5 -11 L31 -27', ink, edge * 1.5);
    for (const [x, y, color] of [[-39, -2, tone], [5, -11, coral]]) {
      stroke(oval(x, y, 27), color, edge, 1, paper);
      series(14, 5, (t) => stroke(oval(x - 6 * t, y - 7 * t, 26 - 22 * t), color, fine, 0.75));
    }
    dot(-17, -7, small ? 10 : 5);
  },

  '#work-speech'({ series, stroke, tone, fine, edge, small }) {
    stroke('M-44 -8 A44 44 0 0 0 44 -8 M0 36 V62 M-25 63 H25', ink, edge * 1.4);
    series(21, 7, (t) => {
      const w = 28 - 26 * t;
      stroke(`M${-w} -38 C${-w} -73 ${w} -73 ${w} -38 V-8 C${w} 28 ${-w} 28 ${-w} -8Z`, tone, fine, 0.73);
    });
    for (const side of [-1, 1]) {
      series(19, 7, (t) => {
        const x = side * (54 + 71 * t);
        const h = 2 + sin(PI * t) * (22 + 13 * cos(4*PI * t + side));
        stroke(`M${x} ${-13 - h} v${2 * h}`, side > 0 ? coral : tone, small ? 5 : 1.9);
      });
    }
  },

  part5({ series, stroke, thread, dot, tone, edge, fine, small }) {
    series(6, 3, (t) => {
      const phone = new Path2D();
      phone.roundRect(-53 + t * 6, -68 - t * 3, 78, 138, 13);
      stroke(phone, tone, t === 1 ? edge : fine, 1, paper);
    });
    stroke('M-17 -61 H1 M-20 54 H4', ink, edge * 1.5);
    stroke('M-35 -40 H17 M-35 -30 H-3', tone, edge);
    for (const y of [-10, 8, 26]) {
      stroke(oval(-30, y, small ? 5 : 4), ink, edge);
      stroke(`M-17 ${y} H12`, tone, fine * 1.8);
    }
    dot(-30, 8, small ? 7 : 5);
    thread('M63 35 A37 37 0 1 0 30 -15 M29 -33 L30 -15 L48 -18', coral, edge * 1.8);
  },

  gci({ p, series, stroke, dot, tone, edge, fine, small }) {
    p.save();
    p.translate(-23, -4);
    p.rotate(-0.3);
    stroke(oval(0, 0, 64), ink, edge);
    series(15, 5, (t) => stroke(oval(0, 0, 2 + 61 * sin(t * 1.45), 64), tone, fine, 0.72));
    series(13, 5, (t) => {
      const a = (2 * t - 1) * 1.14;
      const x = 64 * cos(a), y = 64 * sin(a);
      stroke(`M${-x} ${y} Q0 ${y + 0.33 * x} ${x} ${y}`, ink, fine, 0.83);
    });
    p.restore();
    stroke(oval(49, 17, 45), paper, edge * 2, 1, paper);
    stroke(oval(49, 17, 45), coral, edge * 1.5);
    series(12, 4, (_, i) => {
      const a = tau * i / (small ? 4 : 12);
      stroke(`M${49 + 32 * cos(a)} ${17 + 32 * sin(a)} l${5 * cos(a)} ${5 * sin(a)}`, ink, edge);
    });
    stroke('M49 -9 V17 L69 25', ink, edge * 1.6);
    dot(49, 17, small ? 6 : 4);
  },

  morphe({ p, stroke, dot, tone, edge, fine, small }) {
    const chain = (t) => [-112 + 224 * t + 107 * sin(tau * t), 52 * cos(tau * t) - 16 * (t - 0.5)];
    stroke(curve(chain), ink, edge * 1.3);
    // Sample by distance so the beads stay separate around the bends.
    let [prevX, prevY] = [-200, 0];
    for (let i = 0; i <= 400; i++) {
      const [x, y] = chain(i / 400);
      if (Math.hypot(x - prevX, y - prevY) < (small ? 22 : 13)) continue;
      stroke(oval(x, y, small ? 9 : 5), tone, fine * 1.6, 1, paper);
      prevX = x;
      prevY = y;
    }
    const a = chain(0.095), b = chain(0.905);
    p.setLineDash(small ? [5, 9] : [2, 4]);
    stroke(`M${a.join(' ')} L${b.join(' ')}`, coral, edge);
    p.setLineDash([]);
    for (const spot of [a, b]) dot(...spot, small ? 12 : 8);
  },

  molecules({ series, stroke, dot, tone, fine, edge, small }) {
    series(7, 3, (t) => stroke(oval(0, 54, 48 + 61 * t, 5 + 12 * t), tone, fine, 0.86 - t * 0.44));
    const drop = new Path2D('M0 -71 C-13 -47 -51 -15 -51 10 A51 51 0 0 0 51 10 C51 -15 13 -47 0 -71Z');
    stroke(drop, tone, edge, 1, paper);
    series(13, 4, (t) => {
      const path = new Path2D();
      const s = 1 - 0.24 * t;
      path.addPath(drop, new DOMMatrix([s, 0, 0, s, 4 * t, -1 * t]));
      stroke(path, tone, fine, 0.84 - 0.56 * t);
    });
    stroke('M-24 23 L-4 -4 L25 10', ink, edge * 1.5);
    dot(-24, 23, small ? 10 : 7, ink);
    dot(25, 10, small ? 10 : 7, ink);
    dot(-4, -4, small ? 14 : 10);
  },

  '#work-offscript'({ series, stroke, tone, fine, edge, small }) {
    stroke(oval(-16, 62, 30, 6), ink, edge);
    series(31, 9, (t) => {
      const w = 80 - 53 * t;
      stroke(`M${-16 - w} 2 C${-13 - w} 74 ${-19 + w} 74 ${-16 + w} 2`, tone, fine, 1 - t * 0.68);
    });
    stroke(oval(-16, 2, 80, 17), ink, edge, 1, paper);
    series(7, 3, (t) => {
      const y = 5 - 9 * t;
      stroke(`M-78 ${y} C-60 ${y - 14} -45 ${y + 17} -28 ${y} S19 ${y - 7} 44 ${y + 4}`, coral, fine, 0.83);
    });
    series(13, 5, (t) => {
      const x = -49 - 15 * t;
      stroke(`M${x} -12 C${x + 28} -31 ${x - 29} -41 ${x + 4} -65`, tone, fine, 0.7 - t * 0.4);
    });
    stroke('M-11 -35 L111 -70 M-11 -32 L117 -53', ink, small ? 7 : 3.5);
    series(10, 4, (t) => {
      const x = 1 + 19 * t;
      stroke(`M${x} -41 Q${x + 8} -44 ${x + 5} -34 C${x - 12} -19 ${x + 16} -9 ${x - 5} 4`, coral, fine * 1.35);
    });
  },

  'about-more'({ series, stroke, thread, tone, fine }) {
    const ribbon = (f) => curve((t) => {
      const a = tau * t;
      return [(86 + f * 21) * cos(a), (34 + f * 15) * sin(a) - 26 * cos(a) + 9 * sin(2 * a + f)];
    });
    series(44, 13, (t) => stroke(ribbon(2 * t - 1), tone, fine, 0.65));
    thread(ribbon(0.73));
  },
};

export function engrave(c) {
  const draw = plates[c.dataset.form];
  if (typeof draw !== 'function') return false;
  const p = c.getContext('2d');
  if (!p) return null;
  const scale = c.width / 280;
  p.save();
  p.setTransform(scale, 0, 0, scale, c.width / 2, c.height / 2);
  p.lineCap = 'round';
  p.lineJoin = 'round';
  draw(pen(p, c.width < 300));
  p.restore();
  return true;
}

// The reading pages reserve a fixed space, with the text intact even without JS.
for (const c of document.querySelectorAll('.label canvas[data-form]')) engrave(c);
