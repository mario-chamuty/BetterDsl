// Every fixture page renders in every design and theme; the master switch and
// live design switching work.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { FIXTURES, fixtureUrl, launch, openFixture, serveFixtures, setSettings } from './helpers.mjs';

let browser;
let id;
before(async () => ({ browser, id } = await launch()));
after(() => browser.close());

for (const design of ['modern', 'minimal']) {
  for (const theme of ['light', 'dark']) {
    for (const name of Object.keys(FIXTURES)) {
      test(`${name} renders in the ${design} design, ${theme} theme`, async () => {
        await setSettings(browser, id, { design, theme });
        const page = await openFixture(browser, name);

        const state = await page.evaluate(() => ({
          designClass: [...document.documentElement.classList].find((name) => name.startsWith('bdsl-design-')),
          colorScheme: getComputedStyle(document.documentElement).colorScheme,
          bodyHeight: document.querySelector('#body').getBoundingClientRect().height,
          pageHeight: document.documentElement.scrollHeight,
          adsVisible: document.querySelector('.bdsl-ads').checkVisibility(),
        }));

        assert.equal(state.designClass, `bdsl-design-${design}`);
        assert.equal(state.colorScheme, theme);
        assert.ok(state.bodyHeight > 100, `#body is only ${state.bodyHeight}px high`);
        assert.ok(state.pageHeight > 600, `the page is only ${state.pageHeight}px high`);
        // Ads are moved above the footer, never hidden.
        assert.equal(state.adsVisible, true);
        await page.close();
      });
    }
  }
}

test('turned off, every page is the untouched site', async () => {
  const { browser: plain } = await launch({ extension: false });
  await setSettings(browser, id, { enabled: false });
  const snapshot = () => ({
    html: document.documentElement.outerHTML,
    styles: [...document.querySelectorAll('*')].map((element) => {
      const style = getComputedStyle(element);
      return `${element.tagName} ${style.display} ${style.color} ${style.backgroundColor} ${style.width} ${style.colorScheme}`;
    }),
  });

  for (const name of Object.keys(FIXTURES)) {
    const plainPage = await plain.newPage();
    await serveFixtures(plainPage);
    await plainPage.setViewport({ width: 1440, height: 900 });
    await plainPage.goto(fixtureUrl(name), { waitUntil: 'load' });
    const expected = await plainPage.evaluate(snapshot);
    await plainPage.close();

    // A page that started out enabled reloads itself once it reads the setting.
    const page = await browser.newPage();
    await serveFixtures(page);
    await page.setViewport({ width: 1440, height: 900 });
    await page.goto(fixtureUrl(name), { waitUntil: 'load' });
    await page.waitForFunction(
      () =>
        document.readyState === 'complete' &&
        JSON.parse(localStorage.getItem('betterdsl') ?? 'null')?.enabled === false &&
        ![...document.documentElement.classList].some((name) => name.startsWith('bdsl-')),
    );
    const actual = await page.evaluate(snapshot);
    await page.close();

    assert.equal(actual.html, expected.html, `${name}: the markup changed`);
    assert.deepEqual(actual.styles, expected.styles, `${name}: computed styles changed`);
  }
  await plain.close();
});

test('switching the extension off and on reloads open pages', async () => {
  await setSettings(browser, id, { enabled: true });
  const page = await openFixture(browser, 'article');
  const enhanced = () => ({
    classes: [...document.documentElement.classList].filter((name) => name.startsWith('bdsl-')).length,
    comments: document.querySelectorAll('.bdsl-ch').length,
  });
  const on = await page.evaluate(enhanced);

  const reloadOff = page.waitForNavigation({ waitUntil: 'load' });
  await setSettings(browser, id, { enabled: false });
  await reloadOff;
  const off = await page.evaluate(enhanced);

  const reloadOn = page.waitForNavigation({ waitUntil: 'load' });
  await setSettings(browser, id, { enabled: true });
  await reloadOn;
  const onAgain = await page.evaluate(enhanced);

  assert.ok(on.classes > 0);
  assert.equal(on.comments, 34);
  assert.deepEqual(off, { classes: 0, comments: 0 });
  assert.deepEqual(onAgain, on);
  await page.close();
});

test('the design and theme switch live, without a reload', async () => {
  await setSettings(browser, id, { design: 'modern', theme: 'light' });
  const page = await openFixture(browser, 'article');
  await page.evaluate(() => {
    window.loadedOnce = true;
  });
  const look = () => ({
    classes: [...document.documentElement.classList].filter((name) => name.startsWith('bdsl-')).sort(),
    newHeaderVisible: document.querySelector('.bdsl-ch').checkVisibility(),
    siteHeaderVisible: document.querySelector('div[id^="fh_"] > font.entry_info').checkVisibility(),
  });
  const modern = await page.evaluate(look);

  await setSettings(browser, id, { design: 'minimal', theme: 'dark' });
  await page.waitForFunction(() => document.documentElement.classList.contains('bdsl-design-minimal'));
  const minimal = await page.evaluate(look);

  assert.deepEqual(modern, {
    classes: ['bdsl-design-modern', 'bdsl-hide-collapse', 'bdsl-light'],
    newHeaderVisible: true,
    siteHeaderVisible: false,
  });
  assert.deepEqual(minimal, {
    classes: ['bdsl-dark', 'bdsl-design-minimal', 'bdsl-hide-collapse'],
    newHeaderVisible: false,
    siteHeaderVisible: true,
  });
  assert.equal(await page.evaluate(() => window.loadedOnce), true);
  await page.close();
});

test('the full-width switch drops the reading column on articles', async () => {
  await setSettings(browser, id, { design: 'modern', wideArticles: false });
  const column = await openFixture(browser, 'article');
  const columnWidth = await column.$eval('#body', (body) => body.getBoundingClientRect().width);
  await column.close();

  await setSettings(browser, id, { design: 'modern', wideArticles: true });
  const wide = await openFixture(browser, 'article');
  const wideWidth = await wide.$eval('#body', (body) => body.getBoundingClientRect().width);
  await wide.close();

  // 52rem reading column; at 1440px the content area is far wider.
  assert.equal(columnWidth, 832);
  assert.ok(wideWidth > 1000, `the full-width article is ${wideWidth}px wide`);
});

test('logged out, Moderný shows a "Prihlásiť sa" button and Minimalistický "neprihlásený" as one link', async () => {
  // The visible text of the login link, its target, and how many links to the
  // login page show (the site's own icon link must give way to the copy).
  const loginLink = () => {
    const link = document.querySelector('#title_bar .bdsl-login');
    return {
      text: [...link.children].filter((child) => child.checkVisibility()).map((child) => child.textContent || child.tagName.toLowerCase()).join(''),
      href: link.getAttribute('href'),
      filled: getComputedStyle(link).backgroundColor !== 'rgba(0, 0, 0, 0)',
      loginLinksVisible: [...document.querySelectorAll('#title_bar a[href="/user.php?action=login"]')].filter((a) => a.checkVisibility()).length,
    };
  };

  await setSettings(browser, id, { design: 'modern' });
  const modern = await openFixture(browser, 'home');
  const inModern = await modern.evaluate(loginLink);
  await modern.close();

  await setSettings(browser, id, { design: 'minimal' });
  const minimal = await openFixture(browser, 'home');
  const inMinimal = await minimal.evaluate(loginLink);
  await minimal.close();

  assert.deepEqual(inModern, { text: 'Prihlásiť sa', href: '/user.php?action=login', filled: true, loginLinksVisible: 1 });
  assert.deepEqual(inMinimal, { text: 'neprihlásený img', href: '/user.php?action=login', filled: false, loginLinksVisible: 1 });
});

test('the satellite map, broken on dsl.sk, is gone from the menu in both designs', async () => {
  const visible = {};
  for (const design of ['modern', 'minimal']) {
    await setSettings(browser, id, { design });
    const page = await openFixture(browser, 'home');
    visible[design] = await page.$eval('#menu a[href$="/map/index.php"]', (link) => link.checkVisibility());
    await page.close();
  }

  assert.deepEqual(visible, { modern: false, minimal: false });
});
