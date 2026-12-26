import assert from 'node:assert/strict';

export async function verifyWorld(page) {
  const flight = page.locator('#world-flight');
  await flight.scrollIntoViewIfNeeded();
  const flightTime = flight.locator('.world-time');
  const description = () => flightTime.getAttribute('aria-valuetext');
  assert.doesNotMatch(await page.locator('#work-world').textContent(), /\d\s*cm|センチ/);
  await flightTime.waitFor({ state: 'visible' });
  assert.equal(await flightTime.inputValue(), '54');
  assert.match(await description(), /弾みにくい床.*予測より下/);
  await flight.locator('[data-floor=normal]').press('Enter');
  assert.equal(await flightTime.inputValue(), '54');
  assert.match(await description(), /学習時と同じ床.*重な/);
  await flight.getByRole('button', { name: '最初から再生' }).click();
  await page.waitForFunction(() => document.querySelector('#world-flight .world-time').valueAsNumber < 40);
  await flightTime.press('Home');
  assert.match(await description(), /観測中/);
  await flightTime.fill('54');
  await flight.locator('[data-floor=soft]').click();
  assert.match(await description(), /弾みにくい床.*予測より下/);
  assert.equal(await flight.evaluate(el => el.scrollWidth <= el.clientWidth + 1), true);

  await page.locator('[aria-controls="world-separation"]').click();
  const figure = page.locator('#world-separation');
  await figure.scrollIntoViewIfNeeded();
  const play = figure.locator('.world-play');
  await play.waitFor({ state: 'visible' });
  const timeline = figure.locator('.world-time');
  const percent = async () => parseInt(await figure.locator('.world-area b').textContent(), 10);
  const view = name => figure.locator('[data-view="' + name + '"]').click();
  assert.equal(await play.getAttribute('aria-label'), '再生');
  const overlap = await timeline.inputValue();
  const initial = await percent();
  assert.ok(initial > 50 && initial < 75);

  await view('mask');
  // At the opening pose the same ball appears inside and outside the ring.
  const regions = await figure.locator('canvas').last().evaluate(canvas => {
    const ctx = canvas.getContext('2d');
    return [.47, .56, .65].map(x => {
      const [r, g] = ctx.getImageData(Math.round(x * canvas.width), canvas.height / 2, 1, 1).data;
      return r > g + 40 ? 'ball' : g > r + 40 ? 'wheel' : 'background';
    });
  });
  assert.deepEqual(regions, ['ball', 'wheel', 'ball']);
  await view('split');
  const boundary = figure.locator('.world-split input');
  await boundary.press('ArrowRight');
  const left = await boundary.inputValue();
  assert.ok(await figure.locator('canvas').last().evaluate((c, n) => c.style.clipPath.includes(n + '%'), left));
  assert.equal(await timeline.inputValue(), overlap);
  assert.equal(await percent(), initial);

  await timeline.press('Home');
  assert.equal(await percent(), 100);
  assert.equal(await figure.locator('[data-step="-1"]').getAttribute('aria-disabled'), 'true');
  await figure.locator('[data-step="1"]').click();
  assert.equal(await timeline.inputValue(), '2');
  await timeline.fill('61');
  assert.ok(await percent() < initial);
  assert.equal(await boundary.inputValue(), left);
  await timeline.press('End');
  assert.equal(await percent(), 100);
  await figure.getByRole('button', { name: '最初から再生' }).click();
  await page.waitForFunction(() => {
    const frame = document.querySelector('#world-separation .world-time').valueAsNumber;
    return frame > 1 && frame < 121;
  });
  await figure.getByRole('button', { name: '一時停止' }).click();
  await figure.locator('.world-reset').click();
  assert.equal(await timeline.inputValue(), overlap);
  assert.equal(await percent(), initial);
  await view('scene');
  assert.equal(await boundary.isVisible(), false);
  assert.equal(await figure.evaluate(el => el.scrollWidth <= el.clientWidth + 1), true);
  await page.locator('[aria-controls="world-flight"]').click();
  assert.equal(await flightTime.inputValue(), '54');
  assert.match(await description(), /弾みにくい床.*予測より下/);
  assert.match(await page.locator('#work-world .case-lead').innerText(), /どこに現れる/);
}
