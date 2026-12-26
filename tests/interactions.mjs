import assert from 'node:assert/strict';

const home = 'http://127.0.0.1:4173/';
const settle = page => page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));

export async function verifyInteractions(browser) {
  const fallback = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  try {
    await fallback.goto(home + '#work-foldlens');
    await fallback.locator('#first').evaluate(img => img.decode());
    assert.ok(await fallback.locator('#model-fallback').isVisible());
    assert.ok(await fallback.locator('#overlay').isHidden());
    assert.ok(await fallback.locator('#work-offscript noscript p').first().isVisible());
  } finally {
    await fallback.close();
  }

  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  const errors = [], voices = new Set();
  page.on('pageerror', e => errors.push(e.message));
  page.on('request', r => {
    if (r.url().includes('/home/audio/')) voices.add(r.url().split('/').pop());
  });
  try {
    await page.goto(home + '#work-foldlens');
    const canvas = page.locator('#structure');
    await canvas.waitFor();
    await settle(page);
    assert.ok(await page.locator('#model-fallback').isHidden());
    const sample = () => canvas.evaluate(el => {
      const ctx = el.getContext('2d');
      const pixels = ctx.getImageData(0, 0, el.width, el.height).data;
      let sum = 0;
      for (let i = 0; i < pixels.length; i += 32) sum += pixels[i];
      return sum;
    });
    const base = await sample();
    await page.locator('#overlay').click();
    await settle(page);
    assert.equal(await page.locator('#overlay').getAttribute('aria-pressed'), 'true');
    const layered = await sample();
    assert.notEqual(base, layered);
    await canvas.press('ArrowRight');
    await settle(page);
    assert.notEqual(layered, await sample());
    await canvas.press('Home');
    await settle(page);
    assert.equal(layered, await sample());
    await page.locator('[data-model="2"]').click();
    assert.match(await canvas.getAttribute('aria-label'), /Model 03.*残り4つ/);
    await page.locator('#overlay').click();
    assert.equal(await page.locator('#overlay').getAttribute('aria-pressed'), 'false');
    assert.equal(await page.locator('[data-model][aria-pressed=true]').count(), 1);

    await page.setViewportSize({ width: 320, height: 568 });
    await page.locator('#work-world').evaluate(el => el.scrollIntoView({ behavior: 'instant' }));
    await page.locator('.time-sample').click();
    const time = page.locator('#prediction-time');
    const deltas = page.locator('.delta');
    assert.equal(await time.inputValue(), '54');
    assert.deepEqual(await deltas.allTextContents(), ['0.2 cm', '45.9 cm']);
    assert.ok(await deltas.last().evaluate(el => el.getBoundingClientRect().bottom <= innerHeight + 1));
    await page.locator('[data-floor=normal]').click();
    assert.match(await time.getAttribute('aria-valuetext'), /0\.90秒.*0\.2 cm/);
    await time.press('Home');
    assert.deepEqual(await deltas.allTextContents(), ['—', '—']);
    await page.locator('[aria-controls=world-separation]').click();
    assert.ok(await page.locator('.time-sample').isHidden());
    await page.locator('.world-nav [aria-controls=world-flight]').click();
    assert.ok(await page.locator('.time-sample').isVisible());

    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator('#work-offscript').evaluate(el => el.scrollIntoView({ behavior: 'instant' }));
    const choice = page.locator('[data-voice=b]');
    await page.locator('#recall').click();
    assert.ok(await page.locator('#friday').isHidden());
    assert.equal(await choice.getAttribute('aria-labelledby'), 'friday-ja');
    assert.equal(voices.size, 0);
    await choice.press('Enter');
    assert.equal(voices.size, 0, 'Choosing a reply never starts playback');
    const listen = page.locator('[data-listen=dialogue]');
    const sam = page.waitForRequest(r => r.url().endsWith('/decline-reply-b.mp3'));
    await listen.click();
    await sam;
    assert.equal(await page.locator('.conversation').getAttribute('data-turn'), 'sam');
    assert.deepEqual([...voices], ['decline-opening.mp3', 'decline-choice-b.mp3', 'decline-reply-b.mp3']);
    await page.locator('.retry').click();
    assert.equal(await page.locator('.conversation').getAttribute('data-turn'), null);
    await page.locator('#recall').click();
    assert.ok(await page.locator('#friday').isVisible());
    assert.equal(await choice.getAttribute('aria-labelledby'), 'opening-line friday friday-ja');
    await page.locator('[data-voice=a]').click();
    await listen.click();
    await page.waitForFunction(() => !document.querySelector('.conversation').dataset.turn);
    assert.equal(await page.locator('.voice-error').textContent(), '');
    assert.equal(voices.size, 5);
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}
