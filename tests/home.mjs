import assert from 'node:assert/strict';

const home = 'http://127.0.0.1:4173/';

// Use the actual length and sticky inset of the section, including on short screens.
async function visit(page, selector, fraction) {
  await page.evaluate(
    async ([selector, fraction]) => {
      const track = document.querySelector(selector);
      const stage = track.firstElementChild;
      const style = getComputedStyle(stage);
      const inset = style.position === 'sticky' ? parseFloat(style.top) : document.querySelector('.mast').offsetHeight;
      const start = track.getBoundingClientRect().top + scrollY - inset;
      scrollTo({ top: start + fraction * (track.offsetHeight - stage.offsetHeight), behavior: 'instant' });
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    },
    [selector, fraction]
  );
}

// A sticky article can be hundreds of pixels inside its track when
// approached from below. All links should land at the start, either way.
async function verifyEntries(page) {
  for (const id of ['work-foldlens', 'work-world', 'work-offscript']) {
    for (const source of ['.selection-list', '.catalog']) {
      // Start each trip from the visible list. An automatic scroll during
      // click() can cancel a smooth fragment jump still settling in Chromium.
      await page.locator(source).evaluate(async (list) => {
        list.closest('#works, #all').scrollIntoView({ block: 'start', behavior: 'instant' });
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      });
      await page.locator(source + ' a[href="#' + id + '"]').click();
      await page.waitForURL(home + '#' + id);
      await page.waitForFunction((id) => {
        const top = document.getElementById(id).getBoundingClientRect().top;
        return Math.abs(top - document.querySelector('.mast').getBoundingClientRect().bottom) < 2;
      }, id);
      if (id === 'work-foldlens')
        await page.waitForFunction(() => document.querySelector('#modelText').textContent.startsWith('Model 01'));
      if (id === 'work-world')
        await page.waitForFunction(() => Number(document.querySelector('#world-flight .world-time').value) < 20);
    }
  }
}

async function waitForTrack(page, id) {
  await page.waitForURL(home + '#' + id);
  await page.waitForFunction((key) => {
    const box = document.getElementById(key).getBoundingClientRect();
    return box.height > 0 && Math.abs(box.top - document.querySelector('.mast').offsetHeight) < 2;
  }, id);
}

async function verifyConversation(page) {
  await visit(page, '#work-offscript', 0);
  const scene = page.locator('#work-offscript');
  const options = scene.locator('.continuation:visible');
  const translations = scene.locator('.gloss:visible');
  assert.equal(await options.count(), 2);
  assert.equal(await scene.locator('.exchange-end:visible').count(), 0);
  assert.ok(await scene.locator('.ramen').evaluate(async (img) => {
    await img.decode();
    return img.naturalWidth > 0;
  }));
  // Both consequences are visible before a choice. No reading or focus
  // event should be necessary to make the second reply appear.
  await page.waitForFunction(() => [...document.querySelectorAll('#options .echo')].every(
    e => getComputedStyle(e).opacity === '1' && getComputedStyle(e).visibility === 'visible'
  ));
  assert.equal(await scene.locator('.echo svg.turn-art:visible').count(), 2);
  assert.deepEqual(await scene.locator('.echo p[lang=en]').allInnerTexts(), ['Thanks!', 'Friday works!']);
  assert.equal(await scene.locator('[data-playing]').count(), 0);
  assert.ok(await scene.locator('.decide').evaluate(e => !e.inert));
  const stem = scene.locator('.stem');
  const start = (await stem.boundingBox()).y;
  const sample = [
    ['Have fun!', 'Thanks! I’ve been craving ramen all day.'],
    ['Want to grab ramen on Friday?', 'Friday works! I could eat ramen every day.'],
  ];
  for (const [i, [continuation, line]] of sample.entries()) {
    const button = scene.locator('.continuation').nth(i);
    await button.focus();
    if (i) await button.click();
    else await page.keyboard.press('Enter');
    assert.equal(await options.count(), 0);
    assert.equal(await scene.locator('#your-reply [lang=en]:visible').innerText(), continuation);
    assert.equal(await scene.locator('#sam-reply [lang=en]:visible').innerText(), line);
    assert.equal(await translations.count(), 0);
    assert.ok(await scene.locator('.answer').evaluate((el) => document.activeElement === el));
    assert.ok(Math.abs((await stem.boundingBox()).y - start) < 2, 'Choice keeps the shared phrase still');
    await page.keyboard.press('Tab');
    assert.ok(await scene.locator('.retry').evaluate((el) => document.activeElement === el));
    await page.keyboard.press('Space');
    assert.ok(await button.evaluate((el) => document.activeElement === el));
    assert.equal(await options.count(), 2);
    assert.equal(await translations.count(), 0);
  }
}

async function verifyFlow(page, width) {
  // The notes expand the stage, especially on a phone. The first small
  // scroll should already move the text and leave the camera below it.
  await visit(page, '#work-foldlens', 0.5);
  const summary = page.locator('#work-foldlens summary');
  await summary.click();
  await page.waitForFunction(() => {
    const track = document.querySelector('#work-foldlens');
    const canvas = track.querySelector('.closeup');
    return (
      track.style.getPropertyValue('--rest') &&
      Math.abs(canvas.width / canvas.height - canvas.clientWidth / canvas.clientHeight) < 0.005
    );
  });
  const noteTop = (await summary.boundingBox()).y;
  await page.evaluate(() => scrollBy({ top: 48, behavior: 'instant' }));
  await page.waitForFunction(
    (y) => document.querySelector('#work-foldlens summary').getBoundingClientRect().top < y - 40,
    noteTop
  );
  await summary.click();
  await page.waitForFunction(() => !document.querySelector('#work-foldlens').style.getPropertyValue('--rest'));

  // A paused alternative should release the stage on the very next scroll.
  await visit(page, '#work-world', 0.32);
  const world = page.locator('#work-world');
  const height = await world.evaluate((el) => el.offsetHeight);
  await page.locator('[aria-controls="world-separation"]').click();
  await page.waitForFunction((h) => document.querySelector('#work-world').offsetHeight < h - 80, height);
  const visible = page.locator('#world-separation');
  const top = (await visible.boundingBox()).y;
  await page.evaluate(() => scrollBy({ top: 46, behavior: 'instant' }));
  await page.waitForFunction(
    (y) => document.querySelector('#world-separation').getBoundingClientRect().top < y - 35,
    top
  );
  await page.locator('[aria-controls="world-flight"]').click();
  await page.waitForFunction((h) => document.querySelector('#work-world').offsetHeight === h, height);

  // The ornament and live link move independently. Keyboard users can
  // walk the collection, change panels and come back to their original row.
  await page.locator('#all').evaluate((el) => el.scrollIntoView({ behavior: 'instant' }));
  await page.locator('.catalog.illustrated').waitFor();
  const plates = page.locator('#all .engraving');
  assert.equal(await plates.count(), 10);
  assert.equal(new Set(await plates.evaluateAll((els) => els.map((el) => el.dataset.form))).size, 10);
  const link = page.locator('.catalog [data-panel=part5]');
  await link.focus();
  // Exercise the scroll handler after focus even on very fast runners.
  await page.evaluate(async () => {
    scrollBy({ top: 1, behavior: 'instant' });
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  });
  const current = page.locator('#all .engraving.visible');
  assert.equal(await current.getAttribute('data-form'), 'part5');
  await page.keyboard.press('Tab');
  assert.equal(await current.getAttribute('data-form'), 'gci');
  await page.keyboard.press('Shift+Tab');
  assert.equal(await current.getAttribute('data-form'), 'part5');
  assert.equal(await link.locator('.engraving').count(), width <= 760 ? 1 : 0);
  const y = await page.evaluate(() => scrollY);
  await page.keyboard.press('Enter');
  const emblem = page.locator('#drawer[open] .engraving');
  assert.equal(await emblem.getAttribute('data-form'), 'part5');
  await page.locator('#drawer .nextlink button').click();
  assert.equal(await emblem.getAttribute('data-form'), 'gci');
  await page.keyboard.press('Escape');
  await page.locator('#drawer').waitFor({ state: 'hidden' });
  assert.ok(await link.evaluate((el) => el === document.activeElement));
  assert.equal(await page.evaluate(() => scrollY), y);
}

async function verifyStill(browser, viewport) {
  const page = await browser.newPage({ viewport });
  const fetched = [];
  page.on('request', (req) => {
    if (/wonder-.*mp4|v84.webp/.test(req.url())) fetched.push(req.url());
  });
  await page.addInitScript(() => Object.defineProperty(navigator.connection, 'saveData', { value: true }));
  try {
    await page.goto(home + '#work-offscript');
    await waitForTrack(page, 'work-offscript');
    assert.ok(await page.locator('#work-speech').isHidden());
    await page.locator('#friday').click();
    await page.locator('.catalog [href="#work-speech"]').click();
    await waitForTrack(page, 'work-speech');
    await page.locator('#screen.diptych').waitFor();
    assert.ok(
      await page.locator('#work-speech').evaluate((el) => el.offsetHeight - el.firstElementChild.offsetHeight <= 1)
    );
    await page.locator('.to-replies').click();
    await waitForTrack(page, 'work-offscript');
    assert.match(await page.locator('#sam-reply [lang=en]:visible').innerText(), /Friday works!/);
    // Allow the lazy scene to mount before positioning it at its last model.
    await visit(page, '#work-foldlens', 0);
    await page.locator('#structure:visible').waitFor();
    await visit(page, '#work-foldlens', 0.98);
    await page.waitForFunction(() => document.querySelector('#modelText').textContent.startsWith('Model 05'));
    assert.deepEqual(fetched, []);
  } finally {
    await page.close();
  }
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
      const premature = await page.evaluate(() => performance.getEntriesByType('resource')
        .map(r => new URL(r.name).pathname)
        .filter(p => /opening\/frames|tide\.webp|world\/bounce|home\/audio/.test(p)));
      assert.deepEqual(premature, [], 'Do not spend the first screen on later exhibits');
      await page.locator('.profile-actions a').click();
      await page.mouse.move(2, 2);
      await waitForTrack(page, 'works');
      await page.waitForFunction(() => document.querySelectorAll('.preview canvas:not([hidden])').length === 3);
      assert.equal(await page.locator('.selection-list .row small').count(), 0);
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
      const selectionTop = async (p) => {
        await visit(page, '#works', p);
        return (await page.locator('.selection').boundingBox()).y;
      };
      const first = await selectionTop(0.18);
      assert.ok(first > (await selectionTop(0.82)) + 5);
      assert.ok(Math.abs(first - (await selectionTop(0.18))) < 1);
      await page.locator('.selection-list .row').last().focus();
      assert.match(await page.locator('.row.chosen').innerText(), /Offscript/);
      await visit(page, '#work-foldlens', 0);
      await page.locator('#structure:visible').waitFor();
      for (const [step, count] of [[.075, 2], [.14, 3], [.205, 4], [.32, 5]]) {
        await visit(page, '#work-foldlens', step);
        await page.waitForFunction(n => document.querySelectorAll('[data-model].traced').length === n, count);
        assert.equal(await page.locator('[data-model][aria-pressed=true]').count(), count);
      }
      await visit(page, '[data-track=foldlens]', 0.99);
      await page.locator('#structure:visible').waitFor();
      await page.waitForFunction(() => document.querySelectorAll('[data-model][aria-pressed=true]').length === 5);
      assert.match(await page.locator('#modelText').innerText(), /5つの構造予測/);
      const closeup = page.locator('.closeup');
      assert.equal(await closeup.evaluate((el) => getComputedStyle(el).opacity), '1');
      const snapshot = () =>
        closeup.evaluate((el) => {
          const ctx = el.getContext('2d');
          const row = ctx.getImageData(0, Math.round(el.height * 0.5), el.width, 1).data;
          return row.reduce((hash, v) => (Math.imul(hash, 31) + v) | 0, 0);
        });
      const end = await snapshot();
      await visit(page, '#work-foldlens', 0.36);
      assert.notEqual(await snapshot(), end);
      await visit(page, '#work-foldlens', 0.79);
      assert.equal(await snapshot(), end);
      await page.locator('[data-model="2"]').click();
      assert.match(await page.locator('#modelText').innerText(), /Model 03/);
      assert.equal(await closeup.evaluate((el) => getComputedStyle(el).opacity), '0');
      await visit(page, '#work-foldlens', 0);
      await page.waitForFunction(() => document.querySelector('#modelText').textContent.startsWith('Model 01'));
      await visit(page, '[data-track=world]', 0.1);
      await page.locator('#world-flight.ready').waitFor();
      await page.waitForFunction(() => Number(document.querySelector('#world-flight .world-time').value) < 25);
      await page.locator('[data-floor=normal]').click();
      assert.equal(await page.locator('#prediction-time').inputValue(), '54');
      await page.locator('[data-floor=soft]').click();
      assert.match(await page.locator('#prediction-time').getAttribute('aria-valuetext'), /予測より下/);
      await page.locator('[data-floor=normal]').click();
      await visit(page, '[data-track=world]', 0.9);
      assert.equal(await page.locator('[data-floor=normal]').getAttribute('aria-pressed'), 'true');
      await page.waitForFunction(() => Number(document.querySelector('#world-flight .world-time').value) > 50);
      await verifyConversation(page);
      assert.deepEqual(clips, [], 'The main route never loads the optional film');
      const speech = '[data-track=speech]';
      assert.ok(await page.locator(speech).isHidden());
      await page.locator('.off-actions summary').click();
      await page.locator('.off-actions [href="#work-speech"]').click();
      await waitForTrack(page, 'work-speech');
      await visit(page, speech, 0.9);
      const film = page.locator('#player');
      const playable = await film.evaluate((el) => !!el.canPlayType('video/mp4; codecs="avc1.42E01E, mp4a.40.2"'));
      if (playable) {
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
      if (playable) {
        await visit(page, speech, 0.9);
        await page.waitForFunction(() => document.querySelector('#player').currentTime > 7);
        assert.ok(await film.evaluate((el) => el.paused && el.muted));
        await visit(page, speech, 0.08);
        await page.waitForFunction(() => document.querySelector('#player').currentTime < 3);
      }
      await page.locator('.to-replies').click();
      await waitForTrack(page, 'work-offscript');
      assert.ok(await film.evaluate((el) => el.paused && el.muted));
      await page.locator('.off-actions summary').click();
      await verifyEntries(page);
      await verifyFlow(page, viewport.width);
      await page.locator('a[data-panel=morphe]').click();
      await page.waitForFunction(() => document.querySelector('#chainDist')?.value.includes('Å'));
      await page.keyboard.press('Escape');
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.locator('#sculpt').waitFor({ state: 'hidden' });
      await page.locator('.thread').waitFor({ state: 'hidden' });
      assert.equal(await page.locator('.seam:visible').count(), 0);
      await verifyConversation(page);
      // Reduced motion uses a static view of the five tips, with no
      // sticky travel, so the difference is still visible on first visit.
      await visit(page, '#work-foldlens', 0);
      assert.equal(await closeup.evaluate((el) => getComputedStyle(el).opacity), '1');
      assert.equal(await page.locator('[data-model].traced').count(), 5);
      assert.notEqual(await page.locator('.story.fold').evaluate(e => getComputedStyle(e).position), 'sticky');
      const still = await snapshot();
      await page.evaluate(() => scrollBy({ top: 96, behavior: 'instant' }));
      await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
      assert.equal(await snapshot(), still);
      assert.notEqual(await page.locator('.selection').evaluate((el) => getComputedStyle(el).position), 'sticky');
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      await page.goto(home + '#foldlens-compare');
      await page.waitForURL(home + 'explore.html#foldlens-compare');
      await page.locator('#dust[data-state=ready]').waitFor();
      await page.locator('.wordmark').click();
      await page.waitForURL(home);
      // Direct arrivals must not fly through (and fetch) the sound film.
      await page.goto(home + 'studies/foldlens/');
      assert.equal(await page.locator('.label canvas').getAttribute('data-form'), '#work-foldlens');
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      clips.length = 0;
      await page.locator('.reading-head a[href$="#all"]').click();
      await page.waitForURL(home + '#all');
      await page.waitForFunction(
        () =>
          Math.abs(
            document.querySelector('#all').getBoundingClientRect().top - document.querySelector('.mast').offsetHeight
          ) < 2
      );
      assert.deepEqual(clips, []);
      assert.deepEqual(errors, []);
      await verifyStill(browser, viewport);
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
      await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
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
