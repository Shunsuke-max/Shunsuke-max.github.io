import assert from 'node:assert/strict';

const sizes = [[1440, 900], [1024, 768], [768, 1024], [390, 844], [320, 640]];

export async function verifyPortfolio(browser) {
  await reviewPreviews(browser);
  for (const [width, height] of sizes) {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
    try {
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      // All essential content and navigation must work with external resources unavailable.
      await page.route('https://**', route => route.abort());
      await page.goto('http://127.0.0.1:4173/');
      await page.locator('.structure img').evaluate(img => img.decode());
      const capture = name => page.screenshot({
        path: `artifacts/screenshots/portfolio-${width}-${name}.png`
      });
      await capture('intro');
      const profile = page.locator('.profile-actions');
      const buttons = await profile.boundingBox();
      assert.ok(buttons.y + buttons.height <= height, 'Primary links above fold at ' + width);
      // Restoring the first item must also restore the captions in the initial HTML.
      const captions = ['phaseTitle', 'phaseText', 'partTitle', 'partCaption', 'foldCaption', 'ensembleFrame'];
      const readCaptions = () => page.evaluate(ids => ids.map(id => document.getElementById(id).textContent.trim()), captions);
      const initial = await readCaptions();
      await profile.locator('a').first().click();
      assert.equal(new URL(page.url()).hash, '#works');
      await capture('works');
      await page.locator('.work-list a[href="#work-design"]').click();
      assert.equal(new URL(page.url()).hash, '#work-design');
      await capture('design');
      for (const [index, text] of ['設計条件', 'RFdiffusion3', 'ProteinMPNN', 'RF3'].entries()) {
        await page.locator('[data-phase-button="' + index + '"]').click();
        assert.ok((await page.locator('#phaseTitle').innerText()).includes(text));
        assert.equal(await page.locator('[data-phase="' + index + '"].is-selected').count(), 1);
      }
      await page.locator('[data-phase-button="0"]').click();
      for (const selector of ['[data-gallery="part"]', '[data-gallery="fold"]', '[data-frame]']) {
        const controls = page.locator(selector);
        await controls.last().click();
        await controls.first().click();
      }
      assert.deepEqual(await readCaptions(), initial, 'Captions after returning to the first example');
      await page.locator('.proposal').evaluate(el => el.scrollIntoView());
      await capture('plan');
      await page.locator('#work-design .back-index').click();
      const items = await page.locator('.work-list a').all();
      assert.equal(items.length, 9);
      for (const item of items) {
        const href = await item.getAttribute('href');
        await item.click();
        assert.equal(new URL(page.url()).hash, href);
        const article = page.locator(href);
        const bounds = await article.locator('h3').boundingBox();
        assert.ok(bounds.y >= 0 && bounds.y < height, href + ' scroll target at ' + width);
        if (href === '#work-world') {
          const lines = await article.locator('h3').evaluate(el =>
            el.clientHeight / parseFloat(getComputedStyle(el).lineHeight));
          assert.ok(lines < 1.1, 'Keep the short heading together at ' + width);
          await capture('world');
        }
        if ([1440,390].includes(width)) await capture(href.slice(1));
        const note = article.locator('details');
        if (await note.count()) {
          await note.locator('summary').press('Enter');
          const paragraphs = await note.locator('p').all();
          assert.ok(paragraphs.length);
          for (const paragraph of paragraphs) {
            assert.ok(await paragraph.isVisible());
            assert.ok(await paragraph.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
          }
          await note.locator('summary').press('Enter');
        }
        const overflow = await article.evaluate(el => {
          const sections = el.querySelectorAll(
            '.exhibit-copy, .visual-frame, .study-notes, .proposal, .exhibit-metrics, .pipeline-track, .audio-path'
          );
          return [el, ...sections].filter(x => x.scrollWidth > x.clientWidth + 1).map(x => x.className);
        });
        assert.deepEqual(overflow, [], 'Overflow in ' + href + ' at ' + width);
        await article.locator('.back-index').click();
      }
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      const scene = n => page.waitForFunction(i =>
        document.querySelector('#design').dataset.designStep === String(i) &&
        Math.abs(document.querySelector('#design').getBoundingClientRect().top) < 2, n);
      for (const [i, n] of [0, 1, 3, 4].entries()) {
        await page.locator('[data-phase-button="' + i + '"]').click();
        await page.locator('#phaseScene').click();
        await scene(n);
        const source = [/形の変化は模式図/, /原子の位置は実験データ/, /配列は8ZNLを参照/, /説明用の仮想値/][i];
        assert.match(await page.locator('#designDisclosure').innerText(), source);
        assert.equal(await page.locator('[aria-current="step"]').getAttribute('data-design-jump'), String(n));
        if (n >= 3 && width > 800) {
          const copy = await page.locator('.design-copy').boundingBox();
          const panel = await page.locator(n === 3 ? '#designSequencePanel' : '#designEvaluate').boundingBox();
          assert.ok(panel.y >= copy.y + copy.height, 'Panel below text at ' + width);
          assert.ok(panel.x + panel.width < width / 2, 'Keep model visible at ' + width);
        }
        await page.locator('.design-top a[href="#work-design"]').click();
      }
      await page.locator('#graphExample').click();
      await scene(2);
      const stage = page.locator('#design');
      assert.match(await page.locator('#designDisclosure').innerText(), /距離は実験座標から計算/);
      assert.equal(await stage.getAttribute('data-graph-focus'), '8');
      assert.equal(await stage.getAttribute('data-graph-pair'), '46');
      if (width === 390) {
        // Keyboard focus and assistive tools can center the disclosure before activating it.
        const more = page.locator('#designGraphExplore summary');
        await more.evaluate(el => el.scrollIntoView({block: 'center'}));
        await more.press('Enter');
        assert.equal(await stage.getAttribute('data-design-step'), '2');
        assert.ok(await page.locator('#designGraphK').isVisible());
        await more.press('Enter');
      }
      await page.locator('#designGraphMatrixOpen').click();
      assert.equal(await page.locator('#designGraphSequence [tabindex="0"]').count(), 1);
      await page.locator('#designGraphSequence [tabindex="0"]').press('End');
      assert.equal(await stage.getAttribute('data-graph-focus'), '58');
      await page.locator('#designGraphSequence [tabindex="0"]').press('Home');
      assert.equal(await stage.getAttribute('data-graph-focus'), '1');
      await page.locator('#designGraphMatrixClose').click();
      await page.locator('#designGraphReset').click();
      await page.locator('#designNext').click();
      await scene(3);
      const letters = page.locator('#designSequence button.on');
      assert.equal(await letters.count(), 58);
      await letters.nth(7).click();
      await letters.nth(7).press('ArrowRight');
      assert.equal(await stage.getAttribute('data-sequence-focus'), '9');
      await page.locator('#designNext').click();
      await scene(4);
      assert.equal(await stage.getAttribute('data-eval-residue'), '9');
      await page.locator('#designPrev').click();
      await scene(3);
      await page.locator('[data-design-jump="3"]').press('Home');
      await scene(0);
      await page.locator('#designScrub').fill('35');
      await page.waitForFunction(() => document.querySelector('#designTimeStep').textContent === 't = 0.65');
      const orbit = page.locator('#designOrbit');
      await orbit.press('ArrowRight');
      assert.match(await orbit.getAttribute('aria-valuetext'), /度$/);
      await page.locator('#designOrbitReset').click();
      assert.equal(await orbit.getAttribute('aria-valuenow'), '0');
      await page.locator('[data-design-jump="0"]').press('End');
      await scene(4);
      await page.locator('#designNext').click();
      assert.equal(await page.evaluate(() => document.activeElement.id), 'proposal-title');
      assert.equal(new URL(page.url()).hash, '#proposal-title');
      if (width === 390) await verifyLayouts(page);
      assert.deepEqual(errors, []);
      console.log('Portfolio checks passed at ' + width);
    } finally {
      await page.close();
    }
  }
}

async function verifyLayouts(page) {
  const ids = ['designJourney', 'designAtoms', 'designGeometry', 'designSequenceScene', 'designCompare'];
  const sizes = [[390,844],[844,390],[320,640],[375,667],[768,1024],[1024,768],[1280,720],[1366,768],[1440,900]];
  await page.locator('.design-entry a[href="#designJourney"]').click();
  for (const [width, height] of sizes) {
    await page.setViewportSize({width, height});
    for (const [index, id] of ids.entries()) {
      await page.locator('[data-design-jump="' + index + '"]').click();
      await page.waitForFunction(hash => location.hash === hash, '#' + id);
      const result = await page.evaluate(() => {
        const stage = document.getElementById('design');
        const visible = [...stage.querySelectorAll('.design-copy, .design-atomic-panel, .design-graph-panel, .design-sequence, .design-evaluate, .design-bottom')]
          .filter(el => el.clientHeight);
        const rects = visible.map(el => el.getBoundingClientRect());
        return {
          fits: visible.every(el => el.scrollWidth <= el.clientWidth + 1 && el.clientHeight >= 70),
          separated: rects.every((box, i) => !i || rects[i-1].bottom <= box.top + 1),
          current: stage.querySelector('[aria-current="step"]').dataset.designJump
        };
      });
      assert.deepEqual(result, {fits:true, separated:true, current:String(index)}, width + '×' + height + ' ' + id);
    }
  }
}

// One review pass: compact JPEG previews of the public home page and editorial revisions.
async function reviewPreviews(browser) {
  for (const width of [1440,390]) {
    const p=await browser.newPage({viewport:{width,height:width===1440?900:844},reducedMotion:'reduce',deviceScaleFactor:width===1440?.66:1});
    const urls = {before:'https://shunsuke-max.github.io/',after:'http://127.0.0.1:4173/',fold:'http://127.0.0.1:4173/#work-foldlens',reading:'http://127.0.0.1:4173/studies/ensemble/'};
    for(const [name,url] of Object.entries(urls)) {
      try {
        await p.goto(url,{timeout:16000,waitUntil:'domcontentloaded'});
        await p.evaluate(()=>document.fonts.ready);
        if(name!=='reading') await p.locator('.structure img').evaluate(img=>img.decode());
        const data=await p.screenshot({type:'jpeg',quality:76,path:'artifacts/screenshots/review-'+name+'-'+width+'.jpg'});
        console.log('Preview-'+name+'-'+width+' '+data.toString('base64'));
      } catch(e) { console.warn('Preview unavailable',name,e.message); }
    }
    await p.close();
  }
}
