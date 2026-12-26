import { predictions, ribbonSurface } from './ribbon-surface.mjs';
import { makeCloseup, ink } from './closeup.mjs';
import { reduce } from './dom.mjs';

export async function makeRibbons() {
  const c = document.querySelector('#structure'),
    ctx = c.getContext('2d', { alpha: false });
  if (!ctx) return;
  const meshes = await predictions();
  if (!meshes) return false;
  const paint = ribbonSurface(meshes);
  const selectors = Array.from(document.querySelectorAll('[data-model]'));
  const values = selectors.map((b) => b.getAttribute('aria-label').split('、').at(-1));
  if (selectors.length !== meshes.length) return false;
  let id = 0,
    a = 0,
    b = 0,
    pointer = null,
    raf = 0,
    lastWidth = 0,
    lastHeight = 0;
  // The model switches are a key, not a five-step timeline. Each glyph
  // uses the last turn of its own centreline on common axes.
  selectors.forEach((btn, i) => {
    btn.style.setProperty('--trace', ink[i]);
    const ns = 'http://www.w3.org/2000/svg';
    const icon = document.createElementNS(ns, 'svg');
    icon.setAttribute('viewBox', '0 0 60 38');
    icon.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(ns, 'path');
    const dot = document.createElementNS(ns, 'circle');
    const mesh = meshes[i];
    const points = [];
    for (let j = mesh.length - 48 * 7; j < mesh.length; j += 7) {
      const x = 6 + (mesh[j] - 31) * 4.08, y = 4 + (mesh[j + 1] + 16.3) * 4.08;
      points.push([x.toFixed(2), y.toFixed(2)]);
    }
    path.setAttribute('d', 'M' + points.join('L'));
    dot.setAttribute('cx', points.at(-1)[0]);
    dot.setAttribute('cy', points.at(-1)[1]);
    dot.setAttribute('r', '3.4');
    icon.append(path, dot);
    btn.prepend(icon);
  });
  const closeup = makeCloseup(c, meshes);
  const legend = document.querySelector('#modelText');
  const lens = document.querySelector('#inspect-difference');
  const overlay = document.querySelector('#overlay');
  // Manual layering and a camera move are separate. On leaving the
  // close-up the reader gets their previous model and rotation back.
  let count = 1, layered = false;
  function readout() {
    const stacked = count > 1;
    selectors.forEach((btn, i) => {
      btn.setAttribute('aria-pressed', stacked ? i < count : layered || i === id);
      btn.classList.toggle('traced', stacked && i < count);
    });
    overlay.setAttribute('aria-pressed', layered || count === 5);
    overlay.title = stacked ? '全体で5つの予測を重ねる' : layered ? '選択した予測だけを表示' : '5つの予測を重ねたまま回転できます';
    overlay.querySelector('.layer-label').textContent = stacked ? '重ねて回す' : layered ? '1つに戻す' : '5つを重ねる';
    lens.setAttribute('aria-pressed', stacked);
    lens.querySelector('span').textContent = stacked ? '全体に戻す' : '先端を拡大';
    legend.classList.toggle('show-gesture', !stacked && id === 0);
    const label = 'Model 0' + (id + 1);
    legend.textContent = stacked ? count + 'つの構造予測' : label;
    const description = stacked
      ? count + 'つの予測。珊瑚色の鎖の先端が分かれ、点はそれぞれの予測の先端を示します'
      : label + '。' + values[id] + (layered ? '。細い線は残り4つの予測' : '');
    c.setAttribute('aria-label', description + '。ドラッグまたは矢印で回転。Homeで向きを戻す。');
  }
  function setModel(index) {
    id = index;
    readout();
    schedule();
  }
  function schedule() {
    if (!raf) raf = requestAnimationFrame(render);
  }
  function render() {
    raf = 0;
    const w = c.clientWidth || c.parentElement.clientWidth,
      h = c.clientHeight || c.parentElement.clientHeight;
    if (w < 5 || h < 5) return;
    const scale = Math.min(1550 / w, Math.max(1.5, window.devicePixelRatio), reveal < 1 ? 1 : pointer ? 1.16 : 3.2);
    const W = Math.round(w * scale),
      H = Math.round(h * scale);
    if (W !== lastWidth || H !== lastHeight) {
      lastWidth = c.width = W;
      lastHeight = c.height = H;
    }
    paint(ctx, { id, a, b, reveal, layered, scale });
    c.hidden = false;
    document.querySelector('#first').hidden = true;
  }
  let reveal = 1, previousPhase = '';
  function compare(n) {
    if (count === n) return;
    count = n;
    readout();
  }
  c.scan = (model, phase, progress = 0) => {
    if (layered) return;
    const auto = closeup && !navigator.connection?.saveData;
    if (auto) model = 0;
    if (closeup) compare(closeup.scan(reduce.matches ? 1 : auto ? progress : 0));
    if (phase > 0.996) phase = 1;
    const stamp = model + ':' + phase.toFixed(3);
    if (previousPhase === stamp && id === model) return;
    previousPhase = stamp;
    reveal = phase;
    a = -(1 - phase) * 1.04;
    b = (1 - phase) * 0.22;
    if (model !== id) setModel(model);
    else schedule();
  };
  c.takeOver = () => {
    closeup?.scan(0);
    compare(1);
    previousPhase = '';
    if (reveal < 1) {
      reveal = 1;
      a = b = 0;
      schedule();
    }
  };
  c.release = () => {
    if (!layered && count === 1) return;
    c.takeOver();
    layered = false;
    readout();
    schedule();
  };
  if (closeup) {
    lens.hidden = false;
    lens.addEventListener('click', () => {
      if (count > 1) c.takeOver();
      else compare(closeup.scan(1));
    });
  }
  overlay.addEventListener('click', () => {
    const hadCloseup = count > 1;
    c.takeOver();
    layered = hadCloseup || !layered;
    readout();
    schedule();
  });
  document.querySelector('#model-fallback').hidden = true;
  document.querySelector('.spechelp').hidden = document.querySelector('.models').hidden = false;
  const reset = () => {
    a = b = 0;
    schedule();
  };
  document.querySelector('#reset').onclick = reset;
  selectors.forEach((e, i) => (e.onclick = () => setModel(i)));
  c.addEventListener('pointerdown', (e) => {
    if (e.isPrimary && e.button === 0) {
      c.setPointerCapture(e.pointerId);
      pointer = [e.clientX, e.clientY, a, b];
    }
  });
  c.addEventListener('pointermove', (e) => {
    if (!e.isPrimary || !pointer) return;
    if (e.pointerType === 'touch' && !pointer[4]) {
      const dx = Math.abs(e.clientX - pointer[0]),
        dy = Math.abs(e.clientY - pointer[1]);
      if (dx < 6 || dy > dx) return;
      c.dispatchEvent(new Event('turn-model', { bubbles: true }));
      pointer[4] = true;
      pointer[2] = a;
      pointer[3] = b;
    }
    a = pointer[2] + (e.clientX - pointer[0]) * 0.009;
    b = pointer[3] - (e.clientY - pointer[1]) * 0.009;
    schedule();
  });
  c.addEventListener('lostpointercapture', () => {
    pointer = null;
    schedule();
  });
  c.addEventListener('keydown', (e) => {
    if (e.key === 'Home') reset();
    else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
      a += e.key === 'ArrowLeft' ? -0.13 : e.key === 'ArrowRight' ? 0.13 : 0;
      b += e.key === 'ArrowUp' ? 0.13 : e.key === 'ArrowDown' ? -0.13 : 0;
      schedule();
    } else return;
    e.preventDefault();
  });
  new ResizeObserver(() => {
    if (count > 1) c.reframe?.();
    schedule();
  }).observe(c.parentElement);
  setModel(0);
  if (reduce.matches) c.scan(0, 1);
  document.dispatchEvent(new Event('morphe-ready'));
  return true;
}
