import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const home = readFileSync('index.html', 'utf8');
const ids = [...home.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
const scripts = readdirSync('assets/home').filter((name) => name.endsWith('.mjs'));

test('the new home keeps a single heading, social metadata, unique IDs and all ten works', () => {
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
    ['foldlens', 'design', 'world', 'ensemble', 'speech', 'part5', 'gci', 'morphe', 'molecules', 'offscript']
  );
  const selected = home.split('class="selection-list"')[1].split('</nav>')[0];
  assert.deepEqual(
    [...selected.matchAll(/href="#work-(\w+)"/g)].map((m) => m[1]),
    ['foldlens', 'world', 'offscript']
  );
  assert.match(selected, /全10件/);
  assert.match(list, /#work-offscript[\s\S]+>10<\/span><b>Offscript/);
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
  for (const file of ['knot', 'rebound', 'voice', 'ramen', 'fold-overview']) {
    const path = 'assets/home/images/' + file + '.webp';
    assert.ok(home.includes(path));
    assert.equal(readFileSync(path).toString('ascii', 8, 12), 'WEBP');
  }
  assert.equal(readFileSync('assets/home/images/fold-tip.webp').toString('ascii', 8, 12), 'WEBP');
  for (const format of ['wide', 'tall']) {
    const clip = readFileSync('assets/speech/wonder-' + format + '.mp4');
    assert.equal(clip.toString('ascii', 4, 8), 'ftyp');
  }
  const video = home.match(/<video\b[^>]+>/)[0];
  assert.match(video, /preload="none"/);
  assert.doesNotMatch(video, /\bsrc=|autoplay/);
});

test('the film leads into a self-contained conversation, with the preview kept separate', () => {
  const film = home.split('id="work-speech"')[1].split('</article>')[0];
  const scene = home.split('id="work-offscript"')[1].split('</article>')[0];
  assert.match(film, /href="#work-offscript"/);
  assert.match(scene, /href="#work-speech"/);
  assert.match(scene, /href="https:\/\/shunsuke-max.github.io\/offscript-lp\/"/);
  assert.equal((scene.match(/class="continuation"/g) || []).length, 2);
  assert.ok(existsSync('assets/fonts/bodoni-moda-latin-500-italic.woff2'));
  assert.ok(existsSync('assets/fonts/OFL-BodoniModa.txt'));
});

test('voice clips stay local, optional, and paired with both replies', () => {
  for (const name of ['opening', 'choice-a', 'choice-b', 'reply-a', 'reply-b']) {
    assert.ok(readFileSync('assets/home/audio/decline-' + name + '.mp3').length > 1000);
  }
  assert.doesNotMatch(home, /<audio|\bsrc=["'][^"']+\.mp3/);
  assert.equal((home.match(/data-voice="[ab]"/g) || []).length, 2);
});

test('both contact links open the same public Google Form without publishing an editor address', () => {
  const links = [home, readFileSync('en/index.html', 'utf8')].map(page => {
    const matches = [...page.matchAll(/<a [^>]*href="(https:\/\/docs\.google\.com\/forms\/[^"]+)"[^>]*>/g)];
    assert.equal(matches.length, 1);
    const [tag, url] = matches[0];
    assert.match(tag, /target="_blank" rel="noopener noreferrer"/);
    assert.match(url, /^https:\/\/docs\.google\.com\/forms\/d\/e\/[\w-]+\/viewform$/);
    assert.doesNotMatch(page, /docs\.google\.com\/forms\/[^" ]+\/edit|@gmail\.com/i);
    return url;
  });
  assert.equal(links[0], links[1]);
});
