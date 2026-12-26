const { cos, sin, PI, exp } = Math;
const tau = PI * 2;
const paper = '#fdfdfb';
const coral = '#e96040';

// Each engraving is a family of cross-sections of one surface. The same
// plate is used in the index, its narrow layout and the detail header.
const forms = {
  '#work-foldlens': (t, f) => {
    const x = 2 * t - 1,
      u = tau * t;
    return [123 * x + 11 * f * sin(u), -23 * x + 34 * sin(1.55 * u + 0.27) + f * 22 * cos(1.32 * u)];
  },
  design: (t, f) => {
    const u = tau * t;
    return [92 * cos(u) + 17 * cos(3 * u + 1.6 * f), 44 * sin(2 * u + 0.72 * f) - 14 * cos(u) + 6 * f];
  },
  '#work-world': (t, f) => {
    const b = t < 0.59 ? t / 0.59 : (t - 0.59) / 0.41;
    return [252 * t - 126, 48 - (t < 0.59 ? 100 : 66) * 4 * b * (1 - b) * (0.78 + 0.3 * f) - 12 * t];
  },
  ensemble: (t, f) => {
    const u = t * tau;
    const r = 1 + 0.2 * cos(3 * u + 1.3 * f) + 0.13 * sin(4 * u - 0.7 * f);
    return [85 * r * cos(u) + 15 * f, 47 * r * sin(u) - 12 * cos(u) + 9 * f];
  },
  '#work-speech': (t, f) => {
    const v = t - 0.5;
    return [270 * v, 65 * exp(-13 * v * v) * sin(tau * (v * 3.2 + f * 0.21)) * (0.76 + 0.24 * f)];
  },
  part5: (t, f) => {
    const v = t * 2 - 1,
      u = Math.abs(v);
    return [v * (98 + 19 * f), 48 - 68 * u + 41 * u * u - 32 * f - 20 * sin(PI * u) * (1 + v * f)];
  },
  gci: (t, f) => {
    const u = tau * t;
    const x = 68 * cos(u) * f;
    const y = 68 * sin(u);
    return [0.92 * x + 0.39 * y, 0.92 * y - 0.39 * x];
  },
  morphe: (t, f) => {
    const u = tau * t,
      r = 34 + 9 * f;
    return [r * (sin(u) + 1.8 * sin(2 * u)), 0.62 * r * (cos(u) - 1.8 * cos(2 * u)) + 8 * f];
  },
  molecules: (t, f) => {
    const u = tau * t,
      r = 1 - f * f;
    return [55 * r * sin(u) * (1 - 0.53 * cos(u)) + 30 * f + 13 * cos(u), -62 * cos(u) + 7 * f * sin(u)];
  },
  // Two voices share a beginning, then curl away from one another.
  '#work-offscript': (t, f) => {
    const u = t * tau;
    return [112 * cos(u) + 12 * f * sin(2 * u), 38 * sin(2 * u + 0.52 * f) + 13 * f - 17 * cos(u)];
  },
  'about-more': (t, f) => {
    const u = tau * t;
    return [(86 + f * 21) * cos(u), (34 + f * 15) * sin(u) - 26 * cos(u) + 9 * sin(2 * u + f)];
  },
};

export function engrave(c) {
  const key = c.dataset.form;
  const form = forms[key];
  if (typeof form !== 'function') return false;
  const small = c.width < 300;
  const p = c.getContext('2d');
  if (!p) return null;
  const scale = c.width / 280;
  p.setTransform(scale, 0, 0, scale, c.width / 2, c.height / 2);
  const count = small ? 13 : 44;
  const steps = small ? 80 : 164;
  p.lineCap = 'round';
  p.lineJoin = 'round';
  function strand(f) {
    p.beginPath();
    for (let j = 0; j <= steps; j++) {
      const [x, y] = form(j / steps, f);
      p.lineTo(x, y);
    }
  }
  const grad = p.createLinearGradient(-100, -50, 110, 65);
  grad.addColorStop(0, '#00635c');
  grad.addColorStop(0.32, '#32ae9c');
  grad.addColorStop(0.53, '#07595f');
  grad.addColorStop(0.79, '#21958b');
  grad.addColorStop(1, '#025657');
  for (let i = 0; i < count; i++) {
    const f = (2 * i) / (count - 1) - 1;
    strand(f);
    p.strokeStyle = grad;
    p.lineWidth = small ? 3.5 : 0.92;
    p.globalAlpha = (small ? 0.67 : 0.45) + 0.25 * cos(f * 4 + 1.1);
    p.stroke();
  }
  if (key === 'gci') {
    p.beginPath();
    p.ellipse(0, 0, 105, 26, -0.35, 0, tau);
  } else strand(key === 'molecules' ? -0.38 : 0.73);
  p.globalAlpha = 0.85;
  p.strokeStyle = paper;
  p.lineWidth = small ? 10 : 4;
  p.stroke();
  p.globalAlpha = 1;
  p.strokeStyle = coral;
  p.lineWidth = small ? 6 : 1.9;
  p.stroke();
  return true;
}

// The reading pages reserve a fixed space, with the text intact even without JS.
for (const c of document.querySelectorAll('.label canvas[data-form]')) engrave(c);
