// These short, silent previews use the same artwork and recorded motion
// as the full pieces. The stills are always available without JavaScript.
import { one, reduce } from './dom.mjs';
import { predictions } from './ribbon-surface.mjs';
import { makeComparison } from './closeup.mjs';
import { smooth } from '../js/opening/projection.mjs';
import { voiceLevels } from './voice.mjs';

async function structure(canvas) {
  const meshes = await predictions();
  if (!meshes) throw new Error('Missing model data');
  const draw = makeComparison(canvas, meshes, true);
  return t => draw(smooth(0, .78, t), 0, 0, canvas.width, canvas.height);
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
        pending ??= artists[i](canvas);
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
