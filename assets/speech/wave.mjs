// Bounds of the L/R region in the two Kokoro recordings. Estimated from
// HuBERT's consonant and following AY onsets (20 ms frames + 180 ms lead).
const contrast = { light: [0.60, 0.70], right: [0.64, 0.72] };

export function drawWave(canvas, buffer, key, region) {
  const scale = Math.min(3, devicePixelRatio);
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (!width || !height) return;
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  const y = height / 2;
  ctx.strokeStyle = '#d7e3df';
  ctx.beginPath();
  ctx.moveTo(0, y);
  ctx.lineTo(width, y);
  for (let i = 0; i <= 40; i++) {
    const x = i * width / 40;
    const tick = i % 5 ? 2 : 6;
    ctx.moveTo(x, height);
    ctx.lineTo(x, height - tick);
  }
  ctx.stroke();
  if (!buffer) return;
  const pcm = buffer.getChannelData(0);
  const [a, b] = (region || contrast[key] || [0, 0]).map(t => width * t / buffer.duration);
  ctx.fillStyle = '#faebe1';
  ctx.fillRect(a, 0, b - a, height - 10);

  // The envelope and fine strokes both come from the current audio buffer.
  const step = width < 420 ? 1.8 : 2.2;
  const n = Math.ceil(width / step);
  const peaks = new Float32Array(n);
  let max = 0.025;
  for (let i = 0; i < pcm.length; i++) {
    const bin = Math.floor(i * n / pcm.length);
    peaks[bin] = Math.max(peaks[bin], Math.abs(pcm[i]));
    max = Math.max(max, peaks[bin]);
  }
  ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5) * width / n;
    const amp = (peaks[i] / max) ** .72 * (y - 10);
    const accent = x >= a && x < b;
    ctx.strokeStyle = accent ? '#af4924' : '#05665f';
    ctx.lineWidth = step * .57;
    ctx.beginPath();
    ctx.moveTo(x, y - amp);
    ctx.lineTo(x, y + amp);
    ctx.stroke();
  }
}
