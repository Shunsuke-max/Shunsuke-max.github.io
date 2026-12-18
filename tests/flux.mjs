import assert from 'node:assert/strict';

const home = 'http://127.0.0.1:4173/explore.html';
const state = (page, name) => page.locator('#plume-light[data-state="' + name + '"]').waitFor({state: 'attached'});
const lightFrame = canvas => canvas.toDataURL();

export async function verifyFlux(browser) {
  for (const reduced of [false, true]) {
    const page = await browser.newPage({
      viewport: reduced ? { width: 390, height: 844 } : { width: 1440, height: 900 },
      reducedMotion: reduced ? 'reduce' : 'no-preference'
    });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    try {
      await page.route('https://**', route => route.abort());
      await page.goto(home);
      const plume = page.locator('#plume-light');
      const control = page.locator('.profile .flux-control');
      const cover = page.locator('.profile picture img');
      assert.ok((await cover.evaluate(img => img.currentSrc)).endsWith(reduced ? 'plume-tall.webp' : 'plume-wide.webp'));
      const period = page.locator('#profile-name .period');
      assert.equal(await period.textContent(), '.');
      assert.ok(await period.evaluate(el => {
        const mark = getComputedStyle(el), heading = getComputedStyle(el.parentElement);
        return mark.color === heading.color && mark.fontSize === heading.fontSize &&
          mark.fontFamily === heading.fontFamily && mark.visibility === 'visible';
      }), 'The period is set in the same ink and type as the heading');
      if (reduced) {
        await state(page, 'paused');
        assert.match(await control.getAttribute('aria-label'), /再生/);
        await control.press('Enter');
      }
      await state(page, 'playing');
      assert.equal(await page.locator('#film-tide').getAttribute('src'), null);
      assert.match(await control.getAttribute('aria-label'), /一時停止/);
      const first = await plume.evaluate(lightFrame);
      await page.waitForFunction(frame => document.querySelector('#plume-light').toDataURL() !== frame, first);
      await control.press('Space');
      await state(page, 'paused');
      assert.match(await control.getAttribute('aria-label'), /再生/);
      const stopped = await plume.evaluate(lightFrame);
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      assert.ok(await plume.evaluate(lightFrame) === stopped, 'Manual pause freezes the canvas');
      assert.equal(await page.evaluate(() => scrollY), 0);
      if (!reduced) {
        await control.click();
        await state(page, 'playing');
      } else {
        await page.getByRole('button', { name: 'メニューを開く' }).click();
      }
      await page.locator('.top a[href="#research"]').click();
      assert.equal(new URL(page.url()).hash, '#research');
      await page.locator('#research img').evaluate(img => img.decode());
      if (reduced) {
        assert.equal(await page.locator('#film-tide').getAttribute('src'), null);
        await page.locator('#research .flux-control').click();
      }
      await page.waitForFunction(() => {
        const film = document.getElementById('film-tide');
        return film.muted && film.currentTime > 0 && !film.paused && film.classList.contains('ready');
      });
      await state(page, reduced ? 'paused' : 'held');
      assert.deepEqual(await page.locator('#research a').evaluateAll(links => links.map(a => a.pathname)),
        ['/studies/foldlens/', '/studies/ensemble/']);
      await page.evaluate(() => scrollTo(0, 0));
      await page.waitForFunction(() => document.getElementById('film-tide').paused);
      await state(page, reduced ? 'paused' : 'playing');
      const shortcut = page.locator('.profile-actions a');
      await shortcut.click();
      assert.equal(new URL(page.url()).hash, '#works');
      assert.ok(await page.evaluate(() => document.activeElement.id === 'works-title' &&
        Math.abs(document.getElementById('works').getBoundingClientRect().top) < 2),
      'The cover opens the index directly, including with full motion');
      assert.deepEqual(errors, []);
      console.log('Plume light, Tide playback and navigation passed, reduced motion', reduced);
    } finally {
      await page.close();
    }
  }

  for (const saveData of [false, true]) {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, reducedMotion: 'no-preference'
    });
    try {
      await page.addInitScript(saveData => {
        Object.defineProperty(navigator, 'connection', {
          value: Object.assign(new EventTarget(), { downlink: saveData ? 2 : 10, effectiveType: '4g', saveData })
        });
      }, saveData);
      const media = [];
      page.on('request', request => {
        const path = new URL(request.url()).pathname;
        if (/\/(plume|flux)\/plume.*\.(mp4|webm|webp)$/.test(path)) media.push(path);
      });
      await page.route('https://**', route => route.abort());
      await page.goto(home);
      await state(page, saveData ? 'paused' : 'playing');
      assert.deepEqual(media, ['/assets/plume/plume-wide.webp']);
      await page.setViewportSize({width:390, height:844});
      await page.waitForFunction(() => {
        const img = document.querySelector('#home picture img');
        return img.complete && img.naturalWidth && img.currentSrc.endsWith('plume-tall.webp');
      });
      await state(page, saveData ? 'paused' : 'playing');
      assert.deepEqual(media, ['/assets/plume/plume-wide.webp', '/assets/plume/plume-tall.webp']);
      console.log('Only the matching cover loads, saveData', saveData);
    } finally {
      await page.close();
    }
  }
}
