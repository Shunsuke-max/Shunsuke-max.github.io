import assert from 'node:assert/strict';

const sizes = [[1440, 900], [1024, 768], [768, 1024], [390, 844], [320, 640]];

export async function verifyPortfolio(browser) {
  for (const [width, height] of sizes) {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
    try {
      const errors = [];
      const resources = [];
      page.on('request', request => {
        if (/8znl-ab\.pdb|three@/.test(request.url())) resources.push(request.url());
      });
      page.on('pageerror', e => errors.push(e.message));
      // All essential content and navigation must work with external resources unavailable.
      await page.route('https://**', route => route.abort());
      await page.goto('http://127.0.0.1:4173/explore.html');
      await page.locator('.structure img').evaluate(img => img.decode());
      const capture = name => page.screenshot({
        path: `artifacts/screenshots/portfolio-${width}-${name}.png`
      });
      await capture('intro');
      assert.deepEqual(resources, [], 'No PDB or Three.js needed on entry');
      assert.equal(await page.locator('[data-flux] video[src]').count(), 0, 'No films with reduced motion');
      assert.ok(await page.locator('.signature').isVisible());
      const header = await page.locator('.top').boundingBox();
      const title = await page.locator('.profile h1').boundingBox();
      assert.ok(header.y + header.height <= title.y + 1, 'Navigation clears title at ' + width);
      const copy = await page.locator('#work-morphe .exhibit-copy').boundingBox();
      const plate = await page.locator('#work-morphe .plate').boundingBox();
      if (width <= 800) assert.ok(copy.y + copy.height <= plate.y, 'Stack the plate after the question');
      else assert.ok(copy.x + copy.width <= plate.x + 1, 'Separate the two columns');
      assert.ok(await page.locator('#pleat').isVisible());
      assert.ok(await page.locator('#pleat').evaluate(c =>
        c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some(v => v !== 0)
      ), 'The drawing is populated even with reduced motion');
      const leadLines = await page.locator('.case-lead').evaluateAll(leads => leads.map(lead => {
        const range = document.createRange();
        return Array.from(lead.childNodes).filter(node => node.nodeType === Node.TEXT_NODE).map(node => {
          range.selectNodeContents(node);
          return Math.round(range.getBoundingClientRect().height / parseFloat(getComputedStyle(lead).lineHeight));
        });
      }));
      assert.deepEqual(leadLines, Array.from({ length: 9 }, () => [1, 1]), 'Keep each lead phrase intact at ' + width);
      const bars = await page.locator('.frame-bar').evaluateAll(buttons => buttons.map(button => {
        const bar = button.querySelector('.bar').getBoundingClientRect();
        return [Number(button.firstElementChild.textContent), bar.height, bar.bottom];
      }));
      assert.equal(bars.length, 8);
      for (const [value, height, bottom] of bars) {
        assert.equal(height, value, 'One pixel per contact at ' + width);
        assert.ok(Math.abs(bottom - bars[0][2]) < 1, 'Shared chart baseline');
      }
      const profile = page.locator('.profile-actions');
      const buttons = await profile.boundingBox();
      assert.ok(buttons.y + buttons.height <= height, 'Primary links above fold at ' + width);
      assert.equal(await profile.locator('a').count(), 1);
      assert.equal(await profile.locator('a').getAttribute('href'), '#works');
      if (width <= 760) {
        const menu = page.getByRole('button', { name: 'メニューを開く' });
        await menu.click();
        assert.equal(await page.locator('#site-nav a:visible').count(), 6);
        await page.keyboard.press('Escape');
        assert.equal(await menu.getAttribute('aria-expanded'), 'false');
        assert.ok(await menu.evaluate(b => b === document.activeElement));
        await menu.click();
      }
      await page.locator('.main-nav a[href="#about"]').click();
      const statement = page.locator('#about .about-statement');
      await statement.locator('img').evaluate(img => img.decode());
      assert.equal(await statement.getAttribute('lang'), 'en');
      assert.equal(await statement.locator('p').textContent(), 'Give shape to curiosity.');
      assert.equal(await statement.locator('h2').textContent(), 'Shunsuke Asai');
      const lines = await statement.locator('p').evaluate(el =>
        Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight)));
      assert.equal(lines, 2, 'Keep the slogan on two lines at ' + width);
      const author = await statement.locator('h2').boundingBox();
      assert.ok(author.y > 0 && author.y + author.height <= height, 'Signature in view at ' + width);
      assert.equal(await page.locator('.about-profile dd a').count(), 4);
      assert.equal(await page.locator('.about-profile p:not(.art-note)').count(), 0);
      await capture('about');
      await page.locator('.exhibit-ending a[href="#main"]').click();
      // Restoring the first item must also restore the captions in the initial HTML.
      const captions = ['phaseTitle', 'phaseText', 'partTitle', 'partCaption', 'foldCaption', 'ensembleFrame'];
      const readCaptions = () => page.evaluate(ids => ids.map(id => document.getElementById(id).textContent.trim()), captions);
      const initial = await readCaptions();
      await page.locator('.main-nav [data-way=works]').click();
      assert.equal(new URL(page.url()).hash, '#works');
      const cover = page.locator('#covers img.visible');
      const dimensions = await cover.evaluate(async image => {
        await image.decode();
        const rect = image.getBoundingClientRect();
        return [image.naturalWidth, rect.width, rect.height, rect.top, rect.bottom];
      });
      const [source, w, h, top, bottom] = dimensions;
      assert.ok(source && w > 0 && h > 0 && top < height && bottom > 0, 'Visible work at ' + width);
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
      assert.equal(await page.locator('#work-design .proposal').count(), 0);
      await page.locator('#work-design .back-index').click();
      assert.equal(await page.locator('.work-list a[href="./#work-offscript"]').count(), 1);
      const items = await page.locator('.work-list a[href^="#work-"]').all();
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
            '.exhibit-copy, .visual-frame, .study-notes, .exhibit-metrics, .pipeline-track, .voice'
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
        await page.waitForFunction(() => document.querySelector('#design').dataset.designSource === '8ZNL');
        const source = [/形が現れる過程は模式図/, /原子の位置は実験データ/, /配列は8ZNLのもの/, /説明用の仮想値/][i];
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
      assert.equal(await page.locator('#designNext').innerText(), '作品一覧へ ↑');
      assert.equal(resources.filter(url => url.endsWith('8znl-ab.pdb')).length, 1);
      await page.locator('#designNext').click();
      await page.waitForURL('http://127.0.0.1:4173/#all');
      assert.equal(await page.locator('#all .catalog a').count(), 10);
      await page.waitForFunction(() => Math.abs(document.querySelector('#all').getBoundingClientRect().top -
        document.querySelector('.mast').getBoundingClientRect().bottom) < 2);
      await page.goBack();
      // A short screen scrolls within a scene. Back returns to the control
      // that was clicked, which can be below the top of that scene.
      if (height >= 700) await scene(4);
      await page.waitForFunction(() => {
        const next = document.querySelector('#designNext').getBoundingClientRect();
        return document.querySelector('#design').dataset.designStep === '4' && next.top >= 0 && next.bottom <= innerHeight + 1;
      });
      assert.equal(new URL(page.url()).hash, '#designCompare');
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
