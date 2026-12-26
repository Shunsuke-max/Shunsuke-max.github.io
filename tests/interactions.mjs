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

    const lens = page.locator('#inspect-difference');
    await lens.press('Enter');
    await page.locator('#inspect-difference[aria-pressed=true]').waitFor();
    await lens.click();
    assert.match(await canvas.getAttribute('aria-label'), /Model 03/);
    await lens.click();
    await page.locator('#inspect-difference[aria-pressed=true]').waitFor();
    const overlay = page.locator('#overlay');
    for (let i = 0; i < 2; i++) {
      await overlay.click();
      assert.equal(await overlay.getAttribute('aria-pressed'), 'true', 'Compare the full view with all traces');
      assert.equal(await lens.getAttribute('aria-pressed'), 'false');
      await lens.click();
      await page.locator('#inspect-difference[aria-pressed=true]').waitFor();
    }
    await page.locator('[data-model="4"]').press('Enter');
    assert.equal(await lens.getAttribute('aria-pressed'), 'false');
    assert.match(await canvas.getAttribute('aria-label'), /Model 05/);

    await page.setViewportSize({ width: 320, height: 568 });
    await page.locator('#work-world').evaluate(el => el.scrollIntoView({ behavior: 'instant' }));
    const time = page.locator('#prediction-time');
    const floors = page.locator('#world-flight [data-floor]');
    await page.locator('#world-flight.ready').waitFor();
    assert.equal(await floors.locator('.outcome:visible').count(), 2);
    assert.equal(await time.inputValue(), '54');
    assert.deepEqual(await floors.allTextContents(), ['学習時と同じ床', '弾みにくい床']);
    assert.match(await time.getAttribute('aria-valuetext'), /予測より下/);
    assert.doesNotMatch(await page.locator('#work-world').textContent(), /\d\s*cm|センチ/);
    const flight = page.locator('#world-flight canvas');
    const before = await flight.evaluate(c => c.toDataURL());
    assert.ok(await floors.last().evaluate(el => el.getBoundingClientRect().bottom <= innerHeight + 1));
    await page.locator('.time-sample').click();
    assert.equal(await time.inputValue(), '54');
    assert.equal(await page.locator('[data-floor=normal]').getAttribute('aria-pressed'), 'true');
    assert.notEqual(await flight.evaluate(c => c.toDataURL()), before);
    await page.locator('.time-sample').click();
    assert.equal(await flight.evaluate(c => c.toDataURL()), before);
    assert.equal(await page.locator('[data-floor=soft]').getAttribute('aria-pressed'), 'true');
    await page.locator('[data-floor=normal]').click();
    assert.match(await time.getAttribute('aria-valuetext'), /0\.90秒.*予測と球が重な/);
    await time.press('Home');
    assert.match(await time.getAttribute('aria-valuetext'), /観測中/);
    await page.locator('[aria-controls=world-separation]').click();
    assert.ok(await page.locator('.time-sample').isHidden());
    await page.locator('.world-nav [aria-controls=world-flight]').click();
    assert.ok(await page.locator('.time-sample').isVisible());

    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator('#work-offscript').evaluate(el => el.scrollIntoView({ behavior: 'instant' }));
    const choice = page.locator('[data-voice=b]');
    const gloss = page.locator('.invitation .gloss');
    assert.ok(await gloss.isHidden());
    await page.locator('#glosses').click();
    assert.ok(await gloss.isVisible());
    await page.locator('#glosses').click();
    assert.ok(await gloss.isHidden());
    await page.locator('#recall').click();
    assert.ok(await page.locator('#friday-ja').isVisible());
    assert.ok(await page.locator('#friday').isHidden());
    assert.equal(await page.locator('#options .echo:visible').count(), 0);
    assert.equal(await choice.getAttribute('aria-labelledby'), 'friday-ja');
    assert.equal(voices.size, 0);
    await choice.press('Enter');
    assert.equal(voices.size, 0, 'Choosing a reply never starts playback');
    const alternate = page.locator('.alternate');
    await alternate.click();
    assert.equal(await page.locator('#your-reply [lang=en]:visible').innerText(), 'Have fun!');
    await alternate.click();
    assert.match(await page.locator('#your-reply [lang=en]:visible').innerText(), /Friday/);
    assert.equal(voices.size, 0);
    const listen = page.locator('[data-listen=dialogue]');
    const sam = page.waitForRequest(r => r.url().endsWith('/decline-reply-b.mp3'));
    await listen.click();
    await sam;
    assert.equal(await page.locator('.conversation').getAttribute('data-turn'), 'sam');
    assert.deepEqual([...voices], ['decline-opening.mp3', 'decline-choice-b.mp3', 'decline-reply-b.mp3']);
    await page.locator('.retry').click();
    assert.equal(await page.locator('.conversation').getAttribute('data-turn'), null);
    await page.locator('#recall').click();
    assert.ok(await page.locator('#friday-ja').isHidden());
    assert.ok(await page.locator('#friday').isVisible());
    assert.equal(await choice.getAttribute('aria-labelledby'), 'opening-line friday friday-ja');
    await page.locator('[data-voice=a]').click();
    await listen.click();
    await page.waitForFunction(() => !document.querySelector('.conversation').dataset.turn);
    assert.equal(await page.locator('.voice-error').textContent(), '');
    assert.equal(voices.size, 5);
    await page.locator('#all').evaluate(el => el.scrollIntoView({ behavior: 'instant' }));
    const partFive = page.locator('[data-panel=part5]');
    await partFive.click();
    assert.ok(page.url().endsWith('#project-part5'));
    await page.locator('#drawer .nextlink button').click();
    assert.ok(page.url().endsWith('#project-gci'));
    await page.goBack();
    await page.locator('#drawer').waitFor({ state: 'hidden' });
    assert.ok(await partFive.evaluate(el => document.activeElement === el));
    await page.goForward();
    await page.locator('#drawer[open][data-current=gci]').waitFor();
    await page.keyboard.press('Escape');
    await page.waitForURL(home + '#work-foldlens');
    await page.goto(home + 'en/');
    await page.locator('#fold').evaluate(e => e.scrollIntoView({ behavior:'instant' }));
    await page.locator('#zoom[aria-pressed=true]').waitFor();
    await page.locator('#zoom').click();
    await page.locator('#full').waitFor();
    await page.locator('#zoom').click();
    await page.locator('#zoomed').waitFor();
    await page.locator('#zoom').click();
    await page.locator('#full').waitFor();
    await page.locator('#motion').scrollIntoViewIfNeeded();
    await page.locator('#floor').click();
    assert.equal(await page.locator('#floor-state').innerText(), 'Training floor');
    assert.match(await page.locator('#flight').getAttribute('aria-label'), /overlaps/);
    await page.locator('#softer').press('Enter');
    assert.equal(await page.locator('#floor-state').innerText(), 'Less bounce');
    assert.equal(await page.locator('#softer').getAttribute('aria-pressed'), 'true');
    assert.match(await page.locator('#flight').getAttribute('aria-label'), /below/);
    assert.doesNotMatch(await page.locator('#motion').textContent(), /\d\s*cm/);
    assert.deepEqual(await page.locator('#responses .echo p').allInnerTexts(), ['Thanks!', 'Friday works!']);
    await page.locator('#responses button').last().click();
    await page.locator('#friday-rest').waitFor();
    assert.match(await page.locator('.ending').textContent(), /Friday/);
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}
