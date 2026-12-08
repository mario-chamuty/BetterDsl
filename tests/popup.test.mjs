// The settings popup, opened as a page of the extension.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { launch, setSettings } from './helpers.mjs';

let browser;
let id;
before(async () => ({ browser, id } = await launch()));
after(() => browser.close());

test('shows the stored settings', async () => {
  await setSettings(browser, id, {
    design: 'minimal',
    theme: 'dark',
    wideArticles: true,
    hideMode: 'thread',
    blocked: ['syntaxterror', '/^Berg$/'],
  });
  const popup = await browser.newPage();
  await popup.goto(`chrome-extension://${id}/src/popup/popup.html`);
  await popup.waitForFunction(() => document.querySelector('#blocked').value !== '');

  const shown = await popup.evaluate(() => ({
    enabled: document.querySelector('#enabled').checked,
    design: document.querySelector('#design').value,
    theme: document.querySelector('input[name="theme"]:checked').value,
    wideArticles: document.querySelector('#wide-articles').checked,
    hideComments: document.querySelector('#hide-comments').checked,
    hideMode: document.querySelector('input[name="hide-mode"]:checked').value,
    blocked: document.querySelector('#blocked').value,
    hint: [...document.querySelectorAll('#hiding .hint[data-mode]')].filter((hint) => hint.checkVisibility()).map((hint) => hint.dataset.mode),
  }));

  assert.deepEqual(shown, {
    enabled: true,
    design: 'minimal',
    theme: 'dark',
    wideArticles: true,
    hideComments: true,
    hideMode: 'thread',
    blocked: 'syntaxterror\n/^Berg$/',
    hint: ['thread'],
  });
  await popup.close();
});

test('the list is saved one trimmed line per entry, without empty lines', async () => {
  await setSettings(browser, id, {});
  const popup = await browser.newPage();
  await popup.goto(`chrome-extension://${id}/src/popup/popup.html`);
  await popup.waitForFunction(() => document.querySelector('#blocked').value === 'syntaxterror');

  await popup.click('#blocked');
  await popup.keyboard.down('Control');
  await popup.keyboard.press('a');
  await popup.keyboard.up('Control');
  await popup.keyboard.type('  Berg \n\n/^Lyta Zkrach/\n');
  await popup.waitForFunction(
    async () => JSON.stringify((await chrome.storage.sync.get('blocked')).blocked) === '["Berg","/^Lyta Zkrach/"]',
    { polling: 100 },
  );

  assert.equal(await popup.$eval('#blocked-errors', (error) => error.textContent), '');
  await popup.close();
});

test('an invalid regular expression is flagged with its line, and saved anyway', async () => {
  await setSettings(browser, id, {});
  const popup = await browser.newPage();
  await popup.goto(`chrome-extension://${id}/src/popup/popup.html`);
  await popup.waitForFunction(() => document.querySelector('#blocked').value === 'syntaxterror');

  await popup.click('#blocked');
  await popup.keyboard.press('End');
  await popup.keyboard.type('\n\n/[a-/');
  await popup.waitForFunction(
    async () => JSON.stringify((await chrome.storage.sync.get('blocked')).blocked) === '["syntaxterror","/[a-/"]',
    { polling: 100 },
  );
  const invalid = await popup.evaluate(() => ({
    error: document.querySelector('#blocked-errors').textContent,
    ariaInvalid: document.querySelector('#blocked').getAttribute('aria-invalid'),
  }));

  await popup.keyboard.press('Backspace');
  await popup.keyboard.type('z]/');
  const fixed = await popup.evaluate(() => ({
    error: document.querySelector('#blocked-errors').textContent,
    ariaInvalid: document.querySelector('#blocked').getAttribute('aria-invalid'),
  }));

  assert.deepEqual(invalid, { error: 'Neplatný regulárny výraz na riadku 3', ariaInvalid: 'true' });
  assert.deepEqual(fixed, { error: '', ariaInvalid: 'false' });
  await popup.close();
});

test('choosing the hiding mode saves it and shows its description', async () => {
  await setSettings(browser, id, {});
  const popup = await browser.newPage();
  await popup.goto(`chrome-extension://${id}/src/popup/popup.html`);
  await popup.waitForFunction(() => document.querySelector('input[name="hide-mode"]:checked')?.value === 'collapse');

  await popup.click('input[name="hide-mode"][value="thread"] + span');
  await popup.waitForFunction(async () => (await chrome.storage.sync.get('hideMode')).hideMode === 'thread', { polling: 100 });

  const hint = await popup.$$eval('#hiding .hint[data-mode]', (hints) => hints.filter((h) => h.checkVisibility()).map((h) => h.textContent));
  assert.deepEqual(hint, ['Zmizne komentár aj všetky odpovede naň.']);
  await popup.close();
});

test('the full-width switch saves its setting', async () => {
  await setSettings(browser, id, {});
  const popup = await browser.newPage();
  await popup.goto(`chrome-extension://${id}/src/popup/popup.html`);
  await popup.waitForFunction(() => document.querySelector('#blocked').value === 'syntaxterror');

  await popup.click('#wide-articles');
  await popup.waitForFunction(async () => (await chrome.storage.sync.get('wideArticles')).wideArticles === true, { polling: 100 });

  assert.equal(await popup.$eval('#wide-articles', (input) => input.checked), true);
  await popup.close();
});

test('switches disable the settings they turn off', async () => {
  await setSettings(browser, id, {});
  const popup = await browser.newPage();
  await popup.goto(`chrome-extension://${id}/src/popup/popup.html`);
  await popup.waitForFunction(() => document.querySelector('#hide-comments').checked);
  const disabled = () => ({
    design: document.querySelector('#design').matches(':disabled'),
    hideComments: document.querySelector('#hide-comments').matches(':disabled'),
    blocked: document.querySelector('#blocked').matches(':disabled'),
  });

  await popup.click('#hide-comments');
  const hidingOff = await popup.evaluate(disabled);
  await popup.click('#enabled');
  const extensionOff = await popup.evaluate(disabled);
  const stored = await popup.evaluate(() => chrome.storage.sync.get(['enabled', 'hideComments']));

  assert.deepEqual(hidingOff, { design: false, hideComments: false, blocked: true });
  assert.deepEqual(extensionOff, { design: true, hideComments: true, blocked: true });
  assert.deepEqual(stored, { enabled: false, hideComments: false });
  await popup.close();
});

test('fits the 600px height browsers allow a popup, even with errors shown', async () => {
  await setSettings(browser, id, { blocked: ['syntaxterror', '/[a-/', '/(/', '/Berg/x'] });
  const popup = await browser.newPage();
  await popup.goto(`chrome-extension://${id}/src/popup/popup.html`);
  await popup.waitForFunction(() => document.querySelector('#blocked-errors').textContent === 'Neplatné regulárne výrazy na riadkoch 2, 3, 4');

  const height = await popup.evaluate(() => document.body.getBoundingClientRect().height);

  assert.ok(height <= 600, `the popup is ${height}px high`);
  await popup.close();
});
