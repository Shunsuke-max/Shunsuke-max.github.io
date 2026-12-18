import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const home = readFileSync('index.html', 'utf8');
const ids = [...home.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
const scripts = readdirSync('assets/home').filter((name) => name.endsWith('.mjs'));

test('the new home keeps a single heading, social metadata, unique IDs and all nine works', () => {
  assert.equal((home.match(/<h1\b/g) || []).length, 1);
  assert.match(home, /Curiosity[\s\S]*?in motion/);
  assert.match(home, /<title>Morphē \| Shunsuke Asaiのポートフォリオ<\/title>/);
  assert.match(home, /property="og:title" content="Morphē \| Shunsuke Asai/);
  assert.match(home, /rel="apple-touch-icon"/);
  assert.equal(new Set(ids).size, ids.length);
  for (const [, id] of home.matchAll(/\baria-(?:controls|labelledby|describedby)="([^"]+)"/g)) {
    for (const part of id.split(' ')) assert.ok(ids.includes(part), part);
  }
  const list = home.split('class="catalog"')[1].split('</nav>')[0];
  assert.deepEqual(
    [...list.matchAll(/href="(?:explore\.html)?#work-(\w+)"/g)].map((m) => m[1]),
    ['foldlens', 'design', 'world', 'ensemble', 'speech', 'part5', 'gci', 'morphe', 'molecules']
  );
  for (const [, id] of home.matchAll(/data-panel="([^"]+)"/g)) assert.ok(ids.includes('panel-' + id));
  for (const link of ['#foldlens', '#designJourney', '#work-speech'])
    assert.ok(home.includes('explore.html' + link));
  assert.doesNotMatch(home, /コンセプト映像|data:(?:image|video)\/\w+;base64|localhost|file:\/\//i);
});

test('home scripts parse, and the sculptures and on-demand media ship with the site', () => {
  for (const name of scripts) {
    const code = readFileSync('assets/home/' + name, 'utf8');
    execFileSync(process.execPath, ['--input-type=module', '--check'], { input: code });
    for (const [, file] of code.matchAll(/['"](assets\/[\w./-]+)['"]/g)) assert.ok(existsSync(file), file);
  }
  for (const file of ['knot', 'rebound', 'voice']) {
    const path = 'assets/home/images/' + file + '.webp';
    assert.ok(home.includes(path));
    assert.equal(readFileSync(path).toString('ascii', 8, 12), 'WEBP');
  }
  for (const format of ['wide', 'tall']) {
    const clip = readFileSync('assets/speech/wonder-' + format + '.mp4');
    assert.equal(clip.toString('ascii', 4, 8), 'ftyp');
  }
  const video = home.match(/<video\b[^>]+>/)[0];
  assert.match(video, /preload="none"/);
  assert.doesNotMatch(video, /\bsrc=|autoplay/);
});
