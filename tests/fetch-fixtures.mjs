// Downloads the dsl.sk pages the tests run against into tests/fixtures/.
// The files are kept byte for byte: the site serves windows-1250.
// usage: npm run fixtures [-- <name> …]
// Names are keys of FIXTURES in helpers.mjs. Without names, every page and the
// site's stylesheets are downloaded.
import { writeFile } from 'node:fs/promises';
import { FIXTURES, launch } from './helpers.mjs';

const names = process.argv.slice(2);
const files = names.length > 0
  ? names.map((name) => FIXTURES[name])
  : [...Object.values(FIXTURES), { path: '/css/default_27.css', file: 'default_27.css' }, { path: '/css/prettyPhoto.css', file: 'prettyPhoto.css' }];

for (const { path, file } of files) {
  const body = path === FIXTURES.speedResult.path ? await runSpeedTest() : await download(path);
  await writeFile(new URL(`fixtures/${file}`, import.meta.url), body);
  console.log(`${path} -> tests/fixtures/${file}`);
}

async function download(path) {
  const response = await fetch(`https://www.dsl.sk${path}`);
  if (!response.ok) {
    throw new Error(`${path}: HTTP ${response.status}`);
  }
  return Buffer.from(await response.arrayBuffer());
}

// The speed test's result page exists only after a test, under a URL with the
// test's ids. Chrome runs the test, which may take more than one round, and the
// page with the result form is taken from the network as it arrives: the page
// Chrome hands out later is already decoded from windows-1250.
async function runSpeedTest() {
  const { browser } = await launch({ extension: false });
  const page = await browser.newPage();
  const session = await page.createCDPSession();
  await session.send('Fetch.enable', { patterns: [{ urlPattern: '*id=speed_show*', resourceType: 'Document', requestStage: 'Response' }] });
  const result = new Promise((resolve) => {
    session.on('Fetch.requestPaused', async ({ requestId }) => {
      const { body, base64Encoded } = await session.send('Fetch.getResponseBody', { requestId });
      await session.send('Fetch.continueRequest', { requestId });
      const html = Buffer.from(body, base64Encoded ? 'base64' : 'utf8');
      if (html.includes('name="type"')) {
        resolve(html);
      }
    });
  });
  await page.goto('https://www.dsl.sk/speedmeter.php?id=speed_test');
  const html = await result;
  await browser.close();
  return html;
}
