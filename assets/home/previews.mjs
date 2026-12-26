// These short, silent previews use the same artwork and recorded motion
// as the full pieces. The stills are always available without JavaScript.
import { one, reduce } from './dom.mjs';
import { frameUrl } from '../js/opening/data.mjs';
import { path } from '../js/opening/camera.mjs';
import { smooth, mixList } from '../js/opening/projection.mjs';
import { voiceLevels } from './voice.mjs';

async function structure(canvas, poster) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const marks = [14, 27, 42, 55];
  const frames = await Promise.all(marks.map(async (index, i) => {
    const image = i ? new Image() : poster;
    if (i) image.src = frameUrl(index);
    await image.decode();
    return image;
  }));
  const { width, height } = canvas;
  return t => {
    // Register both views to the same point on the chain before blending.
    const stop = 14 + 41 * smooth(.02, .96, t);
    const m = Math.floor(stop);
    const [field, , u, v] = mixList(path.marks[m], path.marks[Math.ceil(stop)], stop - m);
    const hi = marks.findIndex(n => n >= stop);
    function layer(i, opacity) {
      const [span, , x, y] = path.marks[marks[i]];
      const size = width * span / field;
      const left = width * (.5 + u) - size * (.5 + x);
      const top = height * .5 + width * v - size * (.5 + y);
      ctx.globalAlpha = opacity;
      ctx.drawImage(frames[i], left, top, size, size);
    }
    // Overscan keeps the rectangular edge of the tighter plate outside
    // the thumbnail throughout the registered dissolve.
    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.scale(1.14, 1.14);
    ctx.translate(-width / 2, -height / 2);
    layer(Math.max(0, hi - 1), 1);
    if (hi) layer(hi, smooth(.68, 1, (stop - marks[hi - 1]) / (marks[hi] - marks[hi - 1])));
    ctx.restore();
  };
}

async function bounce(canvas) {
  const { recorder } = await import('../world/trajectory.mjs');
  const { draw, hz } = await recorder(canvas);
  const stop = Math.round(hz * .9);
  let last = -1;
  return t => {
    const frame = Math.round(stop * Math.min(1, t / .78));
    if (frame !== last) draw(frame, 'soft');
    last = frame;
  };
}

function dialogue(canvas) {
  const phrase = one('.answer-sample', canvas.parentElement);
  const ctx = canvas.getContext('2d');
  const columns = 37;
  const heights = Array.from({ length: columns }, (_, i) => {
    const span = voiceLevels.length / columns;
    return 4 + Math.max(...voiceLevels.slice(Math.floor(i * span), Math.floor((i + 1) * span))) / 5;
  });
  return t => {
    const a = smooth(.42, .72, t);
    phrase.style.opacity = Math.abs(1 - 2 * a);
    const reply = a >= .5;
    if (reply !== phrase.classList.contains('reply')) {
      phrase.classList.toggle('reply', reply);
      if (reply) phrase.replaceChildren('Friday', document.createElement('br'), 'works!');
      else phrase.textContent = 'Friday?';
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    heights.forEach((h, i) => {
      ctx.fillStyle = i < t * columns * 1.55 ? '#d84b31' : '#7ca9a7';
      ctx.fillRect(i * 5.4, (canvas.height - h) * .5, 3.5, h);
    });
  };
}

export function previews(rows) {
  if (!('IntersectionObserver' in window)) return;
  const disabled = () => reduce.matches || navigator.connection?.saveData;
  const artists = [structure, bounce, dialogue];
  rows.forEach((row, i) => {
    const canvas = one('.preview canvas', row);
    const poster = one('img', row);
    let live = false, paint, pending, frame;
    function rest() {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      if (paint) paint(1);
      canvas.hidden = !paint || disabled();
    }
    async function play() {
      if (!live || frame || disabled() || document.hidden) return;
      try {
        pending ??= artists[i](canvas, poster);
        paint = await pending;
        if (!live || frame || disabled() || document.hidden) return;
        const start = performance.now();
        function draw(now) {
          const t = Math.max(0, (now - start) / 2700);
          if (t >= 1) return rest();
          paint(t);
          canvas.hidden = false;
          frame = requestAnimationFrame(draw);
        }
        frame = requestAnimationFrame(draw);
      } catch {
        canvas.hidden = true;
      }
    }
    const observer = new IntersectionObserver(([entry]) => {
      live = entry.intersectionRatio >= .55;
      if (live) play();
      else rest();
    }, { threshold: .55 });
    observer.observe(row);
    row.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') play(); });
    row.addEventListener('focus', play);
    document.addEventListener('visibilitychange', () => { if (document.hidden) rest(); });
    reduce.addEventListener('change', rest);
    navigator.connection?.addEventListener?.('change', rest);
  });
}
