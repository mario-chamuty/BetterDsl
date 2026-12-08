// Article lists in the Moderný design: cards on the homepage, one list in the
// archives of older articles and news, and "Novšie / Staršie" pager buttons.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { launch, openFixture, setSettings } from './helpers.mjs';

let browser;
let id;
before(async () => ({ browser, id } = await launch()));
after(() => browser.close());

test('the archive of older articles is one list, with the pager above and below it', async () => {
  await setSettings(browser, id, { design: 'modern' });
  const page = await openFixture(browser, 'archive');

  const state = await page.evaluate(() => {
    const table = document.querySelector('#body > table:has(a.title)');
    const list = table.getBoundingClientRect();
    const items = [...table.querySelectorAll('td:has(> a.title)')];
    return {
      isList: table.classList.contains('bdsl-list'),
      items: items.length,
      itemLefts: [...new Set(items.map((item) => Math.round(item.getBoundingClientRect().left)))].length,
      teasersOverTwoLines: items.filter((item) => {
        const teaser = item.querySelector(':scope > font.article_perex');
        return teaser.clientHeight > 2 * parseFloat(getComputedStyle(teaser).lineHeight) + 1;
      }).length,
      pagers: [...document.querySelectorAll('.bdsl-pager')].map((pager) => ({
        place: pager.parentElement === table ? 'above' : pager.previousElementSibling === table ? 'below' : 'elsewhere',
        visible: pager.checkVisibility(),
        links: [...pager.children].map((link) => `${link.className}: ${link.textContent} -> ${link.getAttribute('href')}`),
        newerAtLeft: Math.round(pager.querySelector('.bdsl-newer').getBoundingClientRect().left) === Math.round(list.left),
        olderAtRight: Math.round(pager.querySelector('.bdsl-older').getBoundingClientRect().right) === Math.round(list.right),
      })),
      siteLinksVisible: [...table.querySelectorAll('td:not(:has(> a.title)) > a')].filter((link) => link.checkVisibility()).length,
    };
  });

  const pager = {
    visible: true,
    links: ['bdsl-newer: Novšie články -> index.php?page=30626', 'bdsl-older: Staršie články -> index.php?page=26266'],
    newerAtLeft: true,
    olderAtRight: true,
  };
  assert.deepEqual(state, {
    isList: true,
    items: 10,
    itemLefts: 1,
    teasersOverTwoLines: 0,
    pagers: [
      { place: 'above', ...pager },
      { place: 'below', ...pager },
    ],
    siteLinksVisible: 0,
  });
  await page.close();
});

test('the news archive is the same list, without thumbnails', async () => {
  await setSettings(browser, id, { design: 'modern' });
  const page = await openFixture(browser, 'newsArchive');

  const state = await page.evaluate(() => ({
    isList: document.querySelector('#body > table:has(a.title)').classList.contains('bdsl-list'),
    pagers: [...document.querySelectorAll('.bdsl-pager')].map((pager) =>
      [...pager.children].map((link) => `${link.className}: ${link.textContent} -> ${link.getAttribute('href')}`),
    ),
  }));

  const links = ['bdsl-newer: Novšie správy -> index.php', 'bdsl-older: Staršie správy -> index_news.php?page=31209'];
  assert.deepEqual(state, { isList: true, pagers: [links, links] });
  await page.close();
});

test('the homepage keeps its cards, with the pager button above and below them', async () => {
  await setSettings(browser, id, { design: 'modern' });
  const page = await openFixture(browser, 'home');

  const state = await page.evaluate(() => {
    const table = document.querySelector('#body > table:has(a.title)');
    const cards = [...table.querySelectorAll('td:has(> a.title)')];
    return {
      isList: table.classList.contains('bdsl-list'),
      columns: new Set(cards.map((card) => Math.round(card.getBoundingClientRect().left))).size,
      pagers: [...document.querySelectorAll('.bdsl-pager')].map((pager) => {
        const older = pager.querySelector('.bdsl-older');
        return {
          place: pager.parentElement === table ? 'above' : pager.previousElementSibling === table ? 'below' : 'elsewhere',
          links: [...pager.children].map((link) => `${link.className}: ${link.textContent} -> ${link.getAttribute('href')}`),
          visible: older.checkVisibility(),
          atRight: Math.round(older.getBoundingClientRect().right) === Math.round(table.getBoundingClientRect().right),
        };
      }),
      firstCardBelowPager: cards[0].getBoundingClientRect().top > table.querySelector('.bdsl-pager').getBoundingClientRect().bottom,
    };
  });

  const pager = { links: ['bdsl-older: Staršie články -> index.php?page=28282'], visible: true, atRight: true };
  assert.deepEqual(state, {
    isList: false,
    columns: 2,
    pagers: [
      { place: 'above', ...pager },
      { place: 'below', ...pager },
    ],
    firstCardBelowPager: true,
  });
  await page.close();
});

test('the minimal design shows the pager buttons instead of the site’s links', async () => {
  await setSettings(browser, id, { design: 'minimal' });
  const page = await openFixture(browser, 'archive');

  const state = await page.evaluate(() => ({
    pagers: [...document.querySelectorAll('.bdsl-pager')].filter((pager) => pager.checkVisibility()).length,
    buttons: [...document.querySelector('.bdsl-pager').children].map((link) => link.textContent),
    siteLinksVisible: [...document.querySelectorAll('#body > table td:not(:has(> a.title)) > a')].filter((link) => link.checkVisibility()).length,
  }));

  assert.deepEqual(state, { pagers: 2, buttons: ['Novšie články', 'Staršie články'], siteLinksVisible: 0 });
  await page.close();
});

test('a tag page is the same list in both designs, each teaser one paragraph and the date with the comments', async () => {
  const state = {};
  for (const design of ['modern', 'minimal']) {
    await setSettings(browser, id, { design });
    const page = await openFixture(browser, 'tags');
    state[design] = await page.evaluate(() => {
      const items = [...document.querySelectorAll('#body > table td:has(> a.title)')];
      return {
        isList: document.querySelector('#body > table:has(a.title)').classList.contains('bdsl-list'),
        visibleTeaserBreaks: items.flatMap((item) => [...item.querySelectorAll(':scope > font.article_perex br')]).filter((br) => br.checkVisibility()).length,
        dateAndCommentsApart: items.filter((item) => {
          const date = item.querySelector(':scope > font.article_perex ~ font.article_perex').getBoundingClientRect();
          const comments = item.querySelector(':scope > font.small_notes').getBoundingClientRect();
          return comments.top >= date.bottom;
        }).length,
        pagers: [...document.querySelectorAll('.bdsl-pager')].filter((pager) => pager.checkVisibility()).length,
      };
    });
    await page.close();
  }

  const list = { isList: true, visibleTeaserBreaks: 0, dateAndCommentsApart: 0, pagers: 2 };
  assert.deepEqual(state, { modern: list, minimal: list });
});

test('list items without a thumbnail get a tile with their day and month in Moderný only', async () => {
  const state = {};
  for (const design of ['modern', 'minimal']) {
    await setSettings(browser, id, { design });
    const page = await openFixture(browser, 'tags');
    state[design] = await page.evaluate(() => {
      const items = [...document.querySelectorAll('#body > table td:has(> a.title)')];
      const first = items[0].querySelector(':scope > .bdsl-day');
      return {
        tiles: items.filter((item) => item.querySelector(':scope > .bdsl-day')).length === items.length,
        first: first.textContent,
        visible: first.checkVisibility(),
        leftOfTitle: first.checkVisibility() && first.getBoundingClientRect().right <= items[0].querySelector(':scope > a.title').getBoundingClientRect().left,
      };
    });
    await page.close();
  }
  await setSettings(browser, id, { design: 'modern' });
  const archive = await openFixture(browser, 'archive');
  const archiveTiles = await archive.$$eval('.bdsl-day', (tiles) => tiles.length);
  await archive.close();

  // The first item on the tag page is from 8.12.2026.
  assert.deepEqual(state, {
    modern: { tiles: true, first: 'dec8', visible: true, leftOfTitle: true },
    minimal: { tiles: true, first: 'dec8', visible: false, leftOfTitle: false },
  });
  assert.equal(archiveTiles, 0, 'every article in the archive fixture has a thumbnail');
});

test('search results are the same list in both designs, in place of the loose results', async () => {
  const state = {};
  for (const design of ['modern', 'minimal']) {
    await setSettings(browser, id, { design });
    const page = await openFixture(browser, 'search');
    state[design] = await page.evaluate(() => {
      const list = document.querySelector('#body > table.bdsl-search');
      const items = [...list.querySelectorAll('td:has(> a.title)')];
      const visible = (selector) => [...document.querySelectorAll(selector)].filter((node) => node.checkVisibility()).length;
      return {
        isList: list.classList.contains('bdsl-list') && list.checkVisibility(),
        items: items.length,
        sameTitles: JSON.stringify(items.map((item) => item.querySelector('a.title').href))
          === JSON.stringify([...document.querySelectorAll('#body > a.title')].map((title) => title.href)),
        dates: items.every((item) => /^\d\d\.\d\d\.\d{4}, DSL\.sk$/.test([...item.querySelectorAll(':scope > font.article_perex')].at(-1).textContent)),
        comments: items.every((item) => item.querySelector(':scope > font.small_notes > a')),
        loose: visible('#body > :is(a.title, font.article_perex, font.small_notes)'),
        sitePager: visible('#body > table:not(.bdsl-search) a'),
        pagers: [...document.querySelectorAll('.bdsl-pager')].filter((pager) => pager.checkVisibility()).map((pager) =>
          [...pager.children].map((link) => `${link.textContent} -> ${link.getAttribute('href')}`),
        ),
      };
    });
    await page.close();
  }

  const links = [
    'Novšie správy -> search.php?action=search&keyword=optika&page=29419',
    'Staršie správy -> search.php?action=search&keyword=optika&page=21025',
  ];
  const list = { isList: true, items: 10, sameTitles: true, dates: true, comments: true, loose: 0, sitePager: 0, pagers: [links, links] };
  assert.deepEqual(state, { modern: list, minimal: list });
});

test('in Moderný the search results start right below the searched words', async () => {
  await setSettings(browser, id, { design: 'modern' });
  const page = await openFixture(browser, 'search');

  const gap = await page.evaluate(() =>
    document.querySelector('#body > table.bdsl-search').getBoundingClientRect().top
      - document.querySelector('#body > a[href="search.php"]').getBoundingClientRect().bottom,
  );

  assert.ok(gap < 48, `the list starts ${gap}px below the searched words`);
  await page.close();
});

test('a search without results is left as the site has it', async () => {
  await setSettings(browser, id, { design: 'modern' });
  const page = await openFixture(browser, 'searchEmpty');

  const added = await page.$$eval('.bdsl-search, .bdsl-pager', (nodes) => nodes.length);

  assert.equal(added, 0);
  await page.close();
});
