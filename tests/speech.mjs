import assert from 'node:assert/strict';
import { contrast } from '../assets/speech/analysis.mjs';

export async function verifySpeech(page) {
  const root = page.locator('.voice');
  const mic = root.locator('[data-mic]');
  const ai = root.locator('[data-analyze]');
  const take = root.locator('[data-play=take]');
  const message = root.locator('.voice-message');
  const right = root.locator('[data-play=right]');
  const model = '**/assets/speech/recognize.mjs';
  const expected = {
    actual: ['IH', 'Z', 'IH', 'T', 'R', 'AY', 'T'], distance: 1,
    details: [{}, {}, { observed: ['R', 'AY', 'T'] }],
    audio: { trimmedLeadMs: 380 },
    frames: [10, 13, 17, 20, 23, 27, 37].map(startFrame => ({ startFrame, endFrame: startFrame + 1 }))
  };
  assert.equal(contrast(expected, .2).onset, 'R');
  assert.equal(contrast({ ...expected, actual: ['R', 'AY', 'T'] }), null);
  assert.equal(contrast({ ...expected, actual: [...expected.actual, 'N', 'AW'] }), null);
  assert.equal(contrast({ ...expected, distance: 6 }), null);

  let loads = 0;
  await page.route(model, route => { loads++; return route.abort(); });
  await root.scrollIntoViewIfNeeded();
  assert.match(await root.locator('#voice-download').textContent(), /140 MB/);
  await right.press('Enter');
  await page.waitForFunction(() => document.querySelector('.voice [data-time]').textContent.includes('/'));
  assert.equal(await right.getAttribute('aria-pressed'), 'true');
  assert.equal(await root.locator('.voice-head').isHidden(), true, 'Honor reduced motion');
  assert.equal(loads, 0, 'Listening does not start the model');
  await page.evaluate(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('', 'NotAllowedError'));
  });
  await mic.click();
  await message.waitFor();
  assert.match(await message.textContent(), /マイクが許可/);
  assert.equal(await right.isEnabled(), true);
  await ai.click();
  await page.waitForFunction(() => document.querySelector('.voice-message').textContent.includes('AIを準備できません'));
  assert.equal(loads, 1);
  assert.equal(await mic.isEnabled(), true);

  // CI uses a synthetic microphone and a fixed worker response. It must
  // never request hardware access or download the actual inference model.
  await page.unroute(model);
  await page.route(model, route => route.fulfill({
    contentType: 'text/javascript',
    body: `onmessage = ({ data }) => {
      if (!(data.samples instanceof Float32Array) || !data.samples.some(x => Math.abs(x) > 0.001)
          || data.samples.length > 70401 || data.text !== 'Is it light?') throw Error('invalid audio input');
      postMessage({type:'result', ...${JSON.stringify(expected)}});
    };`
  }));
  await page.evaluate(() => {
    const context = new AudioContext();
    const tone = context.createOscillator();
    const output = context.createMediaStreamDestination();
    tone.connect(output);
    tone.start();
    window.testAudio = context;
    window.testTrack = output.stream.getAudioTracks()[0];
    navigator.mediaDevices.getUserMedia = async () => {
      await context.resume();
      return output.stream;
    };
  });
  await mic.click();
  await page.waitForFunction(() => document.querySelector('.voice [data-source]').textContent === '録音中'
    && parseFloat(document.querySelector('.voice [data-time]').textContent) >= 1);
  await mic.click();
  await take.waitFor();
  assert.equal(await page.evaluate(() => window.testTrack.readyState), 'ended');
  assert.equal(await take.getAttribute('aria-pressed'), 'true');
  await ai.click();
  await root.locator('.voice-result b').waitFor();
  assert.match(await root.locator('.voice-result').textContent(), /R.*right/);
  assert.equal(await ai.innerText(), '単語だけ聴く');
  await ai.click();
  await root.locator('[data-analyze].is-playing').waitFor({ state: 'hidden' });
  await root.locator('[data-delete]').click();
  assert.equal(await take.isVisible(), false);
  assert.equal(await root.locator('.voice-result').textContent(), '');
  assert.equal(await mic.evaluate(button => document.activeElement === button), true);
  await page.evaluate(() => window.testAudio.close());
}
