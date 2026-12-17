import { whenApproaching } from '../js/design/loading.mjs';

const figure = document.querySelector('#work-world .world');
const [scene, mask] = figure.querySelectorAll('canvas');
const poster = figure.querySelector('img');
const time = figure.querySelector('.world-time');
const split = figure.querySelector('.world-split');
const divider = split.querySelector('input');
const play = figure.querySelector('.world-play');
const steps = figure.querySelectorAll('[data-step]');
const modes = figure.querySelectorAll('[data-view]');
const meter = figure.querySelector('.world-area b');
const counter = figure.querySelector('.world-count');
const last = Number(time.max);
const overlap = Number(time.defaultValue);
const fps = 24;

function mount(render) {
  let view = 'scene';
  let request = null;
  let current;

  function show(frame) {
    current = frame;
    const visible = render((frame - 1) / (last - 1), view);
    const percent = visible + '%';
    const position = visible === 100 ? '輪と球が左右に並んでいます。' : '手前の輪が奥の球を隠しています。';
    const pattern = view === 'scene' ? '' : '斜線は同じ球の見えている部分です。';
    scene.setAttribute('aria-label', position + pattern + '球の見える割合は' + percent + 'です。');
    meter.textContent = percent;
    counter.textContent = String(frame).padStart(3, '0') + ' / ' + last;
    time.value = frame;
    time.setAttribute('aria-valuetext', frame + 'コマ目、球の見える割合' + percent);
    time.style.setProperty('--played', (frame - 1) / (last - 1) * 100 + '%');
    for (const step of steps) {
      const target = frame + Number(step.dataset.step);
      step.setAttribute('aria-disabled', target < 1 || target > last);
    }
  }

  function pause() {
    cancelAnimationFrame(request);
    request = null;
    play.classList.remove('playing');
    play.setAttribute('aria-label', current === last ? '最初から再生' : '再生');
  }

  function seek(frame) {
    show(frame);
    pause();
  }

  play.addEventListener('click', () => {
    if (request !== null) return pause();
    if (current === last) show(1);
    const start = performance.now();
    const first = current;
    function tick(now) {
      const frame = Math.min(last, first + Math.floor(Math.max(0, now - start) * fps / 1000));
      if (frame !== current) show(frame);
      if (frame === last) pause();
      else request = requestAnimationFrame(tick);
    }
    request = requestAnimationFrame(tick);
    play.classList.add('playing');
    play.setAttribute('aria-label', '一時停止');
  });

  function reveal() {
    const left = divider.valueAsNumber;
    split.style.setProperty('--position', left + '%');
    mask.style.clipPath = 'inset(0 0 0 ' + (view === 'split' ? left : 0) + '%)';
    divider.setAttribute('aria-valuetext', '映像' + left + '%、領域' + (100 - left) + '%');
  }
  divider.addEventListener('input', reveal);

  for (const mode of modes) {
    mode.addEventListener('click', () => {
      view = mode.dataset.view;
      for (const button of modes) button.setAttribute('aria-pressed', button === mode);
      split.hidden = view !== 'split';
      mask.hidden = view === 'scene';
      reveal();
      show(current);
    });
  }

  time.addEventListener('pointerdown', pause);
  time.addEventListener('input', () => seek(time.valueAsNumber));
  for (const step of steps) {
    step.addEventListener('click', () => {
      if (step.getAttribute('aria-disabled') !== 'true') seek(current + Number(step.dataset.step));
    });
  }
  figure.querySelector('.world-reset').addEventListener('click', () => seek(overlap));
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  window.addEventListener('pagehide', pause);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) pause();
    }).observe(scene);
  }

  show(overlap);
  poster.hidden = true;
  scene.hidden = false;
  figure.classList.add('ready');
}

whenApproaching(figure, () => location.hash === '#work-world', async () => {
  try {
    const { createScene } = await import('./scene.mjs');
    mount(await createScene(scene, mask));
  } catch {
    // Keep the still and its description if canvas or either render is unavailable.
    figure.querySelector('figcaption span').textContent = '自作の3D映像による模式図（静止画）';
  }
});
