import { one, reduce } from './dom.mjs';
import { path } from '../js/opening/camera.mjs';
import { frameUrl } from '../js/opening/data.mjs';
import { lerp, mixList, smooth } from '../js/opening/projection.mjs';

// Use the registered overview, close-ups and contours from the full exhibit.
// Never move the predictions relative to each other or interpolate their geometry.
export function makeCloseup(model) {
  const stage = model.closest('.fold');
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return;
  canvas.className = 'closeup';
  canvas.setAttribute('aria-hidden', 'true');
  stage.append(canvas);
  const frames = [0, 14, 27, 42, 55, 70, 84];
  const images = [one('#first')];
  let ready = false,
    loading = false,
    last = '',
    frame = 0,
    opacity = 0;
  const allowed = () => !reduce.matches && !navigator.connection?.saveData;
  function load() {
    if (loading || !allowed()) return;
    loading = true;
    images[0].loading = 'eager';
    const jobs = frames.map(async (index, i) => {
      if (i) {
        const im = new Image();
        im.decoding = 'async';
        im.src = frameUrl(index);
        images[i] = im;
      }
      await images[i].decode();
    });
    Promise.all(jobs)
      .then(() => {
        ready = true;
        document.dispatchEvent(new Event('morphe-ready'));
      })
      .catch(() => {
        // Retain the five interactive models if any part of the sequence is absent.
        // Keep a usable final frame for a manual close-up.
        if (images[6] && !images[6].naturalWidth) images[6] = null;
      });
  }
  reduce.addEventListener('change', load);
  navigator.connection?.addEventListener?.('change', load);
  load();

  function fade(x, y, x2, y2, paper) {
    const g = ctx.createLinearGradient(x, y, x2, y2);
    g.addColorStop(0, 'rgb(' + paper + ')');
    g.addColorStop(0.27, 'rgba(' + paper + ',.84)');
    g.addColorStop(1, 'rgba(' + paper + ',0)');
    ctx.fillStyle = g;
    // Skip pixels beyond the transparent end of this horizontal or vertical mask.
    const left = x2 < x ? Math.max(0, Math.floor(x2)) : 0;
    const top = y2 < y ? Math.max(0, Math.floor(y2)) : 0;
    const right = x2 > x ? Math.ceil(x2) : canvas.clientWidth + 1;
    const bottom = y2 > y ? Math.ceil(y2) : canvas.clientHeight + 1;
    if (right > left && bottom > top) ctx.fillRect(left, top, right - left, bottom - top);
  }

  function draw(t) {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    const view = model.parentElement.getBoundingClientRect();
    const top = Math.round((view.top - stage.getBoundingClientRect().top) * 100) / 100;
    const reading = !!one('details[open]', stage);
    const key = [t, w, h, view.width, view.height, top, reading].join('/');
    if (key === last || !w || !h) return;
    last = key;
    frame = t;
    const r = Math.min(devicePixelRatio, 2, 2120 / w, Math.sqrt(1920000 / (w * h)));
    if (canvas.width !== Math.round(w * r) || canvas.height !== Math.round(h * r)) {
      canvas.width = Math.round(w * r);
      canvas.height = Math.round(h * r);
    }
    ctx.setTransform(r, 0, 0, r, 0, 0);
    const portrait = view.width > w * 0.72;
    const k = t * 84;
    const m = Math.floor(k);
    const [span, ice, u, v] = mixList(path.marks[m], path.marks[Math.ceil(k)], k - m);
    const bg = [255 - Math.round(34 * ice), 255 - Math.round(5 * ice), 255 - Math.round(4 * ice)].join(',');
    const shift = smooth(0, 0.4, t);
    const side = lerp(
      Math.min(view.width, view.height * 1.48),
      portrait ? w * 1.29 : Math.min(w * 0.88, h * 1.69),
      shift
    );
    const x = view.left + view.width * 0.5;
    const y = top + view.height * 0.5 - side * lerp(0.027, 0.115, shift);
    ctx.fillStyle = 'rgb(' + bg + ')';
    ctx.fillRect(0, 0, w + 1, h + 1);
    // Each camera mark contains the field width and the coordinates of
    // one reference point. Both adjacent frames project it to the same pixel.
    function project(i, alpha) {
      const [s, , dx, dy] = path.marks[frames[i]];
      const width = (side * s) / span;
      const left = x + u * side - width * (0.5 + dx);
      const y0 = y + v * side - width * (0.5 + dy);
      ctx.globalAlpha = alpha;
      ctx.drawImage(images[i], left, y0, width, width);
      ctx.globalAlpha = 1;
      if (!i) return;
      // A tighter crop projects inside its neighbour. Feather its edge
      // before compositing the wider view, especially on a narrow screen.
      const rim = width * 0.09;
      if (left > -rim) fade(left, 0, left + rim, 0, bg);
      if (left + width < w + rim) fade(left + width, 0, left + width - rim, 0, bg);
      if (y0 > -rim) fade(0, y0, 0, y0 + rim, bg);
      if (y0 + width < h + rim) fade(0, y0 + width, 0, y0 + width - rim, bg);
    }
    const j = frames.findIndex((f) => f >= k);
    project(j, 1);
    if (j && k < frames[j]) project(j - 1, (frames[j] - k) / (frames[j] - frames[j - 1]));
    const bottom = top + view.height;
    // Let the figure grow behind the margins, never behind the labels.
    if (!portrait) fade(w * (reading ? 0.394 : 0.27), 0, w * 0.525, 0, bg);
    fade(0, portrait ? top - view.height * (reading ? 0.025 : 0.15) : 0, 0, top + view.height * 0.095, bg);
    fade(0, bottom + 10, 0, bottom - view.height * lerp(0.034, 0.17, shift), bg);
    fade(0, 0, 0, h * 0.14, '253,253,251');
    fade(0, bottom + 40, 0, bottom - view.height * 0.035, '253,253,251');
  }

  function show(value) {
    if (value === opacity) return;
    opacity = value;
    canvas.style.opacity = opacity;
    model.style.opacity = 1 - opacity;
  }
  // Reproject the same frame when the notes change the layout. Keep
  // a manual model or a deliberately paused zoom exactly as selected.
  model.reframe = () => {
    if (opacity) draw(frame);
  };
  // A deliberate request needs only the last frame, even with reduced
  // motion or data saving. A failed image leaves the model interactive.
  return {
    async prepareDetail() {
      if (ready) return;
      const i = frames.length - 1;
      const im = images[i] || new Image();
      if (!im.src) im.src = frameUrl(frames[i]);
      await im.decode();
      images[i] = im;
    },
    detail() {
      draw(1);
      show(1);
    },
    scan(progress, turn) {
      const active = ready && allowed();
      show(active ? smooth(0.83, 1, turn) : 0);
      if (opacity) draw(smooth(0.04, 0.76, progress));
      return active;
    },
    hide() {
      show(0);
    },
  };
}
