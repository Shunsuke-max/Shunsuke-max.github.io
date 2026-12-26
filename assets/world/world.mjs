import { whenApproaching } from '../js/design/loading.mjs';

const article = document.querySelector('#work-world');
const flight = article.querySelector('#world-flight');
const separation = article.querySelector('#world-separation');
const selectors = article.querySelector('.world-nav [role=group]');
const topic = article.querySelector('.case-lead');
const sample = article.querySelector('.time-sample');
const initialTopic = topic.cloneNode(true);

// The prediction still shows a comparison near the end. Its first play
// starts at launch, whereas a manually chosen time resumes in place.
function player(figure, draw, fromBeginning = false) {
  const time = figure.querySelector('.world-time');
  const play = figure.querySelector('.world-play');
  const steps = figure.querySelectorAll('[data-step]');
  const poster = figure.querySelector('img');
  const scene = figure.querySelector('canvas');
  const min = Number(time.min);
  const last = Number(time.max);
  let current = Number(time.defaultValue);
  let request = null;

  function show(frame) {
    current = frame;
    const description = draw(frame);
    time.value = frame;
    time.setAttribute('aria-valuetext', description);
    scene.setAttribute('aria-label', description);
    time.style.setProperty('--played', (frame - min) / (last - min) * 100 + '%');
    for (const step of steps) {
      const target = frame + Number(step.dataset.step);
      step.setAttribute('aria-disabled', target < min || target > last);
    }
  }

  function pause() {
    cancelAnimationFrame(request);
    request = null;
    play.classList.remove('playing');
    play.setAttribute('aria-label', fromBeginning || current === last ? '最初から再生' : '再生');
  }

  function seek(frame) {
    fromBeginning = false;
    show(frame);
    pause();
  }

  play.addEventListener('click', () => {
    if (request !== null) return pause();
    if (fromBeginning || current === last) seek(min);
    const start = performance.now();
    const first = current;
    function tick(now) {
      const frame = Math.min(last, first + Math.floor(Math.max(0, now - start) * 24 / 1000));
      if (frame !== current) show(frame);
      if (frame === last) pause();
      else request = requestAnimationFrame(tick);
    }
    request = requestAnimationFrame(tick);
    play.classList.add('playing');
    play.setAttribute('aria-label', '一時停止');
  });

  time.addEventListener('pointerdown', pause);
  time.addEventListener('input', () => seek(time.valueAsNumber));
  for (const step of steps) {
    step.addEventListener('click', () => {
      if (step.getAttribute('aria-disabled') !== 'true') seek(current + Number(step.dataset.step));
    });
  }
  figure.querySelector('.world-reset')?.addEventListener('click', () => seek(Number(time.defaultValue)));
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  window.addEventListener('pagehide', pause);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) pause();
    }).observe(scene);
  }

  if (figure.hasAttribute('data-scroll-player')) {
    figure.frameAt = progress => {
      if (request !== null) return;
      const frame = Math.round(min + (last - min) * progress);
      if (frame !== current) show(frame);
    };
    figure.dispatchEvent(new Event('morphe-ready', { bubbles: true }));
  }
  show(current);
  poster.hidden = true;
  scene.hidden = false;
  figure.classList.add('ready');
  return { pause, seek, refresh: () => show(current) };
}

async function startFlight() {
  const { recorder } = await import('./trajectory.mjs');
  const { draw, hz, emergence, last, outcome, locate } = await recorder(flight.querySelector('canvas'));
  const floors = flight.querySelectorAll('[data-floor]');
  const counter = flight.querySelector('.world-count');
  const timeline = flight.querySelector('.world-time');
  const key = flight.querySelector('.world-key span');
  const sampleFrame = Number(timeline.defaultValue);
  const sampleLabel = sample?.querySelector('span');
  const status = article.querySelector('.comparison-status');
  const relation = {
    aligned: '予測と球が重なっています',
    below: '球は予測より下にあります',
    above: '球は予測より上にあります',
  };
  let floor = 'soft', comparing = false, manual = false;
  timeline.addEventListener('input', () => { manual = true; });
  function chooseFloor(next) {
    floor = next;
    for (const item of floors) item.setAttribute('aria-pressed', item.dataset.floor === floor);
  }
  function caption() {
    if (!sampleLabel) return;
    const text = !comparing ? '軌道を比べる'
      : floor === 'soft' ? '学習時の床に戻す' : '弾みにくい床に替える';
    if (sampleLabel.textContent !== text) sampleLabel.textContent = text;
  }
  if (sample) {
    for (const button of floors) {
      const name = document.createElement('span');
      name.textContent = button.textContent;
      button.replaceChildren(outcome(button.dataset.floor), name);
    }
  }
  const controls = player(flight, frame => {
    const position = draw(frame, floor);
    if (sample) {
      locate(key.parentElement, frame, floor);
      flight.classList.toggle('emerged', frame >= emergence);
    }
    const phase = position ? 'AIの予測' : 'AIが観測中';
    if (key.textContent !== phase) {
      key.textContent = phase;
      key.classList.toggle('observing', !position);
    }
    const seconds = (frame / hz).toFixed(2);
    counter.textContent = seconds + ' / ' + (last / hz).toFixed(2) + ' s';
    comparing = frame === sampleFrame;
    caption();
    const description = relation[position] || '観測中';
    return seconds + '秒、' + (floor === 'soft' ? '弾みにくい床' : '学習時と同じ床') + '、' + description;
  }, true);

  function announce() {
    if (status) status.textContent = flight.querySelector('canvas').getAttribute('aria-label');
  }
  if (sample) {
    flight.addEventListener('leave-flight', () => {
      caption();
      status.textContent = '';
    });
    sample.hidden = flight.hidden;
    sample.addEventListener('click', () => {
      if (comparing) chooseFloor(floor === 'soft' ? 'normal' : 'soft');
      comparing = true;
      controls.seek(sampleFrame);
      if (flight.getBoundingClientRect().bottom > innerHeight) {
        flight.scrollIntoView({ block: 'nearest', behavior: 'instant' });
      }
      flight.dispatchEvent(new Event('sample-time'));
      announce();
    });
  }
  for (const button of floors) {
    button.addEventListener('click', () => {
      controls.pause();
      chooseFloor(button.dataset.floor);
      // A first tap before impact should reveal both paths. Retain the
      // frame when the visitor has explicitly positioned the scrubber.
      if (!manual && timeline.valueAsNumber < emergence) {
        comparing = true;
        controls.seek(sampleFrame);
      } else {
        controls.refresh();
      }
      announce();
    });
  }
  return controls;
}

async function startSeparation() {
  const { createScene } = await import('./scene.mjs');
  const [scene, mask] = separation.querySelectorAll('canvas');
  const render = await createScene(scene, mask);
  const split = separation.querySelector('.world-split');
  const divider = split.querySelector('input');
  const modes = separation.querySelectorAll('[data-view]');
  const meter = separation.querySelector('.world-area b');
  const counter = separation.querySelector('.world-count');
  const last = Number(separation.querySelector('.world-time').max);
  let view = 'scene';
  const controls = player(separation, frame => {
    const visible = render((frame - 1) / (last - 1), view);
    const position = visible === 100 ? '輪と球が左右に並んでいます。' : '手前の輪が奥の球を隠しています。';
    const pattern = view === 'scene' ? '' : '斜線は同じ球の見えている部分です。';
    meter.textContent = visible + '%';
    counter.textContent = String(frame).padStart(3, '0') + ' / ' + last;
    return frame + 'コマ目。' + position + pattern + '球の見える割合は' + visible + '%です。';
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
      controls.refresh();
    });
  }
  return controls;
}

const loaded = new Map();
function load(figure) {
  if (loaded.has(figure)) return;
  const start = figure === flight ? startFlight : startSeparation;
  loaded.set(figure, start().catch(() => {
    // The still, alternative text and MP4 link do not require canvas.
    figure.classList.add('still');
  }));
}

selectors.hidden = false;
for (const button of selectors.querySelectorAll('button')) {
  button.addEventListener('click', () => {
    const panel = document.getElementById(button.getAttribute('aria-controls'));
    if (!panel.hidden) return;
    const other = panel === flight ? separation : flight;
    loaded.get(other)?.then(controls => controls?.pause());
    other.hidden = true;
    panel.hidden = false;
    if (sample) sample.hidden = panel !== flight || !flight.classList.contains('ready');
    for (const item of selectors.querySelectorAll('button')) item.setAttribute('aria-pressed', item === button);
    const movie = article.querySelector('.world-nav a');
    if (sample && movie) movie.hidden = panel === separation;
    if (panel === separation) {
      flight.dispatchEvent(new Event('leave-flight'));
      topic.replaceChildren('輪の奥に、', document.createElement('wbr'), '球はいくつ？');
    } else {
      topic.replaceChildren(...initialTopic.cloneNode(true).childNodes);
    }
    load(panel);
  });
}

whenApproaching(article, () => location.hash === '#work-world', () => load(flight));
