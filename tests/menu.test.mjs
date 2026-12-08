// The sidebar on narrow screens in the Moderný design: a drawer behind a menu
// button in the top bar.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { launch, openFixture, setSettings } from './helpers.mjs';

let browser;
let id;
before(async () => ({ browser, id } = await launch()));
after(() => browser.close());

// Whether the sidebar is on screen, and what the menu button says about it.
function menuState() {
  const menu = document.querySelector('#menu').getBoundingClientRect();
  const button = document.querySelector('.bdsl-menu-button');
  return {
    menuOnScreen: document.querySelector('#menu').checkVisibility({ visibilityProperty: true }) && menu.right > 0 && menu.left >= 0,
    expanded: button.getAttribute('aria-expanded'),
  };
}

test('on a phone the menu button opens the sidebar as a full-height drawer; its close button, Escape and the backdrop close it', async () => {
  await setSettings(browser, id, { design: 'modern' });
  const page = await openFixture(browser, 'home', { width: 390, height: 844 });
  const wait = () => page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 300)));

  const closed = await page.evaluate(menuState);
  await page.click('.bdsl-menu-button');
  await wait();
  const opened = {
    ...await page.evaluate(menuState),
    focused: await page.evaluate(() => document.activeElement.className),
    fullHeight: await page.evaluate(() => {
      const drawer = document.querySelector('td:has(> #menu)').getBoundingClientRect();
      return drawer.top === 0 && drawer.bottom === innerHeight;
    }),
  };
  await page.click('.bdsl-menu-close');
  await wait();
  const afterClose = await page.evaluate(menuState);
  await page.click('.bdsl-menu-button');
  await wait();
  await page.keyboard.press('Escape');
  await wait();
  const afterEscape = { ...await page.evaluate(menuState), focused: await page.evaluate(() => document.activeElement.className) };
  await page.click('.bdsl-menu-button');
  await wait();
  await page.mouse.click(380, 600);
  await wait();
  const afterBackdrop = await page.evaluate(menuState);

  assert.deepEqual(closed, { menuOnScreen: false, expanded: 'false' });
  assert.deepEqual(opened, { menuOnScreen: true, expanded: 'true', focused: 'bdsl-menu-close', fullHeight: true });
  assert.deepEqual(afterClose, { menuOnScreen: false, expanded: 'false' });
  assert.deepEqual(afterEscape, { menuOnScreen: false, expanded: 'false', focused: 'bdsl-menu-button' });
  assert.deepEqual(afterBackdrop, { menuOnScreen: false, expanded: 'false' });
  await page.close();
});

test('on a wide screen the sidebar stays in place and there is no menu button', async () => {
  await setSettings(browser, id, { design: 'modern' });
  const page = await openFixture(browser, 'home', { width: 1440 });

  const state = {
    ...await page.evaluate(menuState),
    buttonVisible: await page.$eval('.bdsl-menu-button', (button) => button.checkVisibility()),
  };

  assert.deepEqual(state, { menuOnScreen: true, expanded: 'false', buttonVisible: false });
  await page.close();
});

test('the minimal design has no menu button on a phone', async () => {
  await setSettings(browser, id, { design: 'minimal' });
  const page = await openFixture(browser, 'home', { width: 390, height: 844 });

  assert.equal(await page.$eval('.bdsl-menu-button', (button) => button.checkVisibility()), false);
  await page.close();
});
