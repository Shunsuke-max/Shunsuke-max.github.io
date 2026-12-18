import { one, all, reduce, phone, watch } from './dom.mjs';

export function setupFilm(resetSize) {
  const media = one('#player'),
    sound = one('#sound'),
    screen = one('#screen'),
    scr = one('#seek'),
    dur = one('#duration'),
    track = media.closest('.track');
  const imgs = {
      pron: 'assets/home/images/pronunciation.png',
      app: 'assets/home/images/examples.png',
      pronM: 'assets/home/images/pronunciation-mobile.png',
      appM: 'assets/home/images/examples-mobile.png',
    },
    shot = one('#enlarge img'),
    zoom = one('#zoom');
  const source = { wide: 'assets/speech/wonder-wide.mp4', tall: 'assets/speech/wonder-tall.mp4' };
  let frame = 0,
    started = false,
    activeFormat = '',
    appOpen = false;
  let buffering = null,
    objectURL = null,
    near = false;
  let filmManual = false,
    goal = -1,
    queueFrame = 0;
  let failed = false,
    manualY = 0;
  media.addEventListener('pause', () => {
    manualY = scrollY;
  });
  const playable = !!media.canPlayType('video/mp4; codecs="avc1.42E01E, mp4a.40.2"');
  const canScan = () => playable && !failed && !reduce.matches && !navigator.connection?.saveData;
  function presentation() {
    track.classList.toggle('still', !canScan());
    screen.classList.toggle('diptych', near && !canScan() && (!filmManual || failed));
    if (near && canScan())
      media.poster = phone.matches ? 'assets/home/images/wonder-tall.jpg' : 'assets/home/images/wonder-wide.jpg';
  }
  presentation();
  reduce.addEventListener('change', presentation);
  navigator.connection?.addEventListener?.('change', presentation);
  function takeFilm() {
    if (!filmManual && goal >= 0 && started) media.currentTime = 0;
    manualY = scrollY;
    filmManual = true;
    if (failed) clearSource();
    failed = false;
    presentation();
    goal = -1;
    media.muted = false;
  }
  function requestFilm() {
    if (queueFrame || goal < 0 || filmManual || appOpen || !canScan()) return;
    queueFrame = requestAnimationFrame(() => {
      queueFrame = 0;
      if (goal < 0 || filmManual || appOpen || media.seeking || media.readyState < 1 || !canScan()) return;
      if (!media.seekable.length || media.seekable.end(0) < goal) return;
      if (Math.abs(goal - media.currentTime) > 0.016) media.currentTime = goal;
      paint();
    });
  }
  media.addEventListener('loadedmetadata', requestFilm);
  media.addEventListener('seeked', requestFilm);
  media.addEventListener('canplay', requestFilm);
  function scanFilm(t) {
    if (appOpen || !canScan()) return;
    if (filmManual) {
      if (!media.paused || scr.matches(':active') || Math.abs(scrollY - manualY) < 72) return;
      release();
    }
    media.muted = true;
    ensurePreview();
    goal = Math.round(t * 24) / 24;
    requestFilm();
  }

  function paint() {
    const v = Math.min(media.currentTime || 0, 12);
    const playing = !media.paused && !media.ended;
    const txt =
      !filmManual && goal >= 0
        ? '音声つきで再生'
        : playing
          ? '一時停止'
          : media.ended
            ? 'もう一度聴く'
            : v > 0.03
              ? '続きを聴く'
              : '音声つきで再生';
    sound.classList.toggle('on', playing);
    one('span', sound).textContent = txt;
    sound.setAttribute('aria-label', txt);
    screen.setAttribute('aria-label', txt);
    scr.value = v;
    scr.style.setProperty('--pct', (100 * v) / 12 + '%');
    const left = Math.ceil(12 - v);
    dur.value = '0:' + ('0' + left).slice(-2);
    scr.setAttribute('aria-valuetext', v.toFixed(1) + ' 秒 / 12 秒');
  }
  function tick() {
    paint();
    if (!media.paused) frame = requestAnimationFrame(tick);
  }
  function clearSource() {
    buffering?.abort();
    buffering = null;
    if (objectURL) URL.revokeObjectURL(objectURL);
    objectURL = null;
    started = false;
  }
  function prepare() {
    const f = phone.matches ? 'tall' : 'wide';
    if (activeFormat === f) return;
    activeFormat = f;
    presentation();
    if (!started) return;
    const time = media.currentTime,
      resume = !media.paused;
    clearSource();
    media.removeAttribute('src');
    media.load();
    if (!filmManual) {
      ensurePreview();
      return;
    }
    ensure();
    media.currentTime = time;
    if (resume) media.play().catch(() => paint());
  }
  // A local URL supports backward scrubbing even on hosts without byte ranges.
  // Fetch only the matching orientation and only when the film is near the viewport.
  async function ensurePreview() {
    if (started || !canScan()) return;
    const controller = new AbortController();
    buffering = controller;
    started = true;
    try {
      const response = await fetch(source[activeFormat], { signal: controller.signal });
      if (!response.ok) throw Error('Video unavailable');
      const blob = await response.blob();
      if (controller.signal.aborted) return;
      buffering = null;
      objectURL = URL.createObjectURL(blob);
      media.src = objectURL;
      media.load();
    } catch {
      if (controller.signal.aborted) return;
      clearSource();
      ensure();
    }
  }
  // An explicit tap must be able to start playback within the user gesture.
  function ensure() {
    if (buffering) clearSource();
    if (started) return;
    started = true;
    media.src = source[activeFormat];
    media.load();
  }
  function play(rewind) {
    takeFilm();
    ensure();
    if (rewind || media.ended) media.currentTime = 0;
    one('#errorMsg').textContent = '';
    media.play().catch((e) => {
      if (e.name !== 'AbortError') one('#errorMsg').textContent = '再生できませんでした。もう一度お試しください。';
    });
  }
  function toggle() {
    if (media.paused || media.ended) play(false);
    else media.pause();
  }
  for (const x of [sound, screen]) x.addEventListener('click', toggle);
  one('.again').onclick = () => play(true);
  media.addEventListener('error', () => {
    if (!started) return;
    failed = true;
    goal = -1;
    presentation();
    one('#errorMsg').textContent = 'このブラウザでは再生できませんでした。別のブラウザでお試しください。';
  });
  media.addEventListener('play', () => {
    cancelAnimationFrame(frame);
    tick();
  });
  for (const k of ['pause', 'ended', 'seeked', 'loadedmetadata']) media.addEventListener(k, paint);
  scr.addEventListener('input', () => {
    const t = scr.valueAsNumber;
    takeFilm();
    ensure();
    media.currentTime = t;
    paint();
  });
  watch(
    media,
    () => {
      near = true;
      presentation();
    },
    '720px'
  );
  prepare();
  phone.addEventListener('change', prepare);
  if ('IntersectionObserver' in window)
    new IntersectionObserver((entries) => {
      if (!entries[0].isIntersecting) media.pause();
    }).observe(screen);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) media.pause();
  });
  function release() {
    media.pause();
    filmManual = false;
    goal = -1;
    media.muted = true;
    presentation();
  }
  function showApp(on) {
    appOpen = on;
    media.pause();
    resetSize();
    one('#movie').hidden = on;
    one('#lesson').hidden = !on;
    if (!on && canScan()) {
      release();
      document.dispatchEvent(new Event('morphe-ready'));
    }
    const restore = one(on ? '#switchFilm' : '#switchApp');
    restore.focus({ preventScroll: true });
  }
  one('#switchFilm').onclick = () => showApp(false);
  one('#switchApp').onclick = () => showApp(true);
  all('[data-shot]').forEach(
    (el) =>
      (el.onclick = () => {
        const key = el.dataset.shot;
        shot.src = imgs[key + (phone.matches ? 'M' : '')];
        shot.alt =
          key === 'pron'
            ? '教材の発音練習画面。お手本を聴く、録音開始、音素を分析。'
            : '例文一覧にある I can’t help but wonder if something was overlooked.';
        all('[data-shot]').forEach((x) => x.setAttribute('aria-pressed', x === el));
      })
  );
  function matchLesson() {
    const active = one('[data-shot][aria-pressed=true]');
    const src = imgs[active.dataset.shot + (phone.matches ? 'M' : '')];
    if (shot.getAttribute('src') !== src) shot.src = src;
    if (zoom.open) one('img', zoom).src = src;
  }
  phone.addEventListener('change', matchLesson);
  matchLesson();
  one('#enlarge').onclick = () => {
    const full = one('img', zoom);
    full.src = shot.src;
    full.alt = shot.alt;
    zoom.showModal();
    const frame = one('.zoom-view', zoom);
    frame.scrollLeft = (frame.scrollWidth - frame.clientWidth) / 2;
  };

  return {
    get started() {
      return started;
    },
    get manual() {
      return filmManual;
    },
    get appOpen() {
      return appOpen;
    },
    scan: scanFilm,
    release,
    canScan,
    stopPreview() {
      if (filmManual) return;
      goal = -1;
      if (started) {
        clearSource();
        media.pause();
        media.removeAttribute('src');
        media.load();
      }
    },
  };
}
