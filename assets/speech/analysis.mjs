// HuBERT emits one frame every 20 ms. The worker trims long quiet edges,
// so include the trim when mapping its estimates back onto the waveform.
const rate = 16000;
const margin = .2;

export function contrast(result, padding = 0) {
  const [onset, vowel] = result.details[2]?.observed ?? [];
  const i = result.actual.indexOf(onset);
  if (!['L', 'R'].includes(onset) || vowel !== 'AY' || result.actual[i + 1] !== 'AY') return null;
  // Allow weak or missing sounds, but don't force a choice for unrelated
  // speech, an isolated word, multiple onsets, or a different ending.
  if (result.distance > (onset === 'R' ? 3 : 2) || i < 2 ||
      result.actual.filter(p => p === 'L' || p === 'R').length !== 1 ||
      !['', 'T'].includes(result.actual.slice(i + 2).join(' '))) return null;
  const offset = result.audio.trimmedLeadMs / 1000 - padding;
  const start = offset + .02 * result.frames[i].startFrame;
  const end = offset + .02 * result.frames[i + 1].startFrame;
  const last = offset + .02 * (result.frames.at(-1).endFrame + 1);
  return { onset, region: [start, end], from: Math.max(0, start - .025), to: last + .12 };
}

// Submitting a different clip is the only way to change the input. Both
// choices use the same reference, independent of which button was pressed.
let worker, idle;
export function releaseModel() {
  clearTimeout(idle);
  worker?.terminate();
  worker = null;
}

export async function analyze(buffer, signal, progress) {
  // Recordings can start at the very first sample. Keep a known margin
  // on either side so the worker doesn't need to add its own edge padding.
  const offline = new OfflineAudioContext(1, Math.ceil((buffer.duration + margin * 2) * rate), rate);
  const input = offline.createBufferSource();
  input.buffer = buffer;
  input.connect(offline.destination);
  input.start(margin);
  const mono = await offline.startRendering();
  if (signal.aborted) return;
  const stages = {
    lexicon: '発音辞書を準備中', runtime: 'AIを準備中', download: 'モデルを確認中',
    init: 'モデルを起動中', infer: '音声を分析中'
  };
  const result = await new Promise((resolve, reject) => {
    clearTimeout(idle);
    worker ??= new Worker(new URL('./recognize.mjs', import.meta.url), { type: 'module' });
    let timer;
    const finish = (error, data) => {
      clearTimeout(timer);
      signal.removeEventListener('abort', cancel);
      worker.onmessage = worker.onerror = worker.onmessageerror = null;
      if (error) {
        releaseModel();
        reject(error);
      } else {
        idle = setTimeout(releaseModel, 45000);
        resolve(data);
      }
    };
    const cancel = () => finish(new Error('分析を中止しました。'));
    const fail = () => finish(new Error('AIを準備できませんでした。接続を確認して、もう一度お試しください。'));
    function resetTimer() {
      clearTimeout(timer);
      timer = setTimeout(fail, 90000);
    }
    signal.addEventListener('abort', cancel);
    resetTimer();
    worker.onerror = event => { event.preventDefault(); fail(); };
    worker.onmessageerror = fail;
    worker.onmessage = ({ data }) => {
      resetTimer();
      if (data.type === 'progress') progress('モデル取得中 ' + (data.percent ?? 0) + '%');
      if (data.type === 'status') progress(stages[data.stage] || '準備中');
      if (data.type === 'result') finish(null, data);
      if (data.type === 'error') {
        if (data.recoverable) finish(new Error(data.message));
        else fail();
      }
    };
    const samples = mono.getChannelData(0).slice();
    worker.postMessage({ type: 'analyze', id: 1, text: 'Is it light?', samples }, [samples.buffer]);
  });
  return contrast(result, margin);
}
