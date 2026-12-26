import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
// The interactive exhibits and all existing controls now live together in explore.html.
import './home.test.mjs';
const html=readFileSync('explore.html','utf8');
const paths=['assets/plume/cover.css','assets/plume/cover.js','assets/css/explore.css','assets/js/chain.mjs','assets/css/opening.css','assets/css/foldlens.css','assets/css/selected.css','assets/js/opening/index.mjs','assets/js/flux.js','assets/css/flux.css','assets/fonts/dm-sans.woff','assets/js/plate.mjs','assets/8znl.webp','assets/css/portfolio.css','assets/css/base.css','assets/css/exhibition.css','assets/js/exhibition.js','assets/morphe-favicon.png','assets/js/design.js',...["assets/css/design/stage.css","assets/css/design/atomic.css","assets/css/design/graph.css","assets/css/design/refinements.css"]];
const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
test('all local assets exist and are referenced',()=>{for(const p of paths){assert.ok(existsSync(p),p);assert.ok(html.includes(p),p);}assert.ok(existsSync('assets/data/8znl-ab.pdb'));assert.ok(readFileSync('assets/js/design/reference.mjs','utf8').includes('data/8znl-ab.pdb'));});
test('IDs are unique and internal anchors resolve',()=>{assert.equal(new Set(ids).size,ids.length);for(const m of html.matchAll(/\bhref="#([^"]+)"/g))assert.ok(ids.includes(m[1]),m[1]);});
test('JavaScript parses and literal element references resolve',()=>{for(const p of ['assets/js/chain-drawing.mjs',...paths.filter(p=>/\.m?js$/.test(p)),...readdirSync('assets/js/opening').filter(p=>p.endsWith('.mjs')).map(p=>'assets/js/opening/'+p),...readdirSync('assets/js/design').filter(p=>p.endsWith('.mjs')).map(p=>'assets/js/design/'+p)]){const js=readFileSync(p,'utf8');execFileSync(process.execPath,['--input-type=module','--check'],{input:js});for(const m of js.matchAll(/\b(?:by|get)\('([^']+)'\)/g))assert.ok(ids.includes(m[1]),m[1]);}});
test('existing exhibits and design controls remain present',()=>{for(const id of ['designJourney','design','designCanvas','designAutoplay','designNext','designReplay','designTimeStep','designEvalSummary','work-foldlens','work-ensemble','work-part5','work-design'])assert.ok(ids.includes(id),id);assert.ok(!ids.includes('experiments'));assert.ok(!ids.includes('scaleJourney'));assert.match(html,/lang="ja"/);});

test('Morphē is the visible brand, with matching descriptive metadata',()=>{
  assert.match(html,/<title>作品の詳細と3D展示 \| Shunsuke Asai · Morphē<\/title>/);
  assert.match(html,/<meta property="og:title" content="作品の詳細と3D展示 \| Shunsuke Asai · Morphē">/);
  assert.match(html,/<a class="wordmark" href="\.\/">Morphē<\/a>/);
  assert.doesNotMatch(html,/Curiosity Lab/i);
  assert.match(html,/<div class="design-top"><a href="\.\/#all">/);
});

test('scientific copy retains provenance and avoids opaque jargon',()=>{
  const js=readFileSync('assets/js/design.js','utf8');
  assert.match(html, /id="designDisclosure">説明用の模式図/);
  assert.match(html, /途中の動きは[^。]*演出です/);
  assert.match(js, /available \? evidence : '説明用の模式図'/);
  assert.match(html,/実際に結合するか[^。]*実験で確かめる必要があります/);
  assert.doesNotMatch(html+js,/棄却ゲート|模式偏差ライン|少しずつ誤差を取り除き/);
  assert.match(readFileSync('assets/js/design/copy.mjs','utf8'),/空間的に近いもの同士を線で結びます/);
  assert.match(html,/<link rel="icon"[^>]*morphe-favicon\.png/);
});
test('formula is in the source disclosure, not the main copy',()=>{
  assert.match(html,/<details class="design-sources">[\s\S]*?id="designFormula"/);
  assert.doesNotMatch(html,/id="designIntent"/);
  assert.match(html,/class="design-eval-key"/);
});
import './geometry.test.mjs';

import './reference.test.mjs';

test('the project index covers the portfolio exactly once, in reading order', () => {
  const groups = [...html.matchAll(/<nav class="work-list"[^>]*>([\s\S]*?)<\/nav>/g)].map(m => m[1]);
  assert.deepEqual(groups.map(s => s.match(/href="#work-/g)?.length), [4, 5]);
  const index = groups.join('\n');
  // The tenth exhibit lives on the homepage; the nine local entries still map 1:1.
  assert.equal((index.match(/href="\.\/#work-offscript"/g) || []).length, 1);
  assert.equal((index.match(/<a\b/g) || []).length, 10);
  const targets = [...index.matchAll(/href="#(work-[^"]+)"/g)].map(m => m[1]);
  const projects = [...html.matchAll(/<article [^>]*id="(work-[^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(targets, projects);
  assert.equal(targets.length, 9);
  assert.deepEqual(targets, ['foldlens', 'design', 'world', 'ensemble', 'speech', 'part5', 'gci', 'morphe', 'molecules'].map(id => 'work-' + id));
  assert.match(index, /水への溶けやすさ<\/strong><small>研究構想/);
  assert.match(html, /<meta property="og:image" content="https:\/\/shunsuke-max.github.io\/assets\/8znl.webp">/);
  assert.equal(html.match(/<h1\b/g).length, 1);
  for (const match of html.matchAll(/\baria-labelledby="([^"]+)"/g)) assert.ok(ids.includes(match[1]));
  for (const match of html.matchAll(/<img\b[^>]*>/g)) assert.match(match[0], /alt="[^"]+"/);
});

test('inference, untested research plans and demonstrations remain distinct', () => {
  const competition = html.split('id="work-design"')[1].split('</article>')[0];
  assert.match(competition, /RFdiffusion3 → ProteinMPNN → RF3/);
  assert.match(competition, /計算で検討した3つの例/);
  assert.doesNotMatch(competition, /研究構想|実験するなら、どの候補から/);
  const design = readFileSync('assets/js/design.js', 'utf8');
  assert.doesNotMatch(html + design, /proposal-title|研究計画へ/);
  assert.match(html.split('id="work-molecules"')[1], /09 \/ 研究構想[\s\S]*?比べる計画です/);
  assert.doesNotMatch(html, /今後の課題|公式提出・選抜の実績|AIによる推論は未実施|配列の8番目と46番目/);
  assert.doesNotMatch(html, /World-Model-2026|drive\.google\.com|\.ipynb|localhost|file:\/\//i);
});

test('case studies preserve the measurement context and do not conflate agreement with accuracy', () => {
  const fold = readFileSync('studies/foldlens/index.html', 'utf8');
  const ensemble = readFileSync('studies/ensemble/index.html', 'utf8');
  for (const value of ['0.60', '60.33', '11.0']) {
    assert.ok(html.includes(value) && fold.includes(value), value);
  }
  assert.match(fold, /どちらもAlphaFold 3による5つの予測/);
  assert.match(fold, /実験構造との比較は行っていません/);
  assert.match(fold, /AIとのやり取りは、あらかじめ収録/);
  assert.match(ensemble, /2\.2 Å未満/);
  assert.match(ensemble, /2\.02 Å[\s\S]+1\.62 Å/);
  assert.match(ensemble, /単独の構造100件/);
  assert.match(ensemble, /この差が結合によるものとは言えません/);
  assert.doesNotMatch(html, /接触位置が一致しました/);
  for (const name of ['EGFR', 'TfR1', 'KRAS G12D pMHC', 'FG-ARI', 'mBO', '輪郭の補正は推論時', '設定の選択と評価には同じ動画']) assert.ok(html.includes(name));
});

test('the world exhibit uses local illustrations and keeps them distinct from the exercise', async () => {
  const section = html.split('id="work-world"')[1].split('</article>')[0];
  assert.match(section, /自作の3D映像による模式図/);
  assert.match(section, /STEVEの推論結果ではありません/);
  assert.match(section, /<img [^>]*loading="lazy"[^>]+overlap\.webp/);
  for (const file of ['world.css', 'world.mjs', 'scene.mjs', 'overlap.webp', 'ball.webp', 'ring.webp']) {
    assert.ok(existsSync('assets/world/' + file), file);
  }
  const { pose } = await import('../assets/world/scene.mjs');
  assert.ok(pose(0).wheel.x < pose(0).ball.x);
  assert.ok(pose(1).wheel.x > pose(1).ball.x);
  for (let i = 0; i <= 120; i++) {
    const { wheel, ball } = pose(i / 120);
    assert.ok(Number.isInteger(wheel.tile) && wheel.tile >= 0 && wheel.tile < 8);
    for (const object of [wheel, ball]) {
      assert.ok(Math.abs(object.x) + object.size / 2 < 8 / 9);
      assert.ok(object.y > object.size / 2 && object.y + object.size / 2 < 1);
    }
  }
});

test('one observed launch and forecast, two recorded rebound conditions', () => {
  const replay = JSON.parse(readFileSync('assets/world/runs.json', 'utf8'));
  const { cutoff, hz, observed, forecast, normal, soft } = replay;
  assert.equal(observed.length, cutoff + 1);
  assert.equal(cutoff / hz, .3);
  assert.equal(forecast.length / hz, .9);
  for (const path of [normal, soft]) {
    assert.equal(path.length, forecast.length);
    assert.ok(path.every(([x, z]) => Number.isFinite(x) && z >= replay.radius));
  }
  const contact = normal.findIndex((point, i) => point[1] !== soft[i][1]);
  assert.ok(contact > 0 && contact < forecast.length);
  assert.deepEqual(normal.map(p => p[0]), soft.map(p => p[0]));
  const i = Math.round(.9 * hz) - cutoff - 1;
  const cm = points => (100 * Math.hypot(...points[i].map((v, j) => v - forecast[i][j]))).toFixed(1);
  assert.deepEqual([cm(normal), cm(soft)], ['0.2', '45.9']);
  assert.match(html, /href="assets\/world\/forecast\.mp4"/);
  assert.equal(readFileSync('assets/world/forecast.mp4').toString('ascii', 4, 8), 'ftyp');
});

test('all article paths, fragment return links, published images and sitemap entries resolve', () => {
  const routes = ['', 'explore.html', 'studies/foldlens/', 'studies/ensemble/', 'en/', 'exhibition/'];
  const origin = 'https://shunsuke-max.github.io/';
  const sitemap = readFileSync('sitemap.xml','utf8');
  for (const route of routes) {
    const page = readFileSync(route.endsWith('.html') ? route : route+'index.html','utf8');
    assert.ok(sitemap.includes('<loc>'+origin+route+'</loc>'));
    assert.ok(page.includes('<link rel="canonical" href="'+origin+route+'">'));
    for (const [,value] of page.matchAll(/\b(?:href|src)="([^"]+)"/g)) {
      const url = new URL(value, origin+route);
      if (url.origin+'/' !== origin || value.startsWith('https:')) continue;
      const file = url.pathname.slice(1) + (url.pathname.endsWith('/')?'index.html':'');
      assert.ok(existsSync(file), file);
      if (url.hash) assert.ok(readFileSync(file,'utf8').includes('id="'+url.hash.slice(1)+'"'),value);
    }
  }
  const gallery=readFileSync('assets/js/exhibition.js','utf8');
  assert.equal(new Set((html+gallery).match(/https:\/\/raw\.githubusercontent\.com\/Shunsuke-max\/[\w-]+\/[a-f0-9]{40}\/assets\/[\w.-]+/g)).size,9);
  assert.doesNotMatch(html+gallery, /raw\.githubusercontent\.com\/[^"]+\/main\//);
});

test('all nine pinned gallery originals have local copies, including the other tabs', () => {
  const gallery = readFileSync('assets/js/exhibition.js', 'utf8');
  const names = new Set(Array.from((html + gallery).matchAll(
    /https:\/\/raw\.githubusercontent\.com\/Shunsuke-max\/[\w-]+\/[a-f0-9]{40}\/assets\/([\w.-]+)/g
  ), match => match[1]));
  assert.equal(names.size, 9);
  for (const name of names) {
    const file = readFileSync('assets/gallery/' + name);
    assert.ok(file.length > 1000);
    assert.equal(file[0], name.endsWith('.jpg') ? 0xff : 0x89);
  }
  assert.doesNotMatch(html, /<img\b[^>]*\bsrc="https:\/\/raw\.githubusercontent\.com\//);
});

test('printed intervals match the four published RMSD summaries', () => {
  const page = readFileSync('studies/foldlens/index.html','utf8');
  const cells = [...page.matchAll(/<td>([\d.]+) Å<span class="interval" aria-hidden="true" style="--lo:([\d.]+)%;--hi:([\d.]+)%;--median:([\d.]+)%"/g)];
  const spans = [...page.matchAll(/<td>([\d.]+)–([\d.]+)<\/td>/g)];
  assert.equal(cells.length,4);
  assert.equal(spans.length,4);
  for (const [index,cell] of cells.entries()) {
    const maximum = index % 2 ? 70 : 1;
    const percent = value => Math.round(Number(value) / maximum * 10000) / 100;
    assert.deepEqual(cell.slice(2).map(Number), [spans[index][1], spans[index][2], cell[1]].map(percent));
  }
});

test('the mark, renderer and display font are self-hosted', async () => {
  assert.ok(existsSync('assets/pleat.svg'));
  const { weave } = await import('../assets/js/pleat.mjs');
  assert.equal(typeof weave, 'function');
  assert.ok(!html.includes('fonts.googleapis.com'));
});

test('Tide retains local posters, muted inline playback and alternate encodings', () => {
  assert.ok(existsSync('assets/fonts/OFL-DMSans.txt'));
  assert.ok(html.includes('data-flux="tide"'));
  assert.ok(html.includes('aria-controls="film-tide"'));
  const tag = html.match(/<video id="film-tide"[^>]*>/)[0];
  for (const attribute of ['muted', 'loop', 'playsinline', 'preload="none"']) assert.ok(tag.includes(attribute));
  assert.doesNotMatch(tag, /src=|autoplay/);
  for (const suffix of ['.webp', '-small.webp', '.mp4', '-small.mp4', '.webm']) {
    const file = 'assets/flux/tide' + suffix;
    assert.ok(existsSync(file), file);
    if (suffix.endsWith('webp')) assert.ok(html.includes(file), file);
  }
});

test('Plume gives the whole portfolio one entry point and keeps FoldLens reachable', () => {
  const cover = html.split('id="home"')[1].split('</section>')[0];
  assert.equal(cover.match(/<a /g)?.length, 1);
  assert.match(cover, /Curiosity<br>in motion<span class="period">\./);
  assert.doesNotMatch(cover, /<p[ >]/);
  assert.doesNotMatch(html, /薬学を学びながら/);
  assert.match(cover, /href="#works" data-way="works">作品を見る/);
  assert.match(html, /href="#foldlens">5つの予測を見比べる/);
  assert.match(html, /<nav id="site-nav"[^>]*>\s*<a href="#works" data-way="works">作品/);
  assert.match(html, /aria-controls="site-nav"[^>]*aria-expanded="false"/);
  assert.match(cover, /<canvas id="plume-light"/);
  assert.match(cover, /aria-controls="plume-light"/);
  assert.doesNotMatch(cover, /<video|assets\/flux\/plume/);
  const css = readFileSync('assets/plume/cover.css', 'utf8');
  for (const name of ['list.svg', 'x.svg', 'arrow-right.svg']) {
    assert.ok(css.includes(name) && existsSync('assets/plume/' + name), name);
  }
});

test('Plume artwork, thread and transition stay registered in both orientations', async () => {
  const { profiles, point } = await import('../assets/plume/paths.mjs');
  for (const [name, shape] of Object.entries(profiles)) {
    const file = 'assets/plume/plume-' + name + '.webp';
    const bytes = readFileSync(file);
    assert.equal(bytes.toString('ascii', 12, 16), 'VP8 ');
    assert.deepEqual([bytes.readUInt16LE(26),bytes.readUInt16LE(28)], [shape.w, shape.h]);
    assert.ok(html.includes(file + '" width="' + shape.w + '" height="' + shape.h + '"'));
    for (const path of [shape.thread, shape.crest, shape.stream, shape.curl, shape.fold]) {
      for (let k = 0; k < path[0].length; k++) {
        assert.equal(point(path,0,k), path[0][k]);
        assert.equal(point(path,1,k), path.at(-1)[k]);
        for (let i = 1; i < 100; i++) assert.ok(Number.isFinite(point(path,i/100,k)));
      }
    }
  }
});

test('opening camera, display paths and local plates are complete', async () => {
  const { path } = await import('../assets/js/opening/camera.mjs');
  const { frameUrl } = await import('../assets/js/opening/data.mjs');
  assert.equal(path.marks.length, 3 * path.N + 1);
  assert.equal(readdirSync('assets/opening/frames').length, path.marks.length);
  for (const [index, mark] of path.marks.entries()) {
    assert.ok(mark.every(Number.isFinite));
    assert.ok(existsSync(new URL(frameUrl(index))));
  }
  for (const file of ['aperture.webp', 'helix.webp', 'tide.webp', 'portal.webp', 'terms.md']) {
    assert.ok(existsSync('assets/opening/' + file));
    assert.ok(html.includes('assets/opening/' + file));
  }
  assert.equal(readFileSync('assets/opening/guide.bin').byteLength, 16 * 3 * 192 * 9 * 2);
  assert.equal(readFileSync('assets/opening/display.bin').byteLength, 5 * 2962 * 7 * 2);
  assert.doesNotMatch(html, /data:(image|video)\/\w+;base64/);
});

test('the first FoldLens view invites interaction before introducing measurements', () => {
  const overview = html.split('id="edition"')[1].split('id="show"')[0];
  for (const action of ['5つの予測を重ねる', 'もっと近づく', '1つずつ見る']) {
    assert.ok(overview.includes(action));
  }
  assert.doesNotMatch(overview, /RMSD|PAE| Å/);
  assert.match(html, /href="#chain"/);
  assert.match(html, /id="chain-range"[^>]+aria-label="鎖の折りたたみ具合"/);
});
