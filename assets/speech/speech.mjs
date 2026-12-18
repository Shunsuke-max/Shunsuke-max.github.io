import { analyze, releaseModel } from './analysis.mjs';
import { drawWave } from './wave.mjs';

const root = document.querySelector('.voice');
const find = selector => root.querySelector(selector);
const mic = find('[data-mic]');
const ai = find('[data-analyze]');
const remove = find('[data-delete]');
const players = [...root.querySelectorAll('[data-play]')];
const canvas = find('canvas');
const head = find('.voice-head');
const watch = find('[data-time]');
const source = find('[data-source]');
const result = find('.voice-result');
const message = find('.voice-message');
const limit = 4;
const supported = window.AudioContext && navigator.mediaDevices?.getUserMedia && window.AudioWorkletNode && 'audioWorklet' in AudioContext.prototype;
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const buffers = new Map();
const requests = new Map();
const answers = new Map();
let current = 'light';
let context, worklet, playback, capture, job;

function load(key) {
  if (buffers.has(key)) return Promise.resolve(buffers.get(key));
  if (!requests.has(key)) {
    const request = fetch(new URL(key + '.wav', import.meta.url))
      .then(response => {
        if (!response.ok) throw new Error();
        return response.arrayBuffer();
      })
      .then(bytes => new OfflineAudioContext(1, 1, 24000).decodeAudioData(bytes))
      .then(buffer => {
        buffers.set(key, buffer);
        return buffer;
      }).catch(() => { throw new Error('お手本を読み込めませんでした。もう一度お試しください。'); })
      .finally(() => requests.delete(key));
    requests.set(key, request);
  }
  return requests.get(key);
}

function showResult() {
  result.replaceChildren();
  if (capture || !answers.has(current)) return;
  const onset = answers.get(current)?.onset;
  if (!onset) {
    result.textContent = 'L と R を聞き分けられませんでした。もう一度、一文を話してみてください。';
    return;
  }
  const sound = document.createElement('b');
  sound.lang = 'en';
  sound.textContent = onset === 'L' ? 'L  ·  light' : 'R  ·  right';
  result.append('AIの聞き取り　', sound);
}

function draw() {
  const buffer = buffers.get(current);
  source.textContent = current === 'take' ? '自分の声' : 'お手本 · ' + current;
  watch.textContent = buffer ? buffer.duration.toFixed(2) + ' s' : '';
  drawWave(canvas, buffer, current, answers.get(current)?.region);
}

function render() {
  const recording = !!capture?.node;
  const busy = !!capture || !!job;
  for (const button of players) {
    const key = button.dataset.play;
    const active = playback?.button === button;
    const text = key === 'take' ? '自分の声' : 'Is it ' + key + '?';
    button.disabled = busy;
    button.setAttribute('aria-pressed', String(current === key));
    button.setAttribute('aria-label', text + (active ? ' の再生を停止' : ' を再生'));
    button.classList.toggle('is-playing', active);
  }
  find('.voice-take').hidden = !buffers.has('take') || !!capture;
  mic.disabled = !supported || !!job;
  mic.classList.toggle('is-recording', recording);
  mic.querySelector('span').textContent = recording ? '録音を停止' : capture ? '取り消す' :
    buffers.has('take') ? '録り直す' : '録音する';
  ai.disabled = !!capture || !window.Worker || !window.WebAssembly;
  const word = !capture && answers.get(current);
  const wordPlaying = playback?.button === ai;
  const label = job ? '分析を中止' : wordPlaying ? '再生を停止' : word ? '単語だけ聴く' : 'AIで聞き取る';
  ai.querySelector('span').textContent = label;
  ai.classList.toggle('is-playing', wordPlaying);
  const title = current === 'take' ? '自分の声' : 'お手本の ' + current;
  ai.setAttribute('aria-label', job ? label : label + '（' + title + '）');
  if (!job) find('#voice-download').textContent = ai.disabled && !capture ? 'この環境では利用できません' :
    word ? 'AIが聞き取った区間' : answers.size ? '端末内で分析' : '初回 約140 MB';
  if (!supported) find('#voice-limit').textContent = '録音は利用できません';
  if (!capture) draw();
  showResult();
}

function resume() {
  context ??= new AudioContext();
  return context.resume();
}

function stopPlaying() {
  if (!playback) return;
  const { node, frame } = playback;
  playback = null;
  cancelAnimationFrame(frame);
  if (node) {
    node.onended = null;
    node.stop();
    node.disconnect();
  }
  head.hidden = true;
}

async function play(button) {
  const same = playback?.button === button;
  stopPlaying();
  message.textContent = '';
  const word = button === ai && answers.get(current);
  if (!word) current = button.dataset.play;
  if (same) return render();
  const session = playback = { button };
  render();
  try {
    const [, buffer] = await Promise.all([resume(), load(current)]);
    if (session !== playback) return;
    draw();
    const node = context.createBufferSource();
    node.buffer = buffer;
    const start = context.currentTime;
    const from = word ? word.from : 0;
    const until = word ? Math.min(buffer.duration, word.to) : buffer.duration;
    if (word) {
      // A short fade avoids clicks when cutting into the middle of a word.
      const gain = context.createGain();
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(1, start + .006);
      gain.gain.setValueAtTime(1, start + until - from - .006);
      gain.gain.linearRampToValueAtTime(0, start + until - from);
      node.connect(gain).connect(context.destination);
    } else node.connect(context.destination);
    node.onended = () => {
      if (session !== playback) return;
      stopPlaying();
      render();
    };
    node.start(start, from, until - from);
    session.node = node;
    function tick() {
      if (session !== playback) return;
      const elapsed = Math.min(context.currentTime - start + from, until);
      head.hidden = motion.matches;
      head.style.left = (elapsed / buffer.duration * 100) + '%';
      watch.textContent = elapsed.toFixed(2) + ' / ' + buffer.duration.toFixed(2) + ' s';
      session.frame = requestAnimationFrame(tick);
    }
    tick();
  } catch {
    if (playback !== session) return;
    stopPlaying();
    message.textContent = '音声を再生できませんでした。もう一度お試しください。';
    render();
  }
}

const release = stream => stream?.getTracks().forEach(track => track.stop());

function discard() {
  buffers.delete('take');
  answers.delete('take');
  if (current === 'take') current = 'light';
}

function endCapture(keep) {
  if (!capture) return;
  const { stream, input, node, timer, pcm, count } = capture;
  capture = null;
  clearTimeout(timer);
  if (stream?.getAudioTracks()[0]) stream.getAudioTracks()[0].onended = null;
  release(stream);
  input?.disconnect();
  node?.disconnect();
  node?.port.close();
  if (keep && node) {
    if (count >= context.sampleRate * .3) {
      const take = context.createBuffer(1, count, context.sampleRate);
      take.copyToChannel(pcm.subarray(0, count), 0);
      buffers.set('take', take);
      current = 'take';
    } else message.textContent = '録音が短すぎました。もう一度お試しください。';
  }
  render();
}

async function record() {
  if (capture) return endCapture(true);
  stopPlaying();
  message.textContent = 'マイクの使用を許可してください。';
  const session = capture = {};
  render();
  try {
    const ready = resume();
    worklet ??= context.audioWorklet.addModule(new URL('./capture.mjs', import.meta.url))
      .catch(error => { worklet = null; throw error; });
    const permission = navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1 } }).then(stream => {
      if (capture !== session) release(stream);
      else session.stream = stream;
    });
    await Promise.all([ready, worklet, permission]);
    if (capture !== session) return;
    const input = session.input = context.createMediaStreamSource(session.stream);
    const node = session.node = new AudioWorkletNode(context, 'voice-capture', {
      channelCount: 1, channelCountMode: 'explicit', processorOptions: { seconds: limit }
    });
    const live = context.createBuffer(1, context.sampleRate * limit, context.sampleRate);
    session.pcm = live.getChannelData(0);
    session.count = 0;
    session.stream.getAudioTracks()[0].onended = () => {
      if (capture === session) endCapture(true);
    };
    node.onprocessorerror = () => {
      if (session !== capture) return;
      endCapture(false);
      message.textContent = '録音に失敗しました。お手本でも試せます。';
    };
    node.port.onmessage = ({ data }) => {
      if (capture !== session) return;
      session.pcm.set(data, session.count);
      session.count += data.length;
      const seconds = session.count / context.sampleRate;
      watch.textContent = seconds.toFixed(1) + ' / ' + limit + ' s';
      if (!motion.matches) drawWave(canvas, live);
      if (session.count >= live.length) endCapture(true);
    };
    input.connect(node).connect(context.destination);
    discard();
    message.textContent = '';
    source.textContent = '録音中';
    watch.textContent = '0 / ' + limit + ' s';
    drawWave(canvas);
    session.timer = setTimeout(() => { if (capture === session) endCapture(true); }, limit * 1000 + 150);
    render();
  } catch (error) {
    if (capture !== session) return;
    endCapture(false);
    message.textContent = error.name === 'NotAllowedError' ? 'マイクが許可されていません。お手本でも試せます。' :
      'マイクを使えませんでした。お手本でも試せます。';
  }
}

async function listen() {
  if (job) {
    job.abort();
    job = null;
    render();
    return;
  }
  if (answers.get(current)) return play(ai);
  stopPlaying();
  const task = job = new AbortController();
  message.textContent = '';
  const progress = text => { find('#voice-download').textContent = text; };
  answers.delete(current);
  render();
  progress('音声を準備中');
  try {
    const buffer = await load(current);
    if (task.signal.aborted) return;
    const answer = await analyze(buffer, task.signal, progress);
    if (!task.signal.aborted) answers.set(current, answer);
  } catch (error) {
    if (!task.signal.aborted) message.textContent = error.message;
  } finally {
    if (job === task) {
      job = null;
      render();
    }
  }
}

function reset() {
  stopPlaying();
  job?.abort();
  job = null;
  releaseModel();
  endCapture(false);
  discard();
  message.textContent = '';
  render();
}

if (window.AudioContext && window.OfflineAudioContext) {
  root.hidden = false;
  root.nextElementSibling.hidden = true;
  players.forEach(button => button.addEventListener('click', () => play(button)));
  mic.addEventListener('click', record);
  ai.addEventListener('click', listen);
  remove.addEventListener('click', () => { reset(); mic.focus({ preventScroll: true }); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) reset(); });
  window.addEventListener('pagehide', reset);
  // A visitor can jump to another exhibit without leaving this document.
  new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting && (capture || playback || job || buffers.has('take'))) reset();
  }).observe(root);
  const near = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    near.disconnect();
    load('light').then(() => { if (!capture && !playback) draw(); }).catch(() => {});
  }, { rootMargin: '180px' });
  near.observe(root);
  new ResizeObserver(() => { if (!capture && !playback) draw(); }).observe(canvas);
  render();
}
