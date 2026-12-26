// Optional asset refresh, run from the repository root with the local site
// on :4173. Requires ffmpeg and Playwright. No audio decoding on page load.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const pcm = execFileSync('ffmpeg', [
  '-loglevel', 'error', '-i', 'assets/home/audio/decline-choice-b.mp3',
  '-ac', '1', '-ar', '16000', '-f', 's16le', 'pipe:1',
]);
// RMS in 20 ms windows. Only the relative energy is used in the sculpture.
const levels = [];
for (let i = 0; i + 640 <= pcm.length; i += 640) {
  let energy = 0;
  for (let j = 0; j < 640; j += 2) energy += pcm.readInt16LE(i + j) ** 2;
  levels.push(Math.sqrt(energy / 320));
}
const peak = Math.max(...levels);
if (!peak) throw new Error('The selected clip contains no voice');
const data = levels.map(v => Math.round(255 * v / peak));
const rows = [];
for (let i = 0; i < data.length; i += 20) rows.push('  ' + data.slice(i, i + 20).join(', ') + ',');
writeFileSync('assets/home/voice.mjs', [
  '// Derived from decline-choice-b.mp3 by experiments/offscript-voice.mjs.',
  'export const voiceLevels = new Uint8Array([', ...rows, ']);', '',
].join('\n'));

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  await page.goto('http://127.0.0.1:4173/');
  const webp = await page.evaluate(async () => {
    const { createSilk } = await import('/assets/home/forms.mjs');
    const runs = await fetch('/assets/world/runs.json').then(r => r.json());
    const canvas = document.createElement('canvas');
    canvas.width = 1320;
    canvas.height = 1135;
    createSilk(canvas, runs.observed.concat(runs.soft)).paint(2);
    return canvas.toDataURL('image/webp', 0.95);
  });
  if (!webp.startsWith('data:image/webp;base64,')) throw new Error('WebP export failed');
  writeFileSync('assets/home/images/voice.webp', Buffer.from(webp.split(',')[1], 'base64'));
} finally {
  await browser.close();
}
