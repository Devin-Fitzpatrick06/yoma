// Exports a PNG of each mock-up screen (1440x900, 2x) plus annotated versions for slide 2.
// Run from anywhere: NODE_PATH=/opt/node22/lib/node_modules node docs/final-presentation/new-idea-ai-co-author/screenshots.js
const path = require('path');
const { chromium } = require('playwright');
const dir = __dirname;
const shots = [
  ['1-describe.html', 'screen-1-describe.png'],
  ['2-draft.html', 'screen-2-draft.png'],
  ['3-confirm.html', 'screen-3-confirm.png'],
  ['4-ziqi-check.html', 'screen-4-ziqi-check.png'],
  ['5-published.html', 'screen-5-published.png'],
  ['2-draft.html?annotate=1', 'screen-2-draft-annotated.png'],
  ['4-ziqi-check.html?annotate=1', 'screen-4-ziqi-check-annotated.png'],
  
];
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  for (const [file, out] of shots) {
    await page.goto('file://' + path.join(dir, file));
    const h = await page.evaluate(() => document.documentElement.scrollHeight);
    await page.screenshot({ path: path.join(dir, out) });
    console.log(out, h > 900 ? `OVERFLOW: page is ${h}px tall` : `fits (${h}px)`);
  }
  await browser.close();
})();
