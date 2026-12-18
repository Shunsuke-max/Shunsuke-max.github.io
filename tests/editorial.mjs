import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
const require = createRequire(import.meta.url);
const base = 'http://127.0.0.1:4173/';
const routes = ['', 'explore.html', 'studies/foldlens/', 'studies/ensemble/', 'en/', 'exhibition/'];

async function accessibility(page) {
  await page.addScriptTag({path: require.resolve('axe-core/axe.min.js')});
  const issues = await page.evaluate(async () => {
    const result = await window.axe.run(document, {
      runOnly: {type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']},
      resultTypes: ['violations']
    });
    return result.violations.map(v => [v.id, v.impact, v.nodes.map(n => n.target.join(' '))]);
  });
  console.log('axe',page.url(),JSON.stringify(issues));
  return issues;
}

export async function editorial(browser) {
  const issues = [];
  for (const width of [1440,390,320]) {
    const page = await browser.newPage({viewport:{width,height:844},reducedMotion:'reduce'});
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.route('https://**', route => route.abort());
    for (const route of routes) {
      const res = await page.goto(base+route);
      assert.ok(res.ok(),route);
      assert.match(await page.title(),/Shunsuke Asai/);
      assert.equal(await page.locator('h1').count(),1);
      assert.equal(await page.locator('html').getAttribute('lang'),route==='en/'?'en':'ja');
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth+1),route+' at '+width);
      if (route && route !== 'en/' && route !== 'explore.html') {
        const lines = await page.locator('h1 span').evaluateAll(spans => spans.map(span =>
          Math.round(span.getBoundingClientRect().height / parseFloat(getComputedStyle(span).lineHeight))));
        assert.deepEqual(lines, [1,1], 'Keep Japanese title phrases intact at '+width+' '+route);
      }
      if (width===390) issues.push(...await accessibility(page));
    }
    await page.locator('a[href="../explore.html#designGeometry"]').click();
    await page.waitForFunction(() => document.querySelector('#design').dataset.designSource==='8ZNL');
    assert.equal(await page.locator('#design').getAttribute('data-design-step'),'2');
    assert.equal(await page.locator('#designGraphDistance').innerText(),'5.66 Å');
    if (width===390) issues.push(...await accessibility(page));
    assert.deepEqual(errors,[]);
    await page.close();
  }
  assert.deepEqual(issues.filter(([,severity])=>['serious','critical'].includes(severity)),[]);
}

export async function online(browser) {
  const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror', e=>errors.push(e.message));
  try {
    await page.goto(base+'explore.html',{waitUntil:'domcontentloaded'});
    const loaded=new Set();
    async function decode(selector) {
      const image=page.locator(selector);
      await image.scrollIntoViewIfNeeded();
      loaded.add(await image.evaluate(async img=>{
        await img.decode();
        if (!img.naturalWidth || img.hidden) throw new Error(img.src);
        return img.src;
      }));
    }
    await page.locator('[data-view="distances"]').press('Enter');
    await page.waitForFunction(() => document.querySelector('.plate-caption').textContent.includes('5.66 Å'));
    assert.equal(await page.locator('.structure').getAttribute('href'), '#designGeometry');
    assert.ok(await page.locator('#distances').isVisible());
    await page.locator('[data-view="structure"]').press('Space');
    assert.equal(await page.locator('.structure').getAttribute('href'), '#designJourney');
    assert.ok(await page.locator('.structure img').isVisible());
    await decode('.structure img');
    await decode('.ensemble-figure');
    for (const group of ['fold','part']) {
      for(const button of await page.locator('[data-gallery="'+group+'"]').all()) {
        await button.click();
        await decode('#'+group+'Image');
      }
    }
    assert.equal(loaded.size,10);
    console.log('Decoded images:',loaded.size);
    assert.deepEqual(errors,[]);
  } finally {await page.close();}
  const links=new Set();
  for(const route of routes){
    const html=await readFile(route.endsWith('.html') ? route : route+'index.html','utf8');
    for(const [,href] of html.matchAll(/<a\b[^>]*href="(https:\/\/[^"]+)"/g)) {
      if (!href.startsWith('https://raw.githubusercontent.com/')) links.add(href);
    }
  }
  const dead=[];
  const queue=[...links];
  async function check(){
    while(queue.length){
      const url=queue.shift();
      try {
        const r=await fetch(url,{signal:AbortSignal.timeout(12000)});
        await r.body?.cancel();
        console.log('Link',r.status,url);
        if ([404,410].includes(r.status)) dead.push(url);
        else if(!r.ok) console.warn('::warning::Manual check needed: '+url+' '+r.status);
      } catch(e) { console.warn('::warning::Manual check needed: '+url+' '+e.message); }
    }
  }
  await Promise.all(Array.from({length:3},check));
  assert.deepEqual(dead,[]);
}
