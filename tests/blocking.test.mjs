// Hiding comments by blocked authors, on the discussion under article 34238.
// The fixture has 34 comments. "syntaxterrorXXX, . Y" wrote one, at depth 6, with
// five replies below it (Ján z dvora. and Berg, depths 7-11); the next comment is
// a sibling at depth 6. Berg wrote three comments, "Lyta ZkrachZneuzNasranAChudobna" two.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { launch, openFixture, setSettings } from './helpers.mjs';

let browser;
let id;
before(async () => ({ browser, id } = await launch()));
after(() => browser.close());

test('collapse mode leaves a placeholder instead of the comment, and keeps its replies', async () => {
  await setSettings(browser, id, { hideComments: true, hideMode: 'collapse', blocked: ['syntaxterror'] });
  const page = await openFixture(browser, 'article');

  const state = await page.evaluate(() => {
    const row = document.querySelector('tr.bdsl-blocked');
    return {
      blocked: document.querySelectorAll('tr.bdsl-blocked').length,
      visibleRows: [...document.querySelectorAll('tr.bdsl-c')].filter((tr) => tr.checkVisibility()).length,
      noteText: row.querySelector('.bdsl-note-text').textContent,
      noteVisible: row.querySelector('.bdsl-note').checkVisibility(),
      bodyVisible: row.querySelector('.bdsl-cb').checkVisibility(),
      actionsVisible: row.querySelector('.bdsl-ca').checkVisibility(),
    };
  });

  assert.deepEqual(state, {
    blocked: 1,
    visibleRows: 34,
    noteText: 'Skrytý komentár · syntaxterrorXXX, . Y',
    noteVisible: true,
    bodyVisible: false,
    actionsVisible: false,
  });
  await page.close();
});

test('the placeholder button reveals the comment and hides it again', async () => {
  await setSettings(browser, id, { hideComments: true, hideMode: 'collapse', blocked: ['syntaxterror'] });
  const page = await openFixture(browser, 'article');

  await page.click('tr.bdsl-blocked .bdsl-note-toggle');
  const revealed = await page.$eval('tr.bdsl-blocked', (row) => ({
    bodyVisible: row.querySelector('.bdsl-cb').checkVisibility(),
    button: row.querySelector('.bdsl-note-toggle').textContent,
    expanded: row.querySelector('.bdsl-note-toggle').getAttribute('aria-expanded'),
  }));
  await page.click('tr.bdsl-blocked .bdsl-note-toggle');
  const hidden = await page.$eval('tr.bdsl-blocked', (row) => ({
    bodyVisible: row.querySelector('.bdsl-cb').checkVisibility(),
    button: row.querySelector('.bdsl-note-toggle').textContent,
    expanded: row.querySelector('.bdsl-note-toggle').getAttribute('aria-expanded'),
  }));

  assert.deepEqual(revealed, { bodyVisible: true, button: 'Skryť', expanded: 'true' });
  assert.deepEqual(hidden, { bodyVisible: false, button: 'Zobraziť', expanded: 'false' });
  await page.close();
});

test('thread mode hides the comment and every reply below it, but not its siblings', async () => {
  await setSettings(browser, id, { hideComments: true, hideMode: 'thread', blocked: ['syntaxterror'] });
  const page = await openFixture(browser, 'article');

  const rows = await page.$$eval('tr.bdsl-c', (trs) =>
    trs.map((tr) => ({
      author: tr.querySelector('.bdsl-author').textContent,
      depth: Number(tr.style.getPropertyValue('--d')),
      visible: tr.checkVisibility(),
    })),
  );

  assert.deepEqual(
    rows.filter((row) => !row.visible).map(({ author, depth }) => `${depth} ${author}`),
    ['6 syntaxterrorXXX, . Y', '7 Ján z dvora.', '8 Berg', '9 Ján z dvora.', '10 Berg', '11 Ján z dvora.'],
  );
  assert.deepEqual(rows[12], { author: 'Ján z dvora.', depth: 6, visible: true });
  await page.close();
});

test('a plain name matches any author containing it, ignoring case', async () => {
  await setSettings(browser, id, { blocked: ['berg'] });
  const page = await openFixture(browser, 'article');

  const blocked = await page.$$eval('tr.bdsl-blocked .bdsl-author', (authors) => authors.map((author) => author.textContent));

  assert.deepEqual(blocked, ['Berg', 'Berg', 'Berg']);
  await page.close();
});

test('a regular expression matches only the authors it describes', async () => {
  await setSettings(browser, id, { blocked: ['/^Lyta Zkrach/'] });
  const page = await openFixture(browser, 'article');

  const blocked = await page.$$eval('tr.bdsl-blocked .bdsl-author', (authors) => authors.map((author) => author.textContent));

  // "LytaRyta Hochbatnica 3-rybá" answers in the same thread and stays.
  assert.deepEqual(blocked, ['Lyta ZkrachZneuzNasranAChudobna', 'Lyta ZkrachZneuzNasranAChudobna']);
  await page.close();
});

test('an invalid regular expression is skipped and the other lines still apply', async () => {
  await setSettings(browser, id, { blocked: ['/[a-/', 'berg'] });
  const page = await openFixture(browser, 'article');

  const blocked = await page.$$eval('tr.bdsl-blocked .bdsl-author', (authors) => authors.map((author) => author.textContent));

  assert.deepEqual(blocked, ['Berg', 'Berg', 'Berg']);
  await page.close();
});

test('editing the list applies to open pages without a reload', async () => {
  await setSettings(browser, id, { blocked: ['syntaxterror'] });
  const page = await openFixture(browser, 'article');
  await page.evaluate(() => {
    window.loadedOnce = true;
  });

  await setSettings(browser, id, { blocked: ['berg'] });
  await page.waitForFunction(() => document.querySelectorAll('tr.bdsl-blocked').length === 3);

  assert.equal(await page.evaluate(() => window.loadedOnce), true);
  assert.deepEqual(
    await page.$$eval('tr.bdsl-blocked .bdsl-author', (authors) => authors.map((author) => author.textContent)),
    ['Berg', 'Berg', 'Berg'],
  );
  await page.close();
});

test('with hiding off every comment is shown', async () => {
  await setSettings(browser, id, { hideComments: false, blocked: ['syntaxterror'] });
  const page = await openFixture(browser, 'article');

  const state = await page.evaluate(() => ({
    htmlClass: [...document.documentElement.classList].filter((name) => name.startsWith('bdsl-hide-')),
    visibleBodies: [...document.querySelectorAll('tr.bdsl-c .bdsl-cb')].filter((body) => body.checkVisibility()).length,
    visibleNotes: [...document.querySelectorAll('.bdsl-note')].filter((note) => note.checkVisibility()).length,
  }));

  assert.deepEqual(state, { htmlClass: [], visibleBodies: 34, visibleNotes: 0 });
  await page.close();
});

test('the minimal design hides comments the same way', async () => {
  await setSettings(browser, id, { design: 'minimal', hideMode: 'collapse', blocked: ['syntaxterror'] });
  const collapsed = await openFixture(browser, 'article');
  const collapse = await collapsed.$eval('tr.bdsl-blocked', (row) => ({
    noteVisible: row.querySelector('.bdsl-note').checkVisibility(),
    headerVisible: row.querySelector('div[id^="fh_"]').checkVisibility(),
  }));
  await collapsed.close();

  await setSettings(browser, id, { design: 'minimal', hideMode: 'thread', blocked: ['syntaxterror'] });
  const threaded = await openFixture(browser, 'article');
  const visibleRows = await threaded.$$eval('tr.bdsl-c', (trs) => trs.filter((tr) => tr.checkVisibility()).length);
  await threaded.close();

  assert.deepEqual(collapse, { noteVisible: true, headerVisible: false });
  assert.equal(visibleRows, 28);
});

test('the blocked list stays out of the site’s localStorage', async () => {
  await setSettings(browser, id, { blocked: ['syntaxterror', '/^Berg$/'] });
  const page = await openFixture(browser, 'article');

  const cached = await page.evaluate(() => localStorage.getItem('betterdsl'));

  assert.equal(JSON.parse(cached).blocked, undefined);
  assert.doesNotMatch(cached, /syntaxterror|Berg/);
  await page.close();
});
