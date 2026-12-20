import { engrave } from './engraving.mjs';
import { one, phone, watch } from './dom.mjs';

const { sin, PI, exp } = Math;
const tau = PI * 2;
const coral = '#e96040';

function surface(name, w, h) {
  const c = document.createElement('canvas');
  c.className = name;
  c.width = w;
  c.height = h;
  c.setAttribute('aria-hidden', 'true');
  return c;
}

// The existing rules open into a flight path and a sound wave. The path
// lives entirely in the margin, even when the two stories change height.
export function makeSeam(track, type) {
  const c = surface('seam', 1, 1);
  const pen = c.getContext('2d');
  if (!pen) return;
  track.append(c);
  let last;
  const arc = type === 'arc';
  const reply = type === 'reply';
  return (t) => {
    const w = c.clientWidth,
      h = c.clientHeight;
    const d = Math.min(2, devicePixelRatio, 2160 / w);
    const width = Math.round(d * w),
      height = Math.round(d * h);
    if (!width || !height) return;
    if (c.width !== width || c.height !== height) {
      c.width = width;
      c.height = height;
      last = null;
    }
    if (last === t) return;
    last = t;
    pen.setTransform(d, 0, 0, d, 0, 0);
    pen.clearRect(0, 0, w, h);
    const a = sin(PI * t) ** 2;
    const center = w * (arc ? 0.76 - 0.61 * t : 0.24 + 0.61 * t);
    const span = Math.min(w * 0.83, 720);
    const baseline = h / 2;
    const left = center - span / 2;
    const right = center + span / 2;
    pen.lineWidth = 1;
    pen.strokeStyle = '#83a6a3';
    pen.beginPath();
    pen.moveTo(0, baseline);
    pen.lineTo(Math.max(0, left), baseline);
    pen.moveTo(Math.min(w, right), baseline);
    pen.lineTo(w, baseline);
    pen.stroke();
    // Let the previous wave flatten into the coral dot of the reply.
    const strength = Math.min(h * 0.44, w * 0.055) * a * (reply ? 1 - t : 1);
    function line(f) {
      pen.beginPath();
      for (let i = 0; i <= 112; i++) {
        const u = i / 112,
          v = u - 0.5;
        let y;
        if (arc) {
          const bounce = u < 0.54 ? u / 0.54 : (u - 0.54) / 0.46;
          const height = u < 0.54 ? 0.94 : 0.53;
          y = -height * 4 * bounce * (1 - bounce) * (0.55 + 0.45 * f) + 0.24 * sin(PI * u) * (1 - f);
        } else {
          y = exp(-21 * v * v) * sin(tau * (4.2 * v - 0.55 * t + 0.16 * f)) * (0.55 + 0.45 * f) * sin(PI * u);
        }
        pen.lineTo(left + u * span, baseline + y * strength);
      }
    }
    const tone = pen.createLinearGradient(left, 0, right, 0);
    tone.addColorStop(0, '#83a6a3');
    tone.addColorStop(0.13, coral);
    tone.addColorStop(0.87, coral);
    tone.addColorStop(1, '#83a6a3');
    if (a > 0.005) {
      pen.strokeStyle = '#087d74';
      pen.lineWidth = 0.72;
      for (let i = 0; i < 21; i++) {
        pen.globalAlpha = a * (0.1 + i * 0.009);
        line(i / 10 - 1);
        pen.stroke();
      }
    }
    line(0.97);
    pen.globalAlpha = 1;
    pen.strokeStyle = '#83a6a3';
    pen.stroke();
    pen.globalAlpha = a;
    pen.strokeStyle = tone;
    pen.lineWidth = 1.45;
    pen.stroke();
    if (reply) {
      pen.beginPath();
      pen.arc(center, baseline, Math.min(6, w * 0.012) * a, 0, tau);
      pen.fillStyle = coral;
      pen.fill();
    }
    pen.globalAlpha = 1;
  };
}

function plate(key, small) {
  const c = surface('engraving', small ? 224 : 840, small ? 128 : 480);
  c.dataset.form = key;
  return engrave(c) ? c : null;
}

export function markDetail(header, key) {
  const drawing = plate(key, true);
  one('.engraving', header)?.remove();
  if (drawing) header.lastElementChild.before(drawing);
}

export function setupCatalogue(links) {
  const folio = document.createElement('div');
  folio.className = 'folio';
  folio.setAttribute('aria-hidden', 'true');
  const list = one('.catalog');
  const art = new Map();
  let active,
    manualY,
    current = 0;
  function show(index) {
    const link = links[index];
    if (!link || link === active) return;
    active?.classList.remove('traced');
    art.get(active)?.classList.remove('visible');
    active = link;
    active.classList.add('traced');
    art.get(link)?.classList.add('visible');
  }
  function arrange() {
    folio.replaceChildren();
    for (const link of links) {
      art.get(link)?.remove();
      const drawing = plate(link.dataset.panel || link.hash, phone.matches);
      if (!drawing) continue;
      art.set(link, drawing);
      if (phone.matches) one('.arrow', link).before(drawing);
      else folio.append(drawing);
      if (link === active) drawing.classList.add('visible');
    }
    list.classList.add('illustrated');
  }
  watch(
    list,
    () => {
      one('.directory > div').append(folio);
      arrange();
      phone.addEventListener('change', arrange);
    },
    '720px'
  );
  // :focus-visible can be false after a click. Protect an explicit
  // choice from a late scroll frame even in that input modality.
  function select(index) {
    manualY = scrollY;
    show(index);
  }
  links.forEach((link, i) => {
    link.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse') select(i);
    });
    link.addEventListener('focus', () => select(i));
  });
  function restore() {
    if (one('dialog[open]')) return;
    const focused = links.indexOf(document.activeElement);
    if (focused >= 0) return select(focused);
    manualY = undefined;
    show(current);
  }
  list.addEventListener('pointerleave', restore);
  list.addEventListener('focusout', () => queueMicrotask(restore));
  show(current);
  return {
    follow(distance, stride) {
      current = Math.max(0, Math.min(links.length - 1, Math.floor(distance / stride)));
      if (manualY !== undefined && Math.abs(manualY - scrollY) < 12) return;
      if (one(':focus-visible', list) || one('dialog[open]')) return;
      manualY = undefined;
      show(current);
    },
  };
}
