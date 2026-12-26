import { revealReplies } from '../assets/home/offscript.mjs';
import { watch, reduce } from '../assets/home/dom.mjs';

// Use the same registered projection as the Japanese edition. Scrolling
// never activates a button or sends intermediate frames to a live region.
const find = id => document.getElementById(id);
async function startComparison() {
  const { predictions } = await import('../assets/home/ribbon-surface.mjs');
  const { makeComparison } = await import('../assets/home/closeup.mjs');
  const meshes = await predictions();
  if (!meshes) return;
  const zoom = find('zoom'), image = find('full'), canvas = find('zoomed');
  const plate = canvas.parentElement, status = find('model-state');
  const draw = makeComparison(canvas, meshes);
  if (!draw) return;
  let manual = null, pending = 0, last = '';
  function show() {
    pending = 0;
    const box = plate.getBoundingClientRect();
    if (manual === null && (box.top > innerHeight || box.bottom < 0)) return;
    const mid = box.top + box.height / 2;
    const travel = (innerHeight * .84 - mid) / (innerHeight * .54);
    const t = manual ?? (reduce.matches ? 1 : Math.min(1, Math.max(0, travel)));
    const key = [t.toFixed(3), box.width, box.height].join('/');
    if (last === key) return;
    last = key;
    const detail = t >= .76;
    zoom.setAttribute('aria-pressed', String(detail));
    zoom.textContent = detail ? 'Back to the full model' : 'Compare up close';
    status.textContent = t >= .36 ? 'Five predictions overlaid' : t > .04 ? 'Comparing predictions' : 'Reference model';
    image.hidden = t > 0;
    canvas.hidden = !image.hidden;
    if (t) draw(t, 0, 0, box.width, box.height);
  }
  function frame() {
    if (!pending) pending = requestAnimationFrame(show);
  }
  zoom.addEventListener('click', () => {
    manual = zoom.getAttribute('aria-pressed') === 'true' ? 0 : 1;
    cancelAnimationFrame(pending);
    show();
  });
  zoom.hidden = false;
  reduce.addEventListener('change', frame);
  addEventListener('scroll', frame, { passive: true });
  addEventListener('resize', frame);
  new ResizeObserver(frame).observe(plate);
  frame();
}
watch(find('fold'), () => startComparison().catch(() => { /* Keep the original still. */ }), '360px');

const responses = find('responses');
const buttons = responses.querySelectorAll('button');
revealReplies(responses);
responses.hidden = false;
for (const button of buttons) {
  button.addEventListener('click', () => {
    for (const item of buttons) {
      const rest = find(item.getAttribute('aria-controls'));
      const expanded = item === button && rest.hidden;
      item.setAttribute('aria-expanded', String(expanded));
      rest.hidden = !expanded;
      rest.parentElement.classList.toggle('ending', expanded);
    }
  });
}

async function startFlight() {
  const { recorder } = await import('../assets/world/trajectory.mjs');
  const canvas = find('flight');
  const { draw, hz } = await recorder(canvas);
  let floor = 'soft';
  const toggle = find('floor');
  function show() {
    draw(Math.round(hz * .9), floor);
    const label = floor === 'soft' ? 'Less bounce' : 'Training floor';
    toggle.textContent = floor === 'soft' ? 'Use the training floor' : 'Reduce the bounce';
    find('floor-state').textContent = label;
    canvas.setAttribute('aria-label', floor === 'soft'
      ? 'The ball emerges below the dashed prediction.'
      : 'The ball overlaps the dashed prediction.');
  }
  show();
  toggle.hidden = canvas.hidden = false;
  find('poster').hidden = true;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let frame, observer;
  function stop() {
    observer?.disconnect();
    cancelAnimationFrame(frame);
    show();
  }
  toggle.addEventListener('click', () => {
    floor = floor === 'soft' ? 'normal' : 'soft';
    stop();
  });
  if (!motion.matches && !navigator.connection?.saveData && 'IntersectionObserver' in window) {
    let played = false;
    observer = new IntersectionObserver(([entry]) => {
      if (played) return stop();
      if (entry.intersectionRatio < .6) return;
      played = true;
      const start = performance.now();
      function advance(now) {
        const t = Math.max(0, (now - start) / 2200);
        if (t >= 1 || document.hidden || motion.matches) return stop();
        draw(Math.round(hz * .9 * t), floor);
        frame = requestAnimationFrame(advance);
      }
      frame = requestAnimationFrame(advance);
    }, { threshold: .6 });
    observer.observe(canvas);
  }
}
if ('IntersectionObserver' in window) {
  const near = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    near.disconnect();
    startFlight().catch(() => { /* Retain the recorded still. */ });
  }, { rootMargin: '480px' });
  near.observe(find('motion'));
} else startFlight().catch(() => {});
