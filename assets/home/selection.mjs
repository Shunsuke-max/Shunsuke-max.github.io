import { one, all, watch, reduce } from './dom.mjs';
export function setupSelection() {
  const panels = all('.plate'),
    rows = all('.selection-list .row'),
    sculpture = one('#sculpt'),
    plinth = one('.plates');
  const caption = one('.plate-caption', plinth);
  const captions = [
    ['Knot', '2本の鎖をイメージした結び目'],
    ['Arc', 'シミュレーションで球が弾んだ軌道'],
    ['Voice', '金曜に誘い返す声の強弱'],
  ];
  function credit(i) {
    if (caption.dataset.work === String(i)) return;
    caption.hidden = false;
    caption.dataset.work = String(i);
    one('.plate-index', caption).textContent = captions[i][0];
    one('.plate-meaning', caption).textContent = captions[i][1];
  }
  credit(0);
  let loom = null,
    pose = 0,
    goalShape = 0,
    motionId = 0,
    hoverAt = null;
  function paintShape(t) {
    pose = t;
    if (!loom || reduce.matches) return;
    loom.paint(t);
    plinth.classList.add('drawing');
  }
  function fillCanvas() {
    const width = Math.ceil(sculpture.clientWidth),
      height = Math.ceil(sculpture.clientHeight);
    if (width <= 0 || height <= 0 || !loom || reduce.matches) return;
    const d = Math.min(Math.max(1.3, devicePixelRatio), 2.3, 1380 / Math.max(width, height));
    const w = Math.round(d * width),
      h = Math.round(d * height);
    if (sculpture.width !== w || sculpture.height !== h || !plinth.classList.contains('drawing')) {
      sculpture.width = w;
      sculpture.height = h;
      paintShape(pose);
    }
  }
  // Keep the knot visible until the first rendered frame is ready.
  // The two alternate stills are only needed when WebGL is unavailable.
  function useStills() {
    plinth.classList.remove('drawing');
    plinth.classList.add('stills');
  }
  let mounting = false, near = false;
  async function mountSurface() {
    if (mounting || loom || !near || reduce.matches || navigator.connection?.saveData) return;
    mounting = true;
    try {
      const [{ createSilk }, runs] = await Promise.all([
        import('./forms.mjs'),
        fetch(new URL('../world/runs.json', import.meta.url)).then((r) => r.json()),
      ]);
      if (reduce.matches) return;
      loom = createSilk(sculpture, runs.observed.concat(runs.soft));
      if (loom) fillCanvas();
      else useStills();
    } catch {
      loom = null;
      useStills();
    } finally {
      mounting = false;
    }
  }
  sculpture.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    loom = null;
    useStills();
  });
  sculpture.addEventListener('webglcontextrestored', mountSurface);
  // Native lazy loading can still request the next screen immediately.
  // Start its still on approach, or as soon as the reader aims at Work.
  const prime = () => plinth.classList.add('primed');
  for (const link of all('a[href="#works"]')) {
    for (const event of ['pointerenter', 'pointerdown', 'focus']) {
      link.addEventListener(event, prime, { once: true });
    }
  }
  watch(
    plinth,
    () => {
      prime();
      near = true;
      mountSurface();
    },
    '110px'
  );
  if ('ResizeObserver' in window) new ResizeObserver(fillCanvas).observe(sculpture);
  function seekShape(t, animate) {
    if (reduce.matches) {
      goalShape = pose = t;
      return;
    }
    if (motionId && (!animate || goalShape === t)) {
      goalShape = t;
      return;
    }
    goalShape = t;
    if (motionId) cancelAnimationFrame(motionId);
    motionId = 0;
    if (!loom || !animate || Math.abs(t - pose) < 0.015) {
      if (t !== pose) paintShape(t);
      return;
    }
    const start = performance.now(),
      from = pose;
    const animDuration = 200 + Math.min(1.5, Math.abs(t - pose)) * 270;
    function sweep(now) {
      motionId = 0;
      const x = Math.min(1, Math.max(0, (now - start) / animDuration));
      // Follow the latest scroll position if the user scrolls out of a keyboard/hover preview.
      paintShape(from + (goalShape - from) * x * x * (3 - 2 * x));
      if (x < 1) motionId = requestAnimationFrame(sweep);
    }
    motionId = requestAnimationFrame(sweep);
  }
  function choose(i, dest = i, natural = false) {
    panels.forEach((v, j) => v.classList.toggle('selected', i === j));
    rows.forEach((v, j) => v.classList.toggle('chosen', i === j));
    credit(i);
    seekShape(dest, !natural);
  }
  let lastPointer = null;
  rows.forEach((row, i) => {
    const activate = () => {
      hoverAt = scrollY;
      choose(i);
    };
    row.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const pos = e.clientX + ',' + e.clientY;
      if (pos === lastPointer) return;
      lastPointer = pos;
      activate();
    });
    row.addEventListener('focus', activate);
    row.addEventListener('click', activate);
  });
  function still() {
    if (motionId) cancelAnimationFrame(motionId);
    motionId = 0;
    if (reduce.matches) {
      plinth.classList.remove('drawing');
      pose = goalShape = 0;
    } else if (!navigator.connection?.saveData) {
      mountSurface();
      fillCanvas();
    }
  }
  reduce.addEventListener('change', still);
  navigator.connection?.addEventListener?.('change', mountSurface);
  function follow(p) {
    if (hoverAt !== null && Math.abs(scrollY - hoverAt) < 24) return;
    const manualRelease = hoverAt !== null;
    hoverAt = null;
    // Leave a short rest at each finished form so a wheel step or a small
    // font-driven layout shift does not move the viewer past the intended pose.
    const n = p * 2,
      lo = Math.floor(n),
      fraction = Math.min(1, Math.max(0, (n - lo - (lo === 0 ? 0.1 : 0.2)) / 0.7)),
      dest = lo + fraction * fraction * (3 - 2 * fraction),
      hit = Math.round(n);
    if (manualRelease || dest !== goalShape || !rows[hit].classList.contains('chosen'))
      choose(hit, dest, !manualRelease);
  }

  return {
    follow,
    reset() {
      hoverAt = null;
      choose(0);
    },
  };
}
