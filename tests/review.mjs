// Capture with external images enabled. Offline coverage lives in portfolio.mjs.
export async function reviewPortfolio(browser) {
  const base = 'http://127.0.0.1:4173/';
  const cases = {
    before: 'https://shunsuke-max.github.io/',
    after: base,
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
        try {
          await page.goto(url, {timeout: 18000, waitUntil: 'domcontentloaded'});
          await page.evaluate(() => document.fonts.ready);
          await page.evaluate(async () => {
            for (const img of document.images) {
              const {top, bottom} = img.getBoundingClientRect();
              if (top < innerHeight && bottom > 0 && !img.hidden) await img.decode();
            }
          });
          const data = await page.screenshot({
            type: 'jpeg', quality: 84,
            path: `artifacts/screenshots/review-${name}-${width}.jpg`
          });
          console.log('Preview-'+name+'-'+width+' '+data.toString('base64'));
        } catch (error) {
          if (name !== 'before') throw error;
          console.warn('Public snapshot unavailable', error.message);
        }
      }
    } finally {
      await page.close();
    }
  }
}
