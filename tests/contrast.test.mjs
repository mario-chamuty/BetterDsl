// Every visible piece of text keeps a readable contrast against what is behind it.
// The minimal design's light theme is the user's Stylus theme as it is, so it is
// not checked here (minimal.test.mjs keeps it identical instead).
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { FIXTURES, launch, openFixture, setSettings } from './helpers.mjs';

const MINIMUM = 4.5; // WCAG AA for normal text

// Text whose contrast is below `minimum`: "<element> <ratio> <text>". The
// background is the first opaque one up the tree, with translucent ones on top.
function lowContrastText(minimum) {
  const parse = (color) => {
    const [r, g, b, a = 1] = color.match(/[\d.]+/g).map(Number);
    return { r, g, b, a };
  };
  const over = (top, bottom) => ({
    r: top.r * top.a + bottom.r * (1 - top.a),
    g: top.g * top.a + bottom.g * (1 - top.a),
    b: top.b * top.a + bottom.b * (1 - top.a),
    a: 1,
  });
  const luminance = ({ r, g, b }) => {
    const channel = (value) => {
      const v = value / 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
  };
  // Both designs give the body an opaque background, so the walk ends there at the latest.
  const backgroundOf = (element) => {
    const layers = [];
    for (let node = element; node; node = node.parentElement) {
      const color = parse(getComputedStyle(node).backgroundColor);
      layers.push(color);
      if (color.a === 1) {
        break;
      }
    }
    return layers.reverse().reduce((below, layer) => over(layer, below));
  };

  const found = new Set();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const element = node.parentElement;
    if (node.textContent.trim() === '' || element.closest('script, style, noscript, option') || !element.checkVisibility({ opacityProperty: true, visibilityProperty: true })) {
      continue;
    }
    const background = backgroundOf(element);
    const text = over(parse(getComputedStyle(element).color), background);
    const [lighter, darker] = [luminance(text), luminance(background)].sort((a, b) => b - a);
    const ratio = (lighter + 0.05) / (darker + 0.05);
    if (ratio < minimum) {
      found.add(`${element.tagName.toLowerCase()}${element.className ? `.${element.className.trim().split(/\s+/).join('.')}` : ''} ${ratio.toFixed(2)} "${node.textContent.trim().slice(0, 30)}"`);
    }
  }
  return [...found];
}

let browser;
let id;
before(async () => ({ browser, id } = await launch()));
after(() => browser.close());

for (const [design, theme] of [['modern', 'light'], ['modern', 'dark'], ['minimal', 'dark']]) {
  for (const name of Object.keys(FIXTURES)) {
    test(`${name}: text is readable in the ${design} design, ${theme} theme`, async () => {
      await setSettings(browser, id, { design, theme });
      const page = await openFixture(browser, name);

      const offenders = await page.evaluate(lowContrastText, MINIMUM);

      assert.deepEqual(offenders, []);
      await page.close();
    });
  }
}
