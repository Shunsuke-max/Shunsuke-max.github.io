import { smooth, lerp } from '../js/opening/projection.mjs';
import { ribbonSurface, sections, cut } from './ribbon-surface.mjs';

// Each trace is the backbone of one prediction. The five curves never
// interpolate into one another. The camera is the only thing that moves.
export const ink = ['#c03c20', '#004a51', '#ac5117', '#006c74', '#0a7372'];
const end = (sections - 1) * 7;
const offsets = [[.095, -.012], [.050, -.061], [.093, .070], [.023, .149], [.084, -.040]];
const arrivals = [0, .04, .124, .208, .292];

export const cameras = [
  { name: 'fold-overview', width: 1760, height: 1120, x: 0, y: 0, span: 88 },
  { name: 'fold-tip', width: 1980, height: 1287, x: 33, y: -12, span: 30 },
];

// The build script supersamples the two plates. A missing plate can still
// be drawn locally from the same mesh without changing the projection.
export function renderPlate(meshes, { width, height, x, y, span }, scale = 1) {
  width = Math.round(width * scale);
  height = Math.round(height * scale);
  const image = document.createElement('canvas');
  image.width = width;
  image.height = height;
  const zoom = width / span;
  const ctx = image.getContext('2d');
  ribbonSurface(meshes)(ctx, { camera: { x, y, zoom } });
  if (x) {
    // Feather the edge where the higher-resolution crop meets the overview.
    ctx.globalCompositeOperation = 'destination-in';
    for (const [dx, dy] of [[width, 0], [0, height]]) {
      const g = ctx.createLinearGradient(0, 0, dx, dy);
      g.addColorStop(0, 'transparent');
      g.addColorStop(.1, '#000');
      g.addColorStop(.9, '#000');
      g.addColorStop(1, 'transparent');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, width, height);
    }
  }
  return image;
}

function prepare(meshes, camera) {
  const source = new Image();
  let image;
  if (!navigator.connection?.saveData) {
    source.decoding = 'async';
    source.src = new URL('./images/' + camera.name + '.webp', import.meta.url).href;
    source.decode().catch(() => {});
  }
  return () => {
    // Keep one source throughout the gesture, including on a slow connection.
    image ??= source.complete && source.naturalWidth ? source : renderPlate(meshes, camera, .56);
    return { ...camera, image, zoom: image.width / camera.span };
  };
}

// Reproject the surfaces and the five curves through a shared camera.
export function makeComparison(canvas, meshes, thumbnail = false) {
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return;
  const [overview, detail] = cameras.map(camera => prepare(meshes, camera));
  function draw(t, left, top, w, h) {
    const W = thumbnail ? canvas.width : canvas.clientWidth;
    const H = thumbnail ? canvas.height : canvas.clientHeight;
    if (!W || !H) return;
    const ratio = thumbnail ? 1 : Math.min(Math.max(devicePixelRatio, 1.35), 2.5, 2440 / W, Math.sqrt(2450000 / (W * H)));
    if (canvas.width !== Math.round(W * ratio) || canvas.height !== Math.round(H * ratio)) {
      canvas.width = Math.round(W * ratio);
      canvas.height = Math.round(H * ratio);
    }
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    // Settle into the last few percent of the zoom while the five tips
    // are already legible. The still and the live view end at the same scale.
    const z = .954 * smooth(.095, .6, t) + .046 * smooth(.48, .94, t);
    const full = Math.min(w / 87.92, h / 54.87) * .99;
    const macro = Math.min(w / 18.7, h / 11.6);
    const zoom = full * Math.pow(macro / full, z);
    // Keep the same end of the coral chain in view while travelling inwards.
    const cx = left + w / 2 - (zoom - full) * macro / (macro - full) * 37.08;
    const cy = top + h / 2 + (zoom - full) * macro / (macro - full) * 12.93;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, W, H);
    function place(p) {
      const width = p.image.width * zoom / p.zoom, height = p.image.height * zoom / p.zoom;
      ctx.drawImage(p.image, cx + p.x * zoom - width / 2, cy + p.y * zoom - height / 2, width, height);
    }
    place(overview());
    if (z > .35) {
      ctx.globalAlpha = smooth(.35, .73, z);
      place(detail());
    }
    ctx.globalAlpha = 1;
    const wash = ctx.createLinearGradient(0, top, 0, top + h);
    wash.addColorStop(0, '#b1f0f1');
    wash.addColorStop(1, '#f0fcfc');
    ctx.fillStyle = wash;
    ctx.globalAlpha = z * .38;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
    ctx.lineCap = ctx.lineJoin = 'round';
    const unit = thumbnail ? 2.9 : Math.min(1.66, Math.max(.93, w / 385));
    const accent = smooth(.34, .59, t);
    // Four alternative paths and a fine central seam on the reference
    // ribbon. Draw from the same section on every chain.
    for (const [i, model] of meshes.entries()) {
      const a = i ? smooth(arrivals[i], arrivals[i] + .067, t) : accent;
      if (!a) continue;
      const trace = new Path2D();
      for (let j = cut * 7; j <= end; j += 7) {
        trace.lineTo(cx + zoom * model[j], cy + zoom * model[j + 1]);
      }
      ctx.globalAlpha = a * lerp(.44, .93, z);
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = unit * (1.7 + 2.1 * accent);
      ctx.stroke(trace);
      ctx.strokeStyle = ink[i];
      ctx.lineWidth = unit * (.91 + .94 * accent);
      ctx.stroke(trace);
    }
    const tags = thumbnail ? 0 : smooth(.408, .55, t);
    const r = unit * (2.2 + accent * 2.1);
    for (const [i, model] of meshes.entries()) {
      const a = i ? smooth(arrivals[i], arrivals[i] + .067, t) : smooth(0, .046, t);
      if (!a) continue;
      const x = cx + model[end] * zoom, y = cy + model[end + 1] * zoom;
      const [dx, dy] = offsets[i];
      if (tags) {
        const u = x + dx * macro * 18.7 * tags, v = y + dy * macro * 18.7 * tags;
        ctx.globalAlpha = tags;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(u, v);
        ctx.lineTo(u + 5 * unit, v);
        ctx.lineWidth = unit * 3.1;
        ctx.strokeStyle = '#f7fdfd';
        ctx.stroke();
        ctx.lineWidth = unit * 1.05;
        ctx.strokeStyle = ink[i];
        ctx.stroke();
        ctx.font = '500 ' + Math.max(13, 13.9 * unit) + 'px monospace';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#123f42';
        ctx.fillText('0' + (i + 1), u + unit * 9, v + unit * .55);
      }
      ctx.globalAlpha = a;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = ink[i];
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = unit * 1.6;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    if (thumbnail) return;
    // Mark the same set of endpoints in the overview and in the locator.
    // The little whole molecule is essential when a single flick skips the zoom.
    const ring = (ox, oy, k, radius) => {
      const x = ox + k * 40.25, y = oy - k * 14;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, 2 * Math.PI);
      ctx.lineWidth = unit * 3.4;
      ctx.strokeStyle = '#ffffffdf';
      ctx.stroke();
      ctx.lineWidth = unit * 1.35;
      ctx.strokeStyle = ink[0];
      ctx.stroke();
    };
    const spotlight = smooth(.015, .09, t) * (1 - smooth(.21, .37, t));
    if (spotlight) {
      ctx.globalAlpha = spotlight;
      ring(cx, cy, zoom, Math.max(unit * 8, zoom * 4.65));
      ctx.globalAlpha = 1;
    }
    // Full bleed into the margin, with a soft edge under type and controls.
    function fade(x1, y1, x2, y2) {
      const g = ctx.createLinearGradient(x1, y1, x2, y2);
      g.addColorStop(0, '#fdfdfb');
      g.addColorStop(1, 'rgba(253,253,251,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
    if (left > .18 * W) {
      const reading = canvas.parentElement.querySelector('details[open]');
      fade(left - w * (reading ? .03 : .14), 0, left + w * .10, 0);
    }
    if (top) {
      fade(0, top - h * .045, 0, top + h * .098);
      fade(0, top + h, 0, top + h * .87);
    }
    const inset = smooth(.375, .54, t);
    if (inset) {
      const { image } = overview();
      const size = Math.min(w * .29, h * .43);
      const x = left + w * .012, y = top + h * .057;
      ctx.save();
      ctx.globalAlpha = inset;
      ctx.globalCompositeOperation = 'multiply';
      ctx.drawImage(image, x, y, size, size * image.height / image.width);
      ctx.globalCompositeOperation = 'source-over';
      ring(x + size / 2, y + size * image.height / (image.width * 2), size / 88, Math.max(5 * unit, size * .065));
      ctx.restore();
    }
  }
  return draw;
}

export function makeCloseup(model, meshes) {
  const stage = model.closest('.fold');
  const canvas = document.createElement('canvas');
  canvas.className = 'closeup';
  canvas.setAttribute('aria-hidden', 'true');
  stage.append(canvas);
  const draw = makeComparison(canvas, meshes);
  if (!draw) return;
  let last = '', frame = 0;
  function scan(t) {
    const p = Math.min(1, t);
    if (p || frame) {
      const bounds = canvas.getBoundingClientRect();
      const box = model.parentElement.getBoundingClientRect();
      const x = box.left - bounds.left, y = box.top - bounds.top;
      const key = [p, bounds.width, bounds.height, box.width, box.height, x.toFixed(2), y.toFixed(2),
        !!stage.querySelector('details[open]')].join('/');
      if (last !== key) {
        last = key;
        frame = p;
        if (p) draw(p, x, y, box.width, box.height);
        const blend = smooth(0, .045, p);
        canvas.style.opacity = blend;
        model.style.opacity = 1 - blend;
      }
    }
    return arrivals.filter(start => p >= start).length;
  }
  model.reframe = () => scan(frame);
  return { scan };
}
