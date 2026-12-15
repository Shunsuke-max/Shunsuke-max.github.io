// Capture with external images enabled. Offline coverage lives in portfolio.mjs.
export async function reviewPortfolio(browser) {
  const base = 'http://127.0.0.1:4173/';
  const cases = {
    intro: base,
    research: base + '#research',
    works: base + '#works',
    fold: base + '#work-foldlens',
    study: base + 'studies/foldlens/',
    reading: base + 'studies/ensemble/',
    english: base + 'en/',
    exhibit: base + 'exhibition/'
  };
  for (const width of [1440, 390]) {
    const page = await browser.newPage({
      viewport: {width, height: width === 1440 ? 900 : 844},
      reducedMotion: 'reduce'
    });
    try {
      for (const [name, url] of Object.entries(cases)) {
        console.log('Review screenshot', name, width);
        await page.goto(url, {timeout: 30000, waitUntil: 'load'});
        await page.evaluate(() => document.fonts.ready);
        // A same-document fragment jump can finish before the new poster paints.
        if (name === 'intro' || name === 'research') {
          const selector = name === 'intro' ? '.profile img' : '#research img';
          await page.waitForFunction(selector => {
            const img = document.querySelector(selector);
            const { top, bottom } = img.getBoundingClientRect();
            return top < innerHeight && bottom > 0 && img.complete && img.naturalWidth > 0;
          }, selector, { timeout: 15000 });
          await page.locator(selector).evaluate(img => img.decode());
        }
        await page.waitForFunction(() => {
          for (const img of document.images) {
            const {top, bottom} = img.getBoundingClientRect();
            if (top < innerHeight && bottom > 0 && !img.hidden && !img.complete) return false;
          }
          return true;
        }, undefined, {timeout: 15000});
        await page.screenshot({
          type: 'jpeg', quality: 84,
          path: `artifacts/screenshots/review-${name}-${width}.jpg`
        });
      }
    } finally {
      await page.close();
    }
  }
}
