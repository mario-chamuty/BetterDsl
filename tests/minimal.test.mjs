// The "Minimalistický" design is a port of the user's Stylus theme
// (tests/fixtures/stylus-theme.css). In the light theme a page must look exactly
// like the site with the original theme: same pixels, down to the ads section
// the extension adds above the footer.
//
// Left out on purpose: the article, whose square ad moves out of the text, so
// the text reflows; and login, registration and the archives of older articles
// and news, which the original theme leaves blank (it hides the last table cell,
// and these pages have only one per row; see the top of minimal.css). The search
// field gets the same placeholder on both pages, and on both the satellite map's
// menu box is gone (the map does not work on dsl.sk, so every design hides it).
// The pager buttons, the login link and the copy of the search results are the
// design's own additions: they are removed before the comparison, which brings
// back the site's markup they replace.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { after, before, test } from 'node:test';
import { fixtureFile, fixtureUrl, launch, openFixture, serveFixtures, setSettings } from './helpers.mjs';

let browser;
let id;
let stylus;
before(async () => ({ browser, id } = await launch()));
before(async () => ({ browser: stylus } = await launch({ extension: false })));
after(() => browser.close());
after(() => stylus.close());

for (const name of ['home', 'forum', 'prices', 'speedmeter', 'googlemeter', 'speedResult', 'search']) {
  test(`${name} looks exactly as with the Stylus theme`, async () => {
    await setSettings(browser, id, { design: 'minimal', theme: 'light' });
    const page = await openFixture(browser, name);
    await page.evaluate(() => document.querySelectorAll('.bdsl-pager, .bdsl-login, .bdsl-search').forEach((added) => added.remove()));
    const height = await page.evaluate(() => Math.min(900, document.querySelector('.bdsl-ads').getBoundingClientRect().top));
    const actual = await page.screenshot({ clip: { x: 0, y: 0, width: 1440, height } });
    await page.close();

    // Stylus injects its style at document start. Chrome's quirks-mode table
    // colors depend on that, so the original is set up the same way.
    const original = await stylus.newPage();
    await serveFixtures(original);
    await original.setViewport({ width: 1440, height: 900 });
    await original.evaluateOnNewDocument((css) => {
      new MutationObserver((_, observer) => {
        if (document.documentElement) {
          observer.disconnect();
          const style = document.createElement('style');
          style.textContent = css;
          document.documentElement.append(style);
        }
      }).observe(document, { childList: true });
    }, (await fixtureFile('stylus-theme.css')).toString());
    await original.goto(fixtureUrl(name), { waitUntil: 'load' });
    await original.evaluate(() => {
      document.querySelector('#menu input[name="keyword"]').placeholder = 'Hľadať…';
      document.querySelector('#menu a[href$="/map/index.php"]').closest('#menu > div').style.display = 'none';
    });
    const expected = await original.screenshot({ clip: { x: 0, y: 0, width: 1440, height } });
    await original.close();

    if (!actual.equals(expected)) {
      const dir = new URL('../test-results/', import.meta.url);
      await mkdir(dir, { recursive: true });
      await writeFile(new URL(`minimal-${name}-extension.png`, dir), actual);
      await writeFile(new URL(`minimal-${name}-stylus.png`, dir), expected);
      assert.fail(`${name} differs from the Stylus theme, see test-results/minimal-${name}-*.png`);
    }
  });
}
