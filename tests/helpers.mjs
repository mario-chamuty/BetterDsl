// Shared setup for the browser tests: Chrome with the built extension, and dsl.sk
// pages served from tests/fixtures/ so the tests do not depend on the live site.
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

export const EXTENSION = fileURLToPath(new URL('../dist/chrome', import.meta.url));

// The pages the tests open (refresh with `npm run fixtures`).
export const FIXTURES = {
  home: { path: '/', file: 'home.html' },
  archive: { path: '/index.php?page=28282', file: 'archive.html' },
  newsArchive: { path: '/index_news.php?page=31219', file: 'news-archive.html' },
  tags: { path: '/articles.php?tags=55', file: 'tags.html' },
  article: { path: '/article.php?article=34238', file: 'article.html' },
  login: { path: '/user.php?action=login', file: 'login.html' },
  register: { path: '/user.php?action=register', file: 'register.html' },
  forum: { path: '/forum.php', file: 'forum.html' },
  prices: { path: '/prices.php', file: 'prices.html' },
  speedmeter: { path: '/speedmeter.php', file: 'speedmeter.html' },
  speedResult: { path: '/speedmeter.php?id=speed_show', file: 'speed-result.html' },
  googlemeter: { path: '/googlemeter.php', file: 'googlemeter.html' },
  search: { path: '/search.php?action=search&keyword=optika&page=24723', file: 'search.html' },
  searchEmpty: { path: '/search.php?action=search&keyword=qqxxzzyy', file: 'search-empty.html' },
};

const STYLESHEETS = {
  '/css/default_27.css': 'default_27.css',
  '/css/prettyPhoto.css': 'prettyPhoto.css',
};

export function fixtureUrl(name) {
  return `https://www.dsl.sk${FIXTURES[name].path}`;
}

export function fixtureFile(file) {
  return readFile(new URL(`fixtures/${file}`, import.meta.url));
}

// Chrome, with the extension unless `extension` is false. Returns the browser and
// the extension id (null without the extension).
export async function launch({ extension = true } = {}) {
  const browser = await puppeteer.launch({
    channel: 'chrome',
    headless: true,
    pipe: true,
    enableExtensions: extension,
  });
  try {
    const id = extension ? (await browser.installExtension(EXTENSION)).id : null;
    return { browser, id };
  } catch (error) {
    await browser.close();
    throw error;
  }
}

// Replaces the stored settings, the same way the popup does: what `settings`
// leaves out falls back to the defaults.
export async function setSettings(browser, id, settings) {
  const page = await browser.newPage();
  await page.goto(`chrome-extension://${id}/src/popup/popup.html`);
  await page.evaluate((values) => chrome.storage.sync.clear().then(() => chrome.storage.sync.set(values)), settings);
  await page.close();
}

// Serves the fixture pages and the site's stylesheets. Everything else (images,
// the site's scripts, the cookie banner) is blocked, unless `images` lets images
// load from the live site, for screenshots.
export async function serveFixtures(page, { images = false } = {}) {
  const pages = new Map(Object.values(FIXTURES).map(({ path, file }) => [path, file]));
  await page.setRequestInterception(true);
  page.on('request', async (request) => {
    const url = new URL(request.url());
    const path = url.pathname + url.search;
    if (url.hostname === 'www.dsl.sk' && pages.has(path)) {
      await request.respond({
        status: 200,
        contentType: 'text/html; charset=windows-1250',
        body: await fixtureFile(pages.get(path)),
      });
    } else if (url.hostname === 'www.dsl.sk' && STYLESHEETS[path]) {
      await request.respond({ status: 200, contentType: 'text/css', body: await fixtureFile(STYLESHEETS[path]) });
    } else if (images && request.resourceType() === 'image') {
      await request.continue();
    } else {
      await request.abort();
    }
  });
}

// Opens a fixture page and waits until the extension has applied the settings.
export async function openFixture(browser, name, { width = 1440, height = 900, colorScheme = 'light', images = false } = {}) {
  const page = await browser.newPage();
  await serveFixtures(page, { images });
  await page.setViewport({ width, height });
  await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: colorScheme }]);
  await clearCache(page);
  await page.goto(fixtureUrl(name), { waitUntil: 'load' });
  await settled(page);
  return page;
}

// Removes the settings the content script mirrors into the site's localStorage,
// so that settled() can tell when the next page has written its own.
export async function clearCache(page) {
  const session = await page.createCDPSession();
  await session.send('Storage.clearDataForOrigin', { origin: 'https://www.dsl.sk', storageTypes: 'local_storage' });
  await session.detach();
}

// Waits until the page has applied the settings from storage.sync. The content
// script mirrors them into the site's localStorage in the same task.
export async function settled(page) {
  await page.waitForFunction(() => localStorage.getItem('betterdsl') !== null);
  await page.evaluate(() => new Promise(requestAnimationFrame));
}
