import assert from 'node:assert/strict';

const home = 'http://127.0.0.1:4173/';
const playing = (page, id) => page.waitForFunction(id => {
  const film = document.getElementById(id);
  return film.muted && film.currentTime > 0 && !film.paused && film.classList.contains('ready');
}, id);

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
      const plume = page.locator('#film-plume');
      const control = page.locator('.profile .flux-control');
      if (reduced) {
        assert.equal(await plume.getAttribute('src'), null);
        await control.press('Enter');
      }
      await playing(page, 'film-plume');
      assert.equal(await page.locator('#film-tide').getAttribute('src'), null);
      assert.match(await control.getAttribute('aria-label'), /一時停止/);
      await control.press('Space');
      assert.ok(await plume.evaluate(v => v.paused));
      assert.match(await control.getAttribute('aria-label'), /再生/);
      if (!reduced) {
        await control.click();
        await playing(page, 'film-plume');
      }
      await page.locator('.top a[href="#research"]').click();
      assert.equal(new URL(page.url()).hash, '#research');
      await page.locator('#research img').evaluate(img => img.decode());
      if (reduced) {
        assert.equal(await page.locator('#film-tide').getAttribute('src'), null);
        await page.locator('#research .flux-control').click();
      }
      await playing(page, 'film-tide');
      assert.ok(await plume.evaluate(v => v.paused));
      assert.deepEqual(await page.locator('#research a').evaluateAll(links => links.map(a => a.pathname)),
        ['/studies/foldlens/', '/studies/ensemble/']);
      await page.evaluate(() => scrollTo(0, 0));
      await page.waitForFunction(() => document.getElementById('film-tide').paused);
      if (reduced) assert.ok(await plume.evaluate(v => v.paused), 'Respect a manual pause');
      else await playing(page, 'film-plume');
      assert.deepEqual(errors, []);
      console.log('In Flux media and navigation passed, reduced motion', reduced);
    } finally {
      await page.close();
    }
  }

  // Keep the same layout and pixel density. Only change the network estimate.
  for (const downlink of [10, 2]) {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, reducedMotion: 'no-preference'
    });
    try {
      await page.addInitScript(downlink => {
        Object.defineProperty(navigator, 'connection', {
          value: Object.assign(new EventTarget(), { downlink, effectiveType: '4g', saveData: false })
        });
      }, downlink);
      const films = new Set();
      page.on('request', request => {
        const path = new URL(request.url()).pathname;
        if (/\/flux\/plume.*\.(mp4|webm)$/.test(path)) films.add(path);
      });
      await page.route('https://**', route => route.abort());
      await page.goto(home);
      await playing(page, 'film-plume');
      const width = await page.locator('#film-plume').evaluate(video => video.videoWidth);
      assert.equal(width, downlink === 10 ? 2880 : 1440);
      assert.equal(films.size, 1, 'Fetch only the selected film');
      assert.match(await page.locator('.profile img').evaluate(img => img.currentSrc), /plume-2880\.webp$/);
      console.log('In Flux desktop playback passed', downlink, 'Mbps', width, 'px');
    } finally {
      await page.close();
    }
  }
}
