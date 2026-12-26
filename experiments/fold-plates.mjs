// Rebuild the two registered plates after changing the prediction meshes.
// Run from the repository root, with the local site served on port 4173.
import { writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  const page = await browser.newPage();
  await page.goto('http://127.0.0.1:4173/assets/home/images/knot.webp');
  const plates = await page.evaluate(async () => {
    const { predictions } = await import('/assets/home/ribbon-surface.mjs');
    const { cameras, renderPlate } = await import('/assets/home/closeup.mjs');
    const meshes = await predictions();
    return cameras.map(camera => {
      const src = renderPlate(meshes, camera, 2);
      const image = document.createElement('canvas');
      image.width = camera.width;
      image.height = camera.height;
      const ctx = image.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(src, 0, 0, camera.width, camera.height);
      return [camera.name, image.toDataURL('image/webp', .94)];
    });
  });
  for (const [name, bytes] of plates) {
    if (!bytes.startsWith('data:image/webp;base64,')) throw new Error('WebP encoder unavailable');
    writeFileSync('assets/home/images/' + name + '.webp', Buffer.from(bytes.split(',')[1], 'base64'));
  }
} finally {
  await browser.close();
}
