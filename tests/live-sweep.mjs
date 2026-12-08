// Opens one page of every kind linked from the live dsl.sk homepage, in both
// designs, and checks that none of them renders blank. Catches site changes the
// fixtures do not have. Needs the network.
// usage: npm run test:live
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { launch, setSettings } from './helpers.mjs';

let browser;
let id;
let urls;
before(async () => {
  ({ browser, id } = await launch());
  const page = await browser.newPage();
  await page.goto('https://www.dsl.sk/', { waitUntil: 'load' });
  // One URL per script and set of query parameters, e.g. article.php?article.
  urls = await page.evaluate(() => {
    const byKind = new Map();
    for (const link of document.querySelectorAll('a[href]')) {
      const url = new URL(link.href);
      if (url.hostname === 'www.dsl.sk' && !url.pathname.startsWith('/map/')) {
        const kind = `${url.pathname}?${[...url.searchParams.keys()].sort().join(',')}`;
        byKind.set(kind, byKind.get(kind) ?? url.href.replace(/#.*/, ''));
      }
    }
    return [...byKind.values()];
  });
  urls.push('https://www.dsl.sk/user.php?action=login', 'https://www.dsl.sk/user.php?action=register');
  await page.close();
});
after(() => browser.close());

for (const design of ['modern', 'minimal']) {
  test(`no page is blank in the ${design} design`, async () => {
    await setSettings(browser, id, { design });
    const page = await browser.newPage();
    await page.setViewport({ width: 1440, height: 900 });
    const blank = [];
    for (const url of new Set(urls)) {
      const response = await page.goto(url, { waitUntil: 'load' });
      // The RSS export is XML, which the extension leaves alone.
      if (!response.headers()['content-type'].startsWith('text/html')) {
        continue;
      }
      await page.waitForFunction((name) => document.documentElement.classList.contains(`bdsl-design-${name}`), {}, design);
      const { bodyHeight, pageHeight } = await page.evaluate(() => ({
        bodyHeight: document.querySelector('#body')?.getBoundingClientRect().height ?? 0,
        pageHeight: document.documentElement.scrollHeight,
      }));
      if (bodyHeight < 100 || pageHeight < 600) {
        blank.push(`${url} (#body ${bodyHeight}px, page ${pageHeight}px)`);
      }
    }
    await page.close();
    assert.deepEqual(blank, []);
  });
}
