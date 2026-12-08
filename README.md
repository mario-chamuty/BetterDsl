# BetterDsl

A browser extension for Chrome and Firefox that gives [dsl.sk](https://www.dsl.sk) a modern look, a dark mode, and a way to hide comments by authors you would rather not read.

| Moderný, light | Moderný, dark |
| --- | --- |
| ![Homepage in the Moderný design, light theme](docs/screenshots/modern-light.png) | ![Homepage in the Moderný design, dark theme](docs/screenshots/modern-dark.png) |
| **Minimalistický, light** | **Minimalistický, dark** |
| ![Homepage in the Minimalistický design, light theme](docs/screenshots/minimal-light.png) | ![Homepage in the Minimalistický design, dark theme](docs/screenshots/minimal-dark.png) |

## Features

- **Two designs.**
  - *Moderný* (the default) is full width and responsive. Below 900 px the top bar stays at the top and a menu button slides the sidebar in as a full-height drawer over a dimmed, blurred page.
    - The homepage shows articles as cards; the archives of older articles and news, the tag pages (`articles.php?tags=…`) and the search results are one list. Items without a thumbnail (news, tag pages) get a tile with their day and month instead, and the comment count is a pill. *Novšie* / *Staršie* buttons sit above and below the articles.
    - Articles and discussions get a centered reading column, or the full width with *Články na celú šírku*. Discussions are threaded cards with indentation guides.
    - Login and registration become one form card, and logged out, the header has a *Prihlásiť sa* button.
    - Speedmeter, Pingmeter and Googlemeter start with their test or form; the list of the newest articles, which the site puts above them, moves below. The speed test's result gets the same cards and form fields as the rest of the design.
  - *Minimalistický* is a port of a personal Stylus theme. In the light theme it looks exactly like the original (a test compares the pixels), except for the ads section above the footer, the *Hľadať…* placeholder in the search field, the hidden satellite map link, article text reflowing where the square ad used to be, *Novšie* / *Staršie* buttons above and below article lists, tidier lists of older articles, news, tags and search results (a line between items, the teaser as one paragraph, the date and the comments on one line), *neprihlásený* as one login link, and login and registration, which the original theme left blank and which get a plain form panel.
- **Light and dark theme** for both designs, following the system by default.
- **Hiding comments** by author name, alias or regular expression. A hidden comment either collapses to a one-line placeholder you can expand, or disappears together with every reply below it.
- **No dead satellite map.** The *Satelitná mapa SR* link is hidden from the menu: the map does not work on dsl.sk itself (see Known limits).
- **On/off switch.** Off leaves dsl.sk completely untouched.
- **Live settings.** Every change applies to open tabs at once, without a reload. The on/off switch is the exception: it reloads open dsl.sk tabs.

## Install

The extension is not published in a store; you load it from this folder.

**Chrome, Edge and other Chromium browsers** (136 or newer)

1. Run `./build.sh`.
2. Open `chrome://extensions` and turn on *Developer mode*.
3. Click *Load unpacked* and pick `dist/chrome`.
4. After changes, run `./build.sh` again and click the reload icon on the extension's card.

Loading this folder directly works too and needs no build, but Chrome then lists a warning about `browser_specific_settings`, a key only Firefox uses.

**Firefox** (140 or newer)

1. Open `about:debugging#/runtime/this-firefox`.
2. Click *Load Temporary Add-on…* and pick `manifest.json` in this folder (or in `dist/firefox`).

Firefox removes temporary add-ons when it restarts. A permanent install needs a package signed by Mozilla: `npx web-ext sign --channel=unlisted --source-dir dist/firefox` with your AMO API keys.

## Settings

Click the extension's icon to open the settings.

![The settings popup](docs/screenshots/popup.png)

| Setting | What it does |
| --- | --- |
| Switch in the header | Turns the whole extension on or off. Off, the site looks and behaves exactly as without the extension. |
| Dizajn | *Moderný* or *Minimalistický*. |
| Články na celú šírku | *Moderný* only: articles and discussions use the full width instead of a reading column. Off by default. |
| Téma | *Systémová* follows the operating system; *Svetlá* and *Tmavá* force one. |
| Skrývať komentáre | Hides comments whose author matches the list below. On by default. |
| Zbaliť / Skryť aj odpovede | How a matching comment is hidden, see below. |
| Mená a aliasy | Who to hide, one entry per line. Starts with `syntaxterror`. |

### Hiding comments

![A collapsed comment in the Moderný design](docs/screenshots/hidden-comment.png)

- **Zbaliť** (the default) replaces the comment with a line showing the author and a *Zobraziť* button that expands it. Replies stay visible.
- **Skryť aj odpovede** removes the comment and every reply below it, at any depth. The next comment at the same depth or higher stays.

Each line of *Mená a aliasy* is one of:

| Line | Matches |
| --- | --- |
| `syntaxterror` | Plain text: any author whose name contains it, ignoring case. `syntaxterror` hides `syntaxterrorXXX, . Y` too. Characters such as `.` or `*` have no special meaning, so `...` hides only authors with three dots in their name. |
| `/^Berg$/` | A regular expression between slashes, case-sensitive: here exactly `Berg`, not `Bergman` and not `berg`. |
| `/^syntax/i` | Flags after the closing slash apply: `i` ignores case. |

Lines with an invalid regular expression are marked in the popup and skipped; the other lines still apply. Empty lines and spaces around a line are ignored. The list syncs with your browser account like the other settings.

## Ads

Ads are not removed. Every ad slot (the header banner, the squares in articles and next to the news, the right column) is moved into an *Inzercia* section above the footer, so the designs can use the full width while the site keeps its ads. The section is shown even when the slots are empty.

## Privacy

The extension makes no network requests and has no permission except `storage`. Its settings live in `storage.sync`, so they follow your browser account. To style the page before it first paints, the content script also copies every setting except the list of names into dsl.sk's `localStorage`, under the key `betterdsl`. The list is never copied there, because the site's own scripts can read that storage.

## Development

You need Node.js 24 or newer, Google Chrome (the tests drive the installed Chrome), and `jq` and `zip` for the build.

```sh
npm install
npm test
```

| Command | What it does |
| --- | --- |
| `./build.sh` or `npm run build` | Builds `dist/chrome/`, `dist/firefox/` and a zip of each. The Chrome build drops `browser_specific_settings`, which only Firefox understands. |
| `npm test` | Builds, then runs the test suite in headless Chrome. Offline: the pages come from `tests/fixtures/`. |
| `npm run lint` | Builds, then runs `web-ext lint` on the Firefox build. |
| `FIREFOX=/path/to/firefox npm run test:firefox` | Builds, then runs a smoke test in Firefox. On Ubuntu with the snap, the path is `/snap/firefox/current/usr/lib/firefox/firefox`. |
| `npm run test:live` | Builds, then opens one page of every kind linked from the live homepage in both designs and checks that none is blank. Needs the network. |
| `npm run fixtures` | Downloads the fixture pages again from dsl.sk. `npm run fixtures -- speedmeter googlemeter` downloads only those (names from `FIXTURES` in `tests/helpers.mjs`). The speed test's result page only exists after a test, so for it Chrome runs one. |
| `npm run screenshots` | Builds, then retakes the screenshots in `docs/screenshots/`. |

### Tests

| File | Checks |
| --- | --- |
| `tests/patterns.test.mjs` | How one line of the blocked list matches names (plain text, regular expressions, flags, invalid input). |
| `tests/blocking.test.mjs` | Hiding comments on the discussion under article 34238: both modes, the expand button, names, regular expressions, a broken line, editing the list on an open page, hiding off, the Minimalistický design, and that the list stays out of `localStorage`. |
| `tests/pages.test.mjs` | Every fixture page in every design and theme renders (not blank, ads shown). Off, every page is identical to the site without the extension, down to the markup and computed styles. The on/off switch reloads open pages; design and theme switch live. The full-width switch drops the reading column; the login link is a button in Moderný and *neprihlásený* in Minimalistický. |
| `tests/menu.test.mjs` | The mobile menu in Moderný: the button opens the drawer, Escape and the backdrop close it; wide screens keep the sidebar and show no button. |
| `tests/lists.test.mjs` | Article lists: cards on the homepage, one list in both archives, on tag pages and for search results (in both designs, in place of the site's loose results), the pager above and below each. Minimalistický shows its own pager buttons instead of the site's links, and on tag pages both designs run each teaser as one paragraph with the date and the comments on one line. Items without a thumbnail get a date tile in Moderný. |
| `tests/tools.test.mjs` | Speedmeter and Googlemeter in Moderný: the test comes first and the newest articles last, the address field sits next to its button, and the speed test's result has the speed set large, the yellow box as a card, and on phones each label above its field. |
| `tests/minimal.test.mjs` | Apart from its pager buttons and login link, Minimalistický in the light theme gives the same pixels as the original Stylus theme (`tests/fixtures/stylus-theme.css`) on the homepage, the forum, the price list, Speedmeter, the speed test's result and Googlemeter. |
| `tests/contrast.test.mjs` | All visible text has a contrast of at least 4.5:1 in Moderný light and dark and in Minimalistický dark. |
| `tests/popup.test.mjs` | The popup shows the stored settings, saves the list, flags invalid lines, disables what a switch turns off, and stays within the 600 px height browsers allow a popup. |

The fixtures are real dsl.sk pages, saved byte for byte (the site serves windows-1250). Some tests count specific comments or check the pager links in them, so after `npm run fixtures` the article's discussion or the archive pages may have changed and those values need updating.

### How it works

| Path | What it does |
| --- | --- |
| `manifest.json` | Manifest V3, shared by both browsers. The content script runs on `*.dsl.sk` except the satellite map. |
| `src/shared.js` | The `browser`/`chrome` API handle, the default settings and `parsePattern()`, used by both the content script and the popup. |
| `src/content.js` | Applies the settings as classes on `<html>`, adds structured copies of comment headers, the news box, box titles, the pager links, the login link, the search results (as a list) and, on tool pages, the newest articles; adds the mobile menu button; marks archive lists, tool pages and hidden comments; moves the ad slots. |
| `src/base.css` | Rules every design shares: color scheme, hiding comments, hiding the added elements a design does not use. |
| `src/designs/<name>.css` | One design each, scoped by `html.bdsl-design-<name>`. All are injected at `document_start`. |
| `src/popup/` | The settings popup. |
| `tests/` | The tests, their helpers, the fixtures and the screenshot script. |

`content.js` never rewrites the site's markup. It only adds elements and classes next to it, so a design can be switched live: each design shows either the added elements or the original ones.

To add a design, create `src/designs/<name>.css` with every rule nested under `html.bdsl-design-<name>`, list it in `manifest.json`, and add an `<option>` to `src/popup/popup.html`.

## Known limits

- Firefox keeps the extension only until it restarts unless the package is signed (see Install).
- `web-ext lint` reports one warning: Firefox for Android 140, the minimum version, predates the `data_collection_permissions` key. Desktop Firefox is not affected.
- The RSS export (XML) is left as it is. The satellite map does not work on dsl.sk itself, with or without the extension: it loads the long discontinued Google Maps API v2 over plain `http://`, which browsers block on an `https://` page. Both designs hide its menu link; the map page itself is left alone.
- Pingmeter's test is a Java applet, which no current browser runs. Googlemeter asks for the Google Toolbar PageRank, which Google no longer publishes; its result page has not been checked.
- All tests and fixtures use pages as a visitor who is not logged in sees them. Pages for logged-in users, such as the history of speed measurements (`speedmeter_history.php`), are not covered.
