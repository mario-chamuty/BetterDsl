// Smoke test in Firefox: the extension loads and runs with its default settings.
// Puppeteer cannot open the extension's own pages in Firefox, so the settings
// cannot be changed here; the Chrome tests cover them.
// usage: FIREFOX=/path/to/firefox npm run test:firefox
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { fixtureUrl, serveFixtures } from './helpers.mjs';

const EXTENSION = fileURLToPath(new URL('../dist/firefox', import.meta.url));

let browser;
before(async () => {
  browser = await puppeteer.launch({ browser: 'firefox', executablePath: process.env.FIREFOX, headless: true });
  await browser.installExtension(EXTENSION);
});
after(() => browser.close());

test('the homepage gets the modern design and the structured news list', async () => {
  const page = await browser.newPage();
  await serveFixtures(page);
  await page.goto(fixtureUrl('home'), { waitUntil: 'load' });
  await page.waitForFunction(() => localStorage.getItem('betterdsl') !== null);

  const state = await page.evaluate(() => ({
    designClass: document.documentElement.classList.contains('bdsl-design-modern'),
    newsItems: document.querySelectorAll('.bdsl-news .bdsl-ni').length,
    adsVisible: document.querySelector('.bdsl-ads').checkVisibility(),
  }));

  assert.deepEqual(state, { designClass: true, newsItems: 10, adsVisible: true });
  await page.close();
});

test('comments by syntaxterror are collapsed in the discussion', async () => {
  const page = await browser.newPage();
  await serveFixtures(page);
  await page.goto(fixtureUrl('article'), { waitUntil: 'load' });
  await page.waitForFunction(() => document.querySelector('tr.bdsl-blocked') !== null);

  const state = await page.evaluate(() => ({
    comments: document.querySelectorAll('tr.bdsl-c').length,
    blocked: [...document.querySelectorAll('tr.bdsl-blocked .bdsl-author')].map((author) => author.textContent),
    noteVisible: document.querySelector('tr.bdsl-blocked .bdsl-note').checkVisibility(),
    bodyVisible: document.querySelector('tr.bdsl-blocked .bdsl-cb').checkVisibility(),
  }));

  assert.deepEqual(state, { comments: 34, blocked: ['syntaxterrorXXX, . Y'], noteVisible: true, bodyVisible: false });
  await page.close();
});
