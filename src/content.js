const root = document.documentElement;
// Settings are mirrored into the site's localStorage so the first paint already
// has the right design and theme; storage.sync only answers asynchronously.
// The blocked names stay out of it: the site's own scripts can read localStorage.
const CACHE_KEY = 'betterdsl';

function applySettings(settings) {
  root.classList.remove(...[...root.classList].filter((name) => name.startsWith('bdsl-')));
  if (settings.enabled) {
    root.classList.add(`bdsl-design-${settings.design}`);
    root.classList.toggle('bdsl-dark', settings.theme === 'dark');
    root.classList.toggle('bdsl-light', settings.theme === 'light');
    root.classList.toggle('bdsl-wide', settings.wideArticles);
    if (settings.hideComments) {
      root.classList.add(`bdsl-hide-${settings.hideMode}`);
    }
  }
}

const cached = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(CACHE_KEY) ?? '{}') };
// Whether this page is set up at all is decided once. Turning the extension on
// or off later reloads the page, so a disabled page is always the untouched site.
const enabled = cached.enabled;

// Both arrive asynchronously and in either order; markBlocked() waits for both.
let patterns = null; // the valid patterns of the blocked list
let comments = null; // every comment on the page, in document order

function loadSettings() {
  api.storage.sync.get(DEFAULTS).then((settings) => {
    const { blocked, ...cache } = settings;
    localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
    if (settings.enabled !== enabled) {
      location.reload();
      return;
    }
    applySettings(settings);
    patterns = blocked.map(parsePattern).filter((pattern) => pattern instanceof RegExp);
    markBlocked();
  });
}

applySettings(cached);
loadSettings();
api.storage.onChanged.addListener(loadSettings);

function el(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) {
    node.textContent = text;
  }
  return node;
}

// Everything below only adds elements and classes next to the site's markup and
// never rewrites it, so designs can be switched live: a design either shows the
// added elements or the original ones (see base.css).

// Comment markup (articles, forum threads, reply page):
//   <tr><td colspan=N>&nbsp;</td><td colspan=16-N>
//     <div id="fh_ID"><a name="fe_ID"></a>
//       <font class="entry_info">[<b>]Title[</b>]<br>Od[ reg.]: Author | Pridané: Date<br></font>
//     </div>
//     <br>...comment text...<br>
//     <div style="valign: middle;">Odpovedať, rating, votes</div>
//   </td></tr>
// Nesting depth is only expressed by the colspan of the leading spacer cell.
function enhanceComment(header) {
  const info = header.querySelector('font.entry_info');
  const cell = header.parentElement;
  const row = cell.parentElement;
  const table = row.closest('table');

  const lineBreak = info.querySelector('br');
  let title = '';
  let meta = '';
  let afterBreak = false;
  for (const node of info.childNodes) {
    if (node === lineBreak) {
      afterBreak = true;
    } else if (afterBreak) {
      meta += node.textContent;
    } else {
      title += node.textContent;
    }
  }
  const [, registered, author, date] = meta.match(/^\s*Od( reg\.)?:\s*([\s\S]*?)\s*\|\s*Pridané:\s*([\s\S]*?)\s*$/);
  title = title.trim();

  const spacer = row.firstElementChild;
  const depth = spacer === cell ? 0 : spacer.colSpan - 1;
  row.classList.add('bdsl-c');
  row.style.setProperty('--d', depth);
  table.classList.add('bdsl-thread');
  cell.classList.add('bdsl-cc');

  let hue = 0;
  for (const char of author) {
    hue = (hue * 31 + char.codePointAt(0)) % 360;
  }
  const avatar = el('span', 'bdsl-av', (author.match(/[\p{L}\p{N}]/u) ?? ['?'])[0].toUpperCase());
  avatar.style.setProperty('--h', hue);

  const head = el('div', 'bdsl-ch');
  head.append(avatar, el('span', 'bdsl-author', author));
  if (registered) {
    head.append(el('span', 'bdsl-reg', 'reg.'));
  }
  head.append(el('span', 'bdsl-date', date));
  header.append(head);
  // "Re: <parent title>" only repeats the parent, so only own titles are shown.
  if (title !== '' && !/^re:/i.test(title)) {
    header.append(el('div', 'bdsl-ctitle', title));
  }

  // Wrap the comment text so designs can style it. The wrapper takes the place
  // of the anonymous block the text already formed, so it renders the same.
  const actions = cell.querySelector(':scope > div[style*="valign"]');
  actions.classList.add('bdsl-ca');
  const body = el('div', 'bdsl-cb');
  while (header.nextSibling !== actions) {
    body.append(header.nextSibling);
  }
  // The parser re-opens the header's unclosed <font> here as an empty element.
  body.querySelector(':scope > font.entry_info').remove();
  actions.before(body);

  // Shown instead of the comment while its author is blocked (base.css).
  const note = el('div', 'bdsl-note');
  const toggle = el('button', 'bdsl-note-toggle', 'Zobraziť');
  toggle.type = 'button';
  toggle.setAttribute('aria-expanded', 'false');
  toggle.addEventListener('click', () => {
    const revealed = row.classList.toggle('bdsl-revealed');
    toggle.textContent = revealed ? 'Skryť' : 'Zobraziť';
    toggle.setAttribute('aria-expanded', revealed);
  });
  note.append(el('span', 'bdsl-note-text', `Skrytý komentár · ${author}`), toggle);
  cell.prepend(note);

  return { row, table, depth, author };
}

// Marks the comments of blocked authors, and the replies below each of them: the
// comments that follow it in the same table, deeper than it is. Runs again on
// every settings change, so editing the list applies without a reload.
function markBlocked() {
  if (patterns === null || comments === null) {
    return;
  }
  let table = null;
  let threadDepth = Infinity; // depth of the blocked comment whose replies follow
  for (const comment of comments) {
    if (comment.table !== table) {
      table = comment.table;
      threadDepth = Infinity;
    }
    const blocked = patterns.some((pattern) => pattern.test(comment.author));
    const inThread = comment.depth > threadDepth;
    if (!inThread) {
      threadDepth = blocked ? comment.depth : Infinity;
    }
    comment.row.classList.toggle('bdsl-blocked', blocked);
    comment.row.classList.toggle('bdsl-in-blocked-thread', inThread);
  }
}

// The homepage news box is a flat run of "<a>title</a>, date, <a>(count)</a><br>".
// A structured copy is built next to it; the original box stays untouched.
function addNewsList(box) {
  const groups = [[]];
  for (const node of box.childNodes) {
    if (node.nodeName === 'BR') {
      groups.push([]);
    } else {
      groups.at(-1).push(node);
    }
  }
  const items = groups
    .filter((nodes) => nodes.some((node) => node.nodeName === 'A'))
    .map((nodes) => {
      const [link, count] = nodes.filter((node) => node.nodeName === 'A');
      const date = nodes
        .filter((node) => node.nodeType === Node.TEXT_NODE)
        .map((node) => node.textContent)
        .join(' ')
        .replace(/[,\s]+/g, ' ')
        .trim();
      const title = link.cloneNode(true);
      title.classList.add('bdsl-nt');
      const item = el('div', 'bdsl-ni');
      item.append(title, el('span', 'bdsl-nd', date));
      if (count) {
        const commentCount = el('a', 'bdsl-nc', count.textContent.replace(/[()]/g, ''));
        commentCount.href = count.getAttribute('href');
        commentCount.title = 'Komentáre';
        item.append(commentCount);
      }
      return item;
    });

  // Two columns fill top to bottom; the last item of each column has no divider.
  const rows = Math.ceil(items.length / 2);
  items[rows - 1].classList.add('bdsl-col-end');
  const list = el('div', 'bdsl-news');
  list.style.setProperty('--rows', rows);
  list.append(...items);
  box.after(list);
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'máj', 'jún', 'júl', 'aug', 'sep', 'okt', 'nov', 'dec'];

// News have no thumbnail, and neither do articles on tag pages. In a list, such
// an item gets a tile with the day and month of its date ("8.12.2026 09:47,
// DSL.sk") where the thumbnail would be. The date is the last of the item's
// font.article_perex: a teaser with a block element in it is split by the
// parser into several.
function addDateTile(item) {
  const date = [...item.querySelectorAll(':scope > font.article_perex')].at(-1);
  const [, day, month] = date.textContent.match(/(\d+)\.(\d+)\./);
  const tile = el('span', 'bdsl-day');
  tile.setAttribute('aria-hidden', 'true');
  tile.append(el('span', 'bdsl-day-month', MONTHS[month - 1]), el('span', 'bdsl-day-num', day));
  item.prepend(tile);
}

// Article lists. The homepage shows two articles per row; the archives of older
// articles and news (index.php?page=…, index_news.php?page=…) show one per row
// and are marked for a list layout. The last row links to the next pages:
// "Novšie …" in a left-aligned cell, "Staršie …" in a right-aligned one. Those
// links are copied into a pager above the list and one below it. The one above
// goes inside the table, so the table stays its parent's first child, which the
// minimal design's selectors rely on.
function enhanceArticleList(table) {
  const archive = table.querySelector(':scope > tbody > tr > td[colspan="2"] > a.title') !== null;
  if (archive) {
    table.classList.add('bdsl-list');
    table.querySelectorAll(':scope > tbody > tr > td:has(> a.title):not(:has(> img[align="left"]))').forEach(addDateTile);
  }
  const pager = el('nav', 'bdsl-pager');
  pager.setAttribute('aria-label', 'Ďalšie stránky');
  for (const link of table.querySelectorAll(':scope > tbody > tr > td:not(:has(> a.title)) > a')) {
    const button = el('a', link.parentElement.align === 'left' ? 'bdsl-newer' : 'bdsl-older', link.textContent.trim());
    button.href = link.getAttribute('href');
    pager.append(button);
  }
  table.after(pager);
  table.prepend(pager.cloneNode(true));
}

// Search results (search.php) are not in a table like the other lists: each one
// is a run of loose nodes in #body, from its a.title to its font.small_notes,
// with the "Novšie / Staršie správy" links in a table after the last one. A copy
// in the archive's markup goes before the first result, so enhanceArticleList
// makes it a list with date tiles and pagers; designs hide the originals while
// the copy is there. The empty form and a search without results have no
// a.title in #body.
function addSearchList(firstTitle) {
  const table = el('table', 'bdsl-search');
  const tbody = document.createElement('tbody');
  table.append(tbody);
  // The breaks between one result's comments and the next title are left out.
  let cell = null;
  for (let node = firstTitle; node.tagName !== 'TABLE'; node = node.nextSibling) {
    if (node.matches?.('a.title')) {
      cell = document.createElement('td');
      cell.colSpan = 2;
      tbody.append(document.createElement('tr'));
      tbody.lastChild.append(cell);
    }
    cell?.append(node.cloneNode(true));
    if (node.matches?.('font.small_notes')) {
      cell = null;
    }
  }
  const pagerRow = firstTitle.parentElement.querySelector(':scope > a.title ~ table tr');
  tbody.append(pagerRow.cloneNode(true));
  firstTitle.before(table);
}

// Logged out, the top bar says "neprihlásený" in plain text, and only the small
// icon after it links to the login page. A copy of both as one link goes next to
// them, with a "Prihlásiť sa" label for designs that show a button instead.
// Logged in, there is no login link.
function addLoginLink(iconLink) {
  const link = el('a', 'bdsl-login');
  link.href = iconLink.getAttribute('href');
  link.title = 'Prihlásiť sa';
  link.append(
    el('span', 'bdsl-login-state', `${iconLink.previousSibling.textContent.trim()} `),
    el('span', 'bdsl-login-action', 'Prihlásiť sa'),
    iconLink.firstElementChild.cloneNode(true),
  );
  iconLink.after(link);
}

// A menu button for the header: designs that hide the sidebar on narrow screens
// open it as a drawer. The drawer gets a head with a "Menu" title and a close
// button. Open, html.bdsl-menu-open is set; the close button, the backdrop and
// Escape close it, and focus goes back to the menu button.
function addMenuButton(header) {
  const root = document.documentElement;
  const button = el('button', 'bdsl-menu-button');
  button.type = 'button';
  button.setAttribute('aria-label', 'Menu');
  button.setAttribute('aria-controls', 'menu');
  button.setAttribute('aria-expanded', 'false');
  const close = el('button', 'bdsl-menu-close');
  close.type = 'button';
  close.setAttribute('aria-label', 'Zavrieť menu');
  const head = el('div', 'bdsl-menu-head');
  head.append(el('span', 'bdsl-menu-title', 'Menu'), close);
  const backdrop = el('div', 'bdsl-menu-backdrop');

  const setOpen = (open) => {
    root.classList.toggle('bdsl-menu-open', open);
    button.setAttribute('aria-expanded', String(open));
    (open ? close : button).focus();
  };
  button.addEventListener('click', () => setOpen(true));
  close.addEventListener('click', () => setOpen(false));
  backdrop.addEventListener('click', () => setOpen(false));
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && root.classList.contains('bdsl-menu-open')) {
      setOpen(false);
    }
  });
  header.prepend(button);
  header.after(backdrop);
  document.querySelector('#menu').before(head);
}

// Box titles are letter-spaced by hand ("A K T U Á L N E&nbsp;&nbsp;&nbsp;I T").
function addPlainBoxTitle(title) {
  const text = title.textContent.trim();
  if (/^(\S[  ]+)+\S$/.test(text)) {
    const plain = text
      .split(/ +/)
      .map((word) => word.replace(/ /g, ''))
      .join(' ');
    title.after(el('span', 'bdsl-box-title', plain));
  }
}

// Ad slots are kept, but moved out of the layout into one section above the footer.
function moveAds() {
  const slots = [
    document.querySelector('#header table[height="66"]'),
    document.querySelector('#body > table[align="right"][style*="255px"]'),
    document.querySelector('#body td:has(> #news_box) + td'),
    document.querySelector('body > table > tbody > tr > td + td'),
  ].filter(Boolean);
  if (slots.length === 0) {
    return;
  }
  const section = el('aside', 'bdsl-ads');
  section.setAttribute('aria-label', 'Inzercia');
  section.append(el('div', 'bdsl-ads-label', 'Inzercia'));
  for (const slot of slots) {
    const wrapper = el('div', 'bdsl-ad');
    if (slot.nodeName === 'TD') {
      wrapper.append(...slot.childNodes);
    } else {
      wrapper.append(slot);
    }
    section.append(wrapper);
  }
  document.querySelector('#footer').before(section);
}

// Short tool pages: a title, a few sentences and a test to start or a form.
const TOOL_PAGES = ['/speedmeter.php', '/pingmeter.php', '/googlemeter.php'];

// Tool pages open with the newest headlines, above the tool itself. A copy goes
// to the end of the page, for designs that put the tool first.
function addLatestAfterTool(menu) {
  const list = el('ul', 'bdsl-latest-list');
  for (const link of menu.querySelectorAll('a')) {
    const item = el('li', '');
    item.append(link.cloneNode(true));
    list.append(item);
  }
  const section = el('section', 'bdsl-latest');
  section.append(el('h2', 'bdsl-latest-title', 'Najnovšie články'), list);
  menu.parentElement.append(section);
}

function enhance() {
  if (TOOL_PAGES.includes(location.pathname)) {
    document.querySelector('#body').classList.add('bdsl-tool');
  }
  document.querySelectorAll('#body.bdsl-tool > #article_menu').forEach(addLatestAfterTool);
  comments = [...document.querySelectorAll('div[id^="fh_"]')].map(enhanceComment);
  document.querySelectorAll('#news_box').forEach(addNewsList);
  const searchResult = document.querySelector('#body > a.title');
  if (searchResult) {
    addSearchList(searchResult);
  }
  document.querySelectorAll('#body > table:has(a.title)').forEach(enhanceArticleList);
  document.querySelectorAll('#body font.box_title').forEach(addPlainBoxTitle);
  document.querySelectorAll('#title_bar a[href="/user.php?action=login"]').forEach(addLoginLink);
  document.querySelectorAll('#header').forEach(addMenuButton);
  document.querySelectorAll('#menu input[name="keyword"]').forEach((input) => {
    input.placeholder = 'Hľadať…';
  });
  moveAds();
  markBlocked();
}

if (enabled) {
  document.addEventListener('DOMContentLoaded', enhance);
}
