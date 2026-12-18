import assert from 'node:assert/strict';

const home = 'http://127.0.0.1:4173/';

// Use the actual length and sticky inset of the section, including on short screens.
async function visit(page, selector, fraction) {
  await page.evaluate(
    async ([selector, fraction]) => {
      const track = document.querySelector(selector);
      const stage = track.firstElementChild;
      const start = track.getBoundingClientRect().top + scrollY - parseFloat(getComputedStyle(stage).top);
      scrollTo({ top: start + fraction * (track.offsetHeight - stage.offsetHeight), behavior: 'instant' });
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    },
    [selector, fraction]
  );
}

export async function verifyHome(browser) {
  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 390, height: 844 },
  ]) {
    const page = await browser.newPage({ viewport, reducedMotion: 'no-preference' });
    const errors = [],
      clips = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('request', (req) => {
      if (/wonder-(wide|tall)\.mp4/.test(req.url())) clips.push(new URL(req.url()).pathname);
    });
    await page.route('https://**', (route) => route.abort());
    try {
      await page.goto(home);
      await page.evaluate(() => document.fonts.ready);
      await page.locator('.profile-actions a').click();
      await page.mouse.move(2, 2);
      assert.equal(new URL(page.url()).hash, '#works');
      assert.deepEqual(clips, []);
      for (const n of [0, 1, 2, 1, 0]) {
        await visit(page, '#works', n / 2);
        await page.waitForFunction(
          (n) => document.querySelectorAll('.selection-list .row')[n].classList.contains('chosen'),
          n
        );
        assert.equal(
          await page
            .locator('.plate')
            .nth(n)
            .evaluate((e) => e.classList.contains('selected')),
          true
        );
      }
      await page.locator('.selection-list .row').last().focus();
      assert.match(await page.locator('.row.chosen').innerText(), /English Expressions/);
      await visit(page, '[data-track=foldlens]', 0.99);
      await page.locator('#structure:visible').waitFor();
      await page.waitForFunction(() => document.querySelector('[data-model="4"]').ariaPressed === 'true');
      await page.locator('[data-model="2"]').click();
      assert.match(await page.locator('#modelText').innerText(), /Model 03/);
      await visit(page, '[data-track=world]', 0.1);
      await page.locator('#world-flight.ready').waitFor();
      await page.waitForFunction(() => Number(document.querySelector('#world-flight .world-time').value) < 25);
      await visit(page, '[data-track=world]', 0.9);
      await page.waitForFunction(() => Number(document.querySelector('#world-flight .world-time').value) > 50);
      const speech = '[data-track=speech]';
      await visit(page, speech, 0.9);
      const film = page.locator('#player');
      if (await film.evaluate((el) => !!el.canPlayType('video/mp4; codecs="avc1.42E01E, mp4a.40.2"'))) {
        await page.waitForFunction(() => document.querySelector('#player').currentTime > 7);
        await visit(page, speech, 0.05);
        await page.waitForFunction(() => document.querySelector('#player').currentTime < 3);
        assert.ok(await film.evaluate((el) => el.paused && el.muted));
        assert.deepEqual(clips, ['/assets/speech/wonder-' + (viewport.width < 761 ? 'tall' : 'wide') + '.mp4']);
        await page.locator('#sound').click();
        await page.waitForFunction(() => !document.querySelector('#player').paused);
      }
      await page.locator('#switchApp').click();
      assert.ok(await film.evaluate((el) => el.paused));
      await page.locator('[data-shot=app]').click();
      await page.locator('#enlarge').click();
      await page.locator('#zoom[open]').waitFor();
      await page.keyboard.press('Escape');
      await page.locator('#switchFilm').click();
      assert.ok(await page.locator('#screen').isVisible());
      await page.locator('a[data-panel=morphe]').click();
      await page.waitForFunction(() => document.querySelector('#chainDist')?.value.includes('Å'));
      await page.keyboard.press('Escape');
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.locator('#sculpt').waitFor({ state: 'hidden' });
      assert.notEqual(await page.locator('.selection').evaluate((el) => getComputedStyle(el).position), 'sticky');
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      await page.goto(home + '#foldlens-compare');
      await page.waitForURL(home + 'explore.html#foldlens-compare');
      await page.locator('#dust[data-state=ready]').waitFor();
      await page.locator('.wordmark').click();
      await page.waitForURL(home);
      assert.deepEqual(errors, []);
      console.log('Homepage, motion and exhibit links passed', viewport.width);
    } finally {
      await page.close();
    }
  }
}

// The WebGL job explicitly enables a software GPU. Exercise the renderer itself,
// independently of the three fallback images used in the accessibility checks.
export async function verifySculptures(browser) {
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
  ]) {
    const page = await browser.newPage({ viewport: { width, height } });
    try {
      await page.goto(home + '#works');
      await page.evaluate(() => document.fonts.ready);
      await page.locator('.plates.drawing #sculpt').waitFor();
      await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
      const frames = [];
      for (const pose of [0, 1, 2, 1, 0]) {
        await visit(page, '#works', pose / 2);
        const digest = await page.locator('#sculpt').evaluate((canvas) => {
          const gl = canvas.getContext('webgl2');
          if (gl.getError() !== gl.NO_ERROR) throw Error('Selected works failed to draw');
          const pixels = new Uint8Array(4 * canvas.width * canvas.height);
          gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
          let hash = 0;
          for (let i = 0; i < pixels.length; i += 68) hash = (Math.imul(hash, 31) + pixels[i]) | 0;
          return hash;
        });
        frames.push(digest);
        if (frames.length <= 3) {
          await page.screenshot({
            path: 'artifacts/screenshots/selected-' + width + '-' + pose + '.jpg',
            quality: 90,
          });
        }
      }
      assert.equal(new Set(frames).size, 3);
      assert.deepEqual(frames, frames.slice().reverse());
    } finally {
      await page.close();
    }
  }
}
