// The tool pages in the Moderný design: Speedmeter with its result, and
// Googlemeter. Pingmeter has the same layout as Speedmeter.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { launch, openFixture, setSettings } from './helpers.mjs';

let browser;
let id;
before(async () => ({ browser, id } = await launch()));
after(() => browser.close());

test('a tool page starts with the test and ends with the newest headlines', async () => {
  await setSettings(browser, id, { design: 'modern' });
  const page = await openFixture(browser, 'speedmeter');

  const state = await page.evaluate(() => {
    const title = document.querySelector('#body .page_title');
    const button = document.querySelector('#body > a[href="speedmeter.php?id=speed_test"]');
    const latest = document.querySelector('.bdsl-latest');
    const links = (box) => [...box.querySelectorAll('a')].map((link) => `${link.textContent} -> ${link.getAttribute('href')}`);
    return {
      width: document.querySelector('#body').getBoundingClientRect().width,
      siteListVisible: document.querySelector('#article_menu').checkVisibility(),
      inOrder: title.getBoundingClientRect().bottom < button.getBoundingClientRect().top
        && button.getBoundingClientRect().bottom < latest.getBoundingClientRect().top,
      buttonFilled: getComputedStyle(button).backgroundColor !== 'rgba(0, 0, 0, 0)',
      latestTitle: latest.querySelector('h2').textContent,
      latestLinks: links(latest).length,
      sameLinks: JSON.stringify(links(latest)) === JSON.stringify(links(document.querySelector('#article_menu'))),
    };
  });

  // 52rem reading column, as on articles.
  assert.deepEqual(state, {
    width: 832,
    siteListVisible: false,
    inOrder: true,
    buttonFilled: true,
    latestTitle: 'Najnovšie články',
    latestLinks: 8,
    sameLinks: true,
  });
  await page.close();
});

test('Googlemeter has the address field and its button on one line', async () => {
  await setSettings(browser, id, { design: 'modern' });
  const page = await openFixture(browser, 'googlemeter');

  const state = await page.evaluate(() => {
    const field = document.querySelector('input[name="domain"]').getBoundingClientRect();
    const button = document.querySelector('form[action="googlemeter.php"] input[type="submit"]').getBoundingClientRect();
    return { sameLine: field.top === button.top, fieldFirst: field.right < button.left };
  });

  assert.deepEqual(state, { sameLine: true, fieldFirst: true });
  await page.close();
});

test('the speed test result: the speed stands out, and the yellow box is a card like the others', async () => {
  await setSettings(browser, id, { design: 'modern' });
  const page = await openFixture(browser, 'speedResult');

  const state = await page.evaluate(() => {
    const box = document.querySelector('#body > div[style*="#FFFF20" i]');
    const top = (selector) => box.querySelector(selector).getBoundingClientRect().top;
    return {
      speeds: [...document.querySelectorAll('#body > b')].map((speed) => getComputedStyle(speed).fontSize),
      boxLikeCards: getComputedStyle(box).backgroundColor === getComputedStyle(document.querySelector('.bdsl-latest-list')).backgroundColor,
      loginOnOneLine: top('input[name="login"]') === top('input[name="password"]'),
      formAtTextEdge: document.querySelector('#body > form table').getBoundingClientRect().left === document.querySelector('#body').getBoundingClientRect().left,
    };
  });

  assert.deepEqual(state, {
    speeds: ['20px', '20px'],
    boxLikeCards: true,
    loginOnOneLine: true,
    formAtTextEdge: true,
  });
  await page.close();
});

test('on phones the speed test result puts each label above its field', async () => {
  await setSettings(browser, id, { design: 'modern' });
  const page = await openFixture(browser, 'speedResult', { width: 390, height: 844 });

  const state = await page.evaluate(() => {
    const body = document.querySelector('#body').getBoundingClientRect();
    return [...document.querySelectorAll('#body > form select')].map((select) => {
      const label = select.closest('tr').querySelector('td').getBoundingClientRect();
      const field = select.getBoundingClientRect();
      return { above: label.bottom <= field.top, fits: field.right <= body.right };
    });
  });

  assert.deepEqual(state, [{ above: true, fits: true }, { above: true, fits: true }]);
  await page.close();
});

test('the minimal design keeps the headlines where the site has them', async () => {
  await setSettings(browser, id, { design: 'minimal' });
  const page = await openFixture(browser, 'speedmeter');

  const state = await page.evaluate(() => ({
    siteList: document.querySelector('#article_menu').checkVisibility(),
    copy: document.querySelector('.bdsl-latest').checkVisibility(),
  }));

  assert.deepEqual(state, { siteList: true, copy: false });
  await page.close();
});
