// Takes the screenshots in docs/screenshots/ that the README shows. Pages come
// from the fixtures; their images load from the live site.
// usage: npm run screenshots
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { launch, openFixture, setSettings } from './helpers.mjs';

const dir = new URL('../docs/screenshots/', import.meta.url);
await mkdir(dir, { recursive: true });
const { browser, id } = await launch();

for (const [file, settings] of [
  ['modern-light.png', { design: 'modern', theme: 'light' }],
  ['modern-dark.png', { design: 'modern', theme: 'dark' }],
  ['minimal-light.png', { design: 'minimal', theme: 'light' }],
  ['minimal-dark.png', { design: 'minimal', theme: 'dark' }],
]) {
  await setSettings(browser, id, settings);
  const page = await openFixture(browser, 'home', { width: 1280, height: 800, images: true });
  await page.screenshot({ path: fileURLToPath(new URL(file, dir)) });
  await page.close();
  console.log(`docs/screenshots/${file}`);
}

// The collapsed syntaxterror comment with the comments around it.
await setSettings(browser, id, { design: 'modern', theme: 'light' });
const article = await openFixture(browser, 'article', { width: 1280, height: 800, images: true });
const clip = await article.evaluate(() => {
  const rows = document.querySelectorAll('tr.bdsl-c');
  const thread = document.querySelector('table.bdsl-thread').getBoundingClientRect();
  const top = rows[5].getBoundingClientRect().top + scrollY - 12;
  return { x: thread.left - 12, y: top, width: thread.width + 24, height: rows[8].getBoundingClientRect().bottom + scrollY + 12 - top };
});
await article.screenshot({ path: fileURLToPath(new URL('hidden-comment.png', dir)), clip, captureBeyondViewport: true });
await article.close();
console.log('docs/screenshots/hidden-comment.png');

await setSettings(browser, id, { blocked: ['syntaxterror', '/^Berg$/'] });
const popup = await browser.newPage();
await popup.setViewport({ width: 300, height: 600, deviceScaleFactor: 2 });
await popup.goto(`chrome-extension://${id}/src/popup/popup.html`);
await popup.waitForFunction(() => document.querySelector('#blocked').value !== '');
// The switches slide into the stored state.
await popup.evaluate(() => Promise.all(document.getAnimations().map((animation) => animation.finished)));
const height = await popup.evaluate(() => Math.ceil(document.body.getBoundingClientRect().height));
await popup.screenshot({ path: fileURLToPath(new URL('popup.png', dir)), clip: { x: 0, y: 0, width: 300, height } });
console.log('docs/screenshots/popup.png');

await browser.close();
