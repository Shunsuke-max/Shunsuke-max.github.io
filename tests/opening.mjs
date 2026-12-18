import assert from 'node:assert/strict';

const home = 'http://127.0.0.1:4173/explore.html';

export async function verifyOpening(browser) {
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    const page = await browser.newPage({viewport: {width, height}, reducedMotion: 'reduce'});
    const frames = new Set(), errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', request => {
      const path = new URL(request.url()).pathname;
      if (path.includes('/opening/frames/')) frames.add(path.split('/').pop());
    });
    const hash = () => new URL(page.url()).hash;
    try {
      await page.route('https://**', route => route.abort());
      await page.goto(home);
      await page.locator('.opening.ready').waitFor();
      await page.getByRole('link', {name: '作品を見る', exact: true}).click();
      assert.equal(hash(), '#works');
      assert.equal(await page.evaluate(() => document.activeElement.id), 'works-title');
      await page.locator('.selected-works a[href="#work-foldlens"]').click();
      assert.equal(hash(), '#work-foldlens');
      await page.locator('#work-foldlens a[href="#foldlens"]').click();
      assert.equal(hash(), '#foldlens');
      assert.deepEqual([...frames], ['v00.webp'], 'Load only the overview on entry');
      const delta = await page.locator('.fold-nav [data-go="4"]').evaluate(button => {
        const before = scrollY;
        button.scrollIntoView({ block: 'center', behavior: 'instant' });
        return Math.abs(scrollY - before);
      });
      assert.ok(delta <= 2, 'Centering a sticky navigation control keeps the current scene');
      await page.locator(width === 1440 ? '.zoom' : '.a-dek .explore-next').click();
      assert.equal(hash(), '#foldlens-observe');
      await page.locator('#plane').waitFor();
      for (const n of [2, 3]) {
        const controls = width === 1440 ? '.chapters' : '.stop.active';
        await page.locator(controls + ' [data-go="' + n + '"]').click();
        assert.equal(await page.locator('.chapters [aria-pressed=true]').getAttribute('data-go'), String(n));
      }
      assert.ok(frames.size <= 4, 'Skip in-between frames for reduced motion');
      await page.locator(width === 1440 ? '.fold-nav [data-go="4"]' : '.stop.active .explore-next').click();
      await page.locator('#dust[data-state=ready]').waitFor();
      const models = page.locator('.specimens button');
      assert.equal(await models.count(), 5);
      for (const [i, reading] of ['基準', '0.90 Å', '0.41 Å', '0.48 Å', '0.73 Å'].entries()) {
        await models.nth(i).click();
        assert.equal(await page.locator('#model').innerText(), 'Model 0' + (i + 1));
        assert.ok((await page.locator('#reading').innerText()).endsWith(reading));
        assert.equal(await models.nth(i).getAttribute('aria-pressed'), 'true');
      }
      const view = page.locator('#dots');
      await view.press('ArrowRight');
      await view.press('Home');
      await page.locator('.fold-nav [data-go="5"]').click();
      assert.equal(hash(), '#fold-notes');
      await page.locator('.rows button').nth(2).click();
      assert.equal(hash(), '#foldlens-compare');
      assert.equal(await page.locator('#model').innerText(), 'Model 04');
      await page.locator('.chain-next').click();
      assert.equal(hash(), '#chain');
      await page.locator('#chain[data-state=ready]').waitFor();
      const chain = page.locator('#chain-canvas');
      const range = page.locator('#chain-range');
      const fold = page.locator('#chain-toggle');
      const image = () => chain.evaluate(c => c.toDataURL());
      const lead = page.locator('#chain-lead');
      const result = page.locator('#chain-result');
      assert.match(await lead.innerText(), /8番目と46番目/);
      assert.equal(await result.textContent(), '');
      const toggleY = (await fold.boundingBox()).y;
      const open = await image();
      await fold.click();
      await page.waitForFunction(() => document.querySelector('#chain-range').value === '1000');
      assert.ok(await lead.isHidden());
      assert.match(await result.textContent(), /8番目と46番目/);
      assert.match(await fold.innerText(), /もう一度広げる/);
      assert.ok(Math.abs((await fold.boundingBox()).y - toggleY) < 1, 'Folding does not shift the button');
      const closed = await image();
      assert.ok(open !== closed);
      await chain.press('ArrowLeft');
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
      assert.ok(closed !== await image());
      await page.locator('#chain-reset').click();
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
      assert.ok(closed === await image());
      await fold.click();
      await page.waitForFunction(() => document.querySelector('#chain-range').value === '0');
      assert.equal(await range.getAttribute('aria-valuetext'), '広げた状態');
      assert.ok(await lead.isVisible());
      assert.equal(await result.textContent(), '');
      await range.fill('500');
      assert.equal(await range.getAttribute('aria-valuetext'), '50%');
      await range.press('End');
      assert.equal(await range.getAttribute('aria-valuetext'), '折りたたんだ状態');
      await page.goBack();
      assert.equal(hash(), '#foldlens-compare');
      await page.locator('.fold-nav [data-way=works]').click();
      assert.equal(hash(), '#works');
      await page.locator('.selected-works button').last().press('Enter');
      await page.locator('#covers .plate-3.visible').waitFor();
      assert.equal(await page.locator('#covers img.visible').count(), 1);
      await page.locator('.selected-works a[href="#work-world"]').click();
      assert.equal(hash(), '#work-world');
      await page.goBack();
      await page.waitForFunction(() => Math.abs(document.querySelector('#works').getBoundingClientRect().top) < 2);
      assert.equal(hash(), '#works');
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      assert.deepEqual(errors, []);
      console.log('Opening sequence, all five models and history passed at', width);
    } finally {
      await page.close();
    }
  }
  const page = await browser.newPage({reducedMotion: 'reduce'});
  try {
    await page.route('https://**', route => route.abort());
    await page.route('**/assets/opening/display.bin', route => route.abort());
    await page.goto(home + '#foldlens-compare');
    await page.locator('#dust[data-state=fallback]').waitFor({state: 'attached'});
    assert.ok(await page.locator('.model-status').isVisible());
    await page.locator('.specimens button').nth(1).click();
    assert.match(await page.locator('#reading').innerText(), /0\.90 Å/);
    assert.ok(await page.locator('#reset').isHidden());
    console.log('Numerical comparison available without the point display');
  } finally {
    await page.close();
  }
}
