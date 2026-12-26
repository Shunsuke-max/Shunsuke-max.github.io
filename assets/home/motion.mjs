import { one, all, phone, reduce } from './dom.mjs';
import { makeThread } from './thread.mjs';
import { makeSeam, setupCatalogue } from './etchings.mjs';
import { setupFilm } from './film.mjs';

export function startMotion(selection) {
  const film = setupFilm(() => enlargeFilm(0));
  /* Every frame can be revisited, in either direction. A native scroll offset
   is the single clock. There are no wheel, swipe or touchmove handlers. */
  const header = one('.mast'),
    hero = one('#home');
  const root = document.documentElement,
    PI = Math.PI;
  const sat = (x) => Math.max(0, Math.min(1, x)),
    S = (t) => ((t = sat(t)), t * t * (3 - 2 * t));
  const works = one('#works'),
    fold = one('#structure'),
    flight = one('#world-flight');
  const timeRail = one('#course'),
    notes = one('#research'),
    index = one('#all'),
    list = one('.catalog'),
    links = all('a', list);
  const catalogue = setupCatalogue(links);
  const set = (el, n, v) => {
    if (el.style.getPropertyValue(n) !== String(v)) el.style.setProperty(n, v);
  };
  const canvas = document.createElement('canvas');
  canvas.id = 'swell';
  canvas.setAttribute('aria-hidden', 'true');
  hero.append(canvas);
  const ink = canvas.getContext('2d');
  const ring = one('#wreath'),
    pen = ring.getContext('2d');
  const story = all('.track');
  const segments = [works, ...story].map((el, i) => ({ i, el, stage: el.firstElementChild, lock: false }));
  const thread = makeThread(story[0]);
  segments[2].seam = makeSeam(story[1], 'arc');
  segments[3].seam = makeSeam(story[2], 'voice');
  segments[4].seam = makeSeam(story[3], 'reply');
  let cinema = null;
  let later = 0,
    needsMeasure = true,
    head = 0,
    H = 0,
    W = 0,
    heroH = 0,
    docTravel = 0,
    priorSwell = -1,
    priorLoop = -1;
  let sw = 0,
    sh = 0;
  function queue() {
    if (!later) later = requestAnimationFrame(scrollFrame);
  }
  function measure() {
    needsMeasure = true;
    queue();
  }
  function sizeTracks() {
    W = root.clientWidth;
    H = innerHeight;
    head = header.offsetHeight;
    heroH = hero.offsetHeight;
    docTravel = Math.max(1, root.scrollHeight - H);
    for (const sec of segments) {
      const { el, stage, i } = sec;
      const h = stage.offsetHeight;
      sec.height = h;
      sec.hold = el.offsetHeight - h;
      // On a short screen let the heading travel above the viewport so the
      // interactive area itself stays in reach.
      // Expanded notes flow directly under the header. Their extra height
      // must not move the sticky inset or create another stretch of dead travel.
      const overshoot = el.style.getPropertyValue('--rest') ? 0 : Math.max(0, h + head - H);
      sec.pin = head - Math.round(overshoot * (i > 0 && phone.matches ? 0.91 : 0.56));
      if (!reduce.matches) set(el, '--pin', sec.pin + 'px');
      else el.style.removeProperty('--pin');
    }
    if (!reduce.matches) {
      thread.layout();
      if (specimen.el.style.getPropertyValue('--rest')) fold.reframe?.();
    }
    const ringScale = Math.min(1, (ring.clientWidth * Math.max(devicePixelRatio, 1.6)) / 1180);
    if (ringScale && ring.width !== Math.round(1180 * ringScale)) {
      ring.width = Math.round(1180 * ringScale);
      ring.height = Math.round(800 * ringScale);
      pen?.setTransform(ringScale, 0, 0, ringScale, 0, 0);
      priorLoop = -1;
    }
    if (ink && !reduce.matches) {
      sw = canvas.clientWidth;
      sh = canvas.clientHeight;
      const r = Math.min(2, devicePixelRatio, 2090 / Math.max(1, sw));
      canvas.width = Math.ceil(sw * r);
      canvas.height = Math.ceil(sh * r);
      ink.setTransform(r, 0, 0, r, 0, 0);
      priorSwell = -1;
    }
    // The centre of the movie follows a straight path into the column grid.
    const box = one('.feature-media').getBoundingClientRect();
    const maxWidth = Math.min(W * 0.93, ((H - head - 121) * 16) / 9, box.width * 1.61);
    const fit = Math.max(0, maxWidth - box.width);
    cinema = {
      width: box.width,
      range: fit,
      dx: W / 2 - (box.left + box.width * 0.5),
      active: W >= 930 && fit >= box.width * 0.2 && !phone.matches,
    };
    needsMeasure = false;
  }
  // A selection survives small scroll adjustments. Resume on deliberate
  // vertical travel, without swallowing native gestures or changing floors.
  function engage(sec) {
    if (reduce.matches) {
      if (sec.i === 1) fold.takeOver?.();
      return;
    }
    sec.lock = true;
    sec.manualY = scrollY;
    if (sec.i === 1) {
      fold.takeOver?.();
    }
  }
  const specimen = segments[1],
    world = segments[2];
  // Keep the distance already travelled, but never ask the reader to
  // scroll through a stationary panel. This also preserves the anchor
  // when switching media in the middle of a pinned sequence.
  function updateRest(sec) {
    const still = one('details[open]', sec.stage) || (sec.i === 2 && flight.hidden) || (sec.i === 3 && film.appOpen);
    if (still && !reduce.matches) {
      const used = Math.max(0, header.offsetHeight - sec.el.getBoundingClientRect().top);
      set(sec.el, '--rest', Math.min(used, sec.hold ?? used) + 'px');
      set(sec.stage, '--stage-y', '0px');
      set(sec.stage, '--type-y', '0px');
      set(sec.stage, '--fig-y', '0px');
      if (sec.i === 3) enlargeFilm(0);
    } else sec.el.style.removeProperty('--rest');
    measure();
  }
  for (const sec of segments.slice(1)) {
    one('details', sec.stage).addEventListener('toggle', () => updateRest(sec));
  }
  for (const [sec, panel] of [
    [world, flight],
    [segments[3], one('#lesson')],
  ]) {
    new MutationObserver(() => updateRest(sec)).observe(panel, { attributes: true, attributeFilter: ['hidden'] });
  }
  fold.addEventListener('turn-model', () => engage(specimen));
  fold.addEventListener(
    'pointerdown',
    (e) => {
      if (e.pointerType !== 'touch') engage(specimen);
    },
    true
  );
  fold.addEventListener(
    'keydown',
    (e) => {
      if (/^(Home|ArrowLeft|ArrowRight|ArrowUp|ArrowDown)$/.test(e.key)) engage(specimen);
    },
    true
  );
  specimen.stage.addEventListener(
    'click',
    (e) => {
      // The zoom and overlay controls read the prior view before dismissing it.
      if (e.target.closest('#inspect-difference, #overlay')) {
        specimen.lock = true;
        specimen.manualY = scrollY;
      } else if (e.target.closest('button')) engage(specimen);
    },
    true
  );
  flight.addEventListener('input', () => engage(world));
  flight.addEventListener('sample-time', () => engage(world));
  flight.addEventListener('click', (e) => {
    if (e.target.closest('[data-step], [data-floor], .world-reset, .world-play')) engage(world);
  });
  /* A pleated edge moves across the page. Strands are sampled on a pair
   of ruled surfaces, with the carmine thread continuing over the fold. */
  function swell(t) {
    if (!ink || priorSwell === t || !sw || !sh) return;
    priorSwell = t;
    ink.clearRect(0, 0, sw, sh);
    const h = Math.sin(PI * t) ** 1.24;
    if (h < 0.002) return;
    const count = Math.ceil(Math.min(160, sw / 4)),
      lines = Math.min(116, Math.round(58 + sw * 0.041));
    const X = sw / count,
      Y = sh * h;
    const spine = new Float32Array(count + 1),
      span = new Float32Array(count + 1),
      bias = new Float32Array(count + 1);
    for (let i = 0; i <= count; i++) {
      const u = i / count,
        a = (u * 0.93 + 0.66 * t - 0.39) * 2 * PI,
        b = 5.2 * u - 3.22 * t;
      spine[i] = sh - Y * (0.45 + 0.214 * Math.sin(a) + 0.07 * Math.sin(2 * a - 1.25));
      span[i] = Y * (0.035 * Math.cos(2 * a) + 0.202 * Math.sin(b + 0.2));
      bias[i] = Y * 0.112 * Math.cos(6.2 * u + 4.5 * t);
    }
    function strand(v) {
      ink.beginPath();
      for (let i = 0; i <= count; i++) {
        const y = spine[i] + span[i] * v + bias[i] * (1 - v * v);
        ink.lineTo(i * X, y);
      }
    }
    strand(0.13);
    ink.lineTo(sw, sh + 2);
    ink.lineTo(0, sh + 2);
    ink.closePath();
    const fog = ink.createLinearGradient(0, sh - Y * 0.65, 0, sh);
    fog.addColorStop(0, '#e7f7f5');
    fog.addColorStop(1, '#e5f7f5');
    ink.fillStyle = fog;
    ink.fill();
    const fine = ink.createLinearGradient(0, sh * 0.5, sw, sh * 0.4);
    fine.addColorStop(0, '#0c776f');
    fine.addColorStop(0.26, '#48b1a7');
    fine.addColorStop(0.54, '#00605e');
    fine.addColorStop(0.72, '#66c4ab');
    fine.addColorStop(1, '#07525b');
    ink.lineWidth = 0.96;
    for (let j = 0; j < lines; j++) {
      const v = -1 + (2 * j) / (lines - 1);
      strand(v);
      ink.strokeStyle = j % 12 === 1 ? '#fffffc' : fine;
      ink.globalAlpha = h * (0.12 + (0.23 * (v + 1)) / 2 + 0.16 * Math.sin(j * 0.037 + t * 4) ** 2);
      ink.stroke();
    }
    for (const [w, color] of [
      [4, '#f1f7edbb'],
      [1.45, '#e26849'],
      [0.55, '#f8936f'],
    ]) {
      ink.globalAlpha = h;
      ink.lineWidth = w;
      ink.strokeStyle = color;
      strand(0.83 + Math.sin(PI * t * 1.6) * 0.36);
      ink.stroke();
    }
    ink.globalAlpha = 1;
  }
  /* Ending: two turns of a twisted transparent band. Its section rotates
   around the local axis as the last lines of the catalogue slide past. */
  function drawLoop(t) {
    if (!pen || t === priorLoop) return;
    priorLoop = t;
    const { sin, cos } = Math;
    const c = pen,
      n = 144,
      count = 92;
    const form = S(t),
      roll = (1 - form) * 1.55,
      ca = cos(roll),
      sa = sin(roll);
    const ar = new Float32Array(6 * (n + 1));
    c.clearRect(0, 0, 1180, 800);
    // After one turn the section is inverted. Opposite samples already
    // draw the second half of each filament; trace only the red one twice.
    for (let i = 0; i <= n; i++) {
      const u = (i / n) * PI * 2,
        v = u + roll * 1.4;
      const x = (1.04 + 0.132 * cos(3 * u + 0.3)) * cos(u),
        y = (0.55 + 0.07 * cos(u * 2)) * sin(u) + 0.097 * cos(u * 2 - 0.4),
        z = 0.39 * sin(u + 0.15);
      const j = i * 6,
        a = v * 1.5;
      ar[j] = x * ca + z * sa;
      ar[j + 1] = y * (1 - 0.22 * sa) + 0.16 * x * sa;
      ar[j + 2] = 0.27 * cos(u) * cos(a) * ca + 0.23 * sa * sin(a);
      ar[j + 3] = 0.224 * sin(a);
      ar[j + 4] = -0.27 * cos(u) * sin(a) * ca + 0.23 * sa * cos(a);
      ar[j + 5] = 0.224 * cos(a);
    }
    function path(r, k, join = false) {
      const p = r * cos(k),
        q = r * sin(k);
      if (!join) c.beginPath();
      for (let i = 0; i <= n; i++) {
        const j = i * 6;
        const x = ar[j] + ar[j + 2] * p + ar[j + 4] * q,
          y = ar[j + 1] + ar[j + 3] * p + ar[j + 5] * q;
        c.lineTo(554 + 385 * (x + 0.35 * y), 430 + 399 * (y - 0.35 * x));
      }
    }
    for (let j = 0; j < count; j++) {
      const k = (j / count) * 2 * PI,
        d = 0.5 + 0.5 * sin(k);
      path(0.76 + 0.2 * sin(4 * k), k);
      c.strokeStyle = 'rgba(6,' + ((96 + 68 * d) | 0) + ',' + ((100 + 66 * d) | 0) + ',' + (0.49 + 0.34 * d) + ')';
      c.lineWidth = 1.8;
      c.stroke();
    }
    path(1.105, 2.73);
    path(1.105, 2.73 + PI, true);
    for (const [w, color] of [
      [7.5, '#fffcf5ba'],
      [3.6, '#ed6745'],
      [1, '#f9ae7e'],
    ]) {
      c.strokeStyle = color;
      c.lineWidth = w;
      c.stroke();
    }
  }
  function enlargeFilm(t) {
    const ref = segments[3].stage;
    const amount = !cinema?.active || film.appOpen || !film.canScan() ? 0 : S((t - 0.016) / 0.332) * S((1 - t) / 0.282);
    const k = (amount * (cinema?.range || 0)) / 2;
    const x = amount * (cinema?.dx || 0),
      rise = (k * 9) / 16;
    set(ref, '--view-width', k.toFixed(2) + 'px');
    set(ref, '--view-x', x.toFixed(2) + 'px');
    set(ref, '--view-y', rise.toFixed(2) + 'px');
    set(ref, '--view-zoom', String(1 + (2 * k) / Math.max(1, cinema?.width || 1)));
    set(ref, '--view-out', String(1 - S(amount / 0.36)));
    set(ref, '--view-shift', (-amount * 110).toFixed(1) + 'px');
    ref.classList.toggle('wide-film', amount > 0.36);
  }
  // Ease both corners of native sticky travel. The correction is local
  // to each edge and is a pure function of scroll position, in either direction.
  function offset(local, hold, weight) {
    if (hold <= 1 || weight <= 0) return 0;
    const room = sat((H - 460) / 265);
    const b = Math.min(56, H * (0.016 + 0.042 * room), hold * 0.25);
    const ramp = (x) => (x < -b ? 0 : x > b ? x : (x + b) ** 2 / (4 * b));
    const distance = ramp(local) - ramp(local - hold);
    const drift = room * Math.min(H * (phone.matches ? 0.012 : 0.022), hold * 0.04);
    return distance - Math.min(hold, Math.max(0, local)) + weight * drift * (1 - (2 * distance) / hold);
  }
  function timeline(sec, rect) {
    const { stage, i, hold, pin } = sec;
    // An unopened speech study has no box. In particular, don't let a
    // zero rect at the origin look like a film that needs preloading.
    if (!rect.height) return;
    const local = pin - rect.top;
    if (i === 1) thread.follow(local);
    if (sec.seam && rect.top >= -H * 0.1 && rect.top <= H * 1.1) sec.seam(sat((H - rect.top) / Math.max(1, H - head)));
    const far = rect.bottom < 0 || rect.top > H;
    if (far) {
      sec.lock = false;
      if (i === 1) fold.release?.();
      if (i === 3 && film.manual) film.release();
      if (i === 3 && rect.top < H * 1.65 && rect.top > H && !film.started) film.scan(1.54);
      return;
    }
    const from = S(1 + local / (H * 0.74));
    const away = S((local - hold) / (H * 0.62));
    const p = sat(local / Math.max(hold, 1));
    const resting = sec.el.style.getPropertyValue('--rest');
    if (resting) return;
    const conversation = sec.el.dataset.track === 'offscript';
    // Slow the conversation down as both replies come into view. Keep the
    // lines moving together and give the rest of the page back on either side.
    const glide = conversation && hold > 1 ? Math.min(34, H * 0.04) * (1 - 2 * p) * (from - away) : 0;
    set(stage, '--stage-y', (offset(local, hold, from - away) + glide).toFixed(2) + 'px');
    if (conversation) {
      const enter = sat((H - rect.top) / Math.max(1, H - head));
      set(stage, '--incoming', (1 - S(enter / 0.68)).toFixed(3));
      set(stage, '--reply', (1 - S((enter - 0.24) / 0.61)).toFixed(3));
      return;
    }
    if (i === 0) {
      selection.follow(p);
      return;
    }
    set(stage, '--type-y', ((1 - from) * H * 0.083 - away * H * 0.062).toFixed(2) + 'px');
    set(stage, '--fig-y', ((1 - from) * H * 0.024 - away * H * 0.021).toFixed(2) + 'px');
    // A manual rotation survives the rest of the pass. Rewind to the
    // beginning (or leave the exhibit) to play the comparison again.
    if (sec.lock && Math.abs(scrollY - sec.manualY) > Math.min(90, H * 0.1) && (i !== 1 || local <= 1)) {
      sec.lock = false;
      if (i === 1) fold.release?.();
    }
    if (sec.lock) return;
    if (i === 1) {
      const turn = S((local + H * 0.77) / (H * 0.51));
      const k = Math.round(p * 4);
      // Let the magnifier arrive within a little over half a viewport.
      fold.scan?.(k, turn, Math.min(1, p * 1.24));
    } else if (i === 2) {
      // Stop at the comparison frame. A whole-viewport flick can skip the
      // short interval between emergence and the next bounce. The player
      // and scrubber still expose all frames in both recordings.
      const u = sat((local + H * .12) / (hold * .59 + H * .12));
      const t = u * .42 + S(u) * .58;
      if (!flight.hidden) flight.frameAt?.(t * .75);
    } else if (i === 3) {
      const u = sat((local + H * 0.027) / (hold + H * 0.076));
      // Keep both ends on a readable word. The full film is available on play.
      enlargeFilm(p);
      film.scan(1.54 + 7.56 * (u * 0.56 + S(u) * 0.44));
    }
  }
  function scrollFrame() {
    later = 0;
    if (needsMeasure) sizeTracks();
    if (reduce.matches) {
      drawLoop(1);
      return;
    }
    const sy = Math.max(0, scrollY),
      pos = segments.map((s) => s.el.getBoundingClientRect());
    const book = notes.getBoundingClientRect(),
      catalog = index.getBoundingClientRect(),
      rows = list.getBoundingClientRect(),
      tail = one('#about').getBoundingClientRect();
    const atEnd = docTravel - sy < 1;
    const total = sat(sy / docTravel);
    timeRail.style.transform = 'scaleX(' + total + ')';
    if (sy <= heroH + 1) {
      const v = sat(sy / Math.max(1, heroH));
      set(hero, '--drift', v * heroH * 0.17 + 'px');
      set(hero, '--lift', 1 + v * 0.2);
      set(hero, '--takeoff', -v * heroH * 0.11 + 'px');
      set(hero, '--button-opacity', 1 - S(v / 0.205));
      one('.flux-control').style.visibility = v >= 0.21 ? 'hidden' : 'visible';
      if (hero.moveLight) hero.moveLight(v);
      swell(v);
    }
    for (const seg of segments) timeline(seg, pos[seg.i]);
    if (book.bottom >= 0 && book.top <= H) {
      const v = sat((H - book.top) / (H + book.height));
      set(notes, '--tide-y', -11 + 22 * v + '%');
      set(notes, '--question-x', (1 - S(v * 2.22)) * Math.min(0.088 * W, 118) + 'px');
    }
    if (catalog.bottom >= 0 && catalog.top <= H) {
      const top = rows.top;
      const stride = rows.height / links.length;
      catalogue.follow((H + head) / 2 - top, stride);
      links.forEach((el, i) => {
        const reach = S((H - top - stride * i) / Math.min(0.24 * H, 200));
        set(el, '--row-y', (1 - reach) * 22 + 'px');
        set(el, '--closed', 0.056 + reach * 0.944);
      });
    }
    if (tail.top <= H + 60) {
      const travel = H - tail.top + 60,
        rest = docTravel - sy;
      drawLoop(atEnd ? 1 : sat(travel / Math.max(1, travel + rest)));
    }
  }
  function switchMotion() {
    root.classList.toggle('scroll-edition', !reduce.matches);
    for (const sec of segments.slice(1)) updateRest(sec);
    if (reduce.matches) {
      selection.reset();
      enlargeFilm(0);
      one('.flux-control').style.visibility = 'visible';
      if (!segments[1].lock) fold.scan?.(0, 1);
      if (!segments[2].lock) flight.frameAt?.(0.75);
      film.stopPreview();
      drawLoop(1);
    }
    measure();
  }
  reduce.addEventListener('change', switchMotion);
  navigator.connection?.addEventListener?.('change', () => {
    if (!film.canScan()) film.stopPreview();
    measure();
  });
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', measure);
  addEventListener('pageshow', measure);
  document.addEventListener('morphe-ready', queue);
  if ('ResizeObserver' in window) {
    const resize = new ResizeObserver(measure);
    for (const el of [header, document.body, hero, ...segments.map((s) => s.stage)]) resize.observe(el);
  }
  document.fonts?.ready.then(measure);
  measure();
}
