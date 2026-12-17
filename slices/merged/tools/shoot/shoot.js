// Headless Full HD shots of the merged slice. Usage:
// node shoot.js <jobs.json> [outdir]   jobs: [{name, url, wait, full, steps:[{js, wait, shot}]}]; see README.md
const { chromium } = require('playwright-core');
const fs = require('fs'), path = require('path');
const EXE = process.env.CHROME_EXE || (process.env.LOCALAPPDATA + '\\ms-playwright\\chromium-1234\\chrome-win64\\chrome.exe');   // Windows: playwright's own Chromium
(async () => {
  const jobs = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
  const out = process.argv[3] || path.join(__dirname, 'shots');
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ headless: true, executablePath: EXE, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  try {
    for (const j of jobs) {
      const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
      await page.addInitScript(() => { Element.prototype.requestPointerLock = function () { return Promise.resolve(); }; });
      const errs = [];
      page.on('pageerror', e => errs.push('pageerror: ' + e.message));
      page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
      await page.goto(j.url, { waitUntil: 'load', timeout: 120000 });
      await page.waitForTimeout(j.wait || 2500);
      for (const s of j.steps || []) {
        let r; try { r = await page.evaluate(s.js); } catch (e) { r = 'EVAL ERROR ' + e.message; }
        if (r !== undefined) console.log(j.name, '>', typeof r === 'string' ? r : JSON.stringify(r));
        if (s.wait) await page.waitForTimeout(s.wait);
        if (s.shot) await shoot(page, j, path.join(out, j.name + '-' + s.shot + '.png'));
      }
      if (j.shot !== false) await shoot(page, j, path.join(out, j.name + '.png'));
      console.log(j.name, errs.length ? errs.slice(0, 8).join('\n  ') : 'no errors');
      await page.close();
    }
  } finally { await browser.close(); }
})();
async function shoot(page, j, file) {
  if (j.full) await page.screenshot({ path: file });
  else await (await page.$('.stage')).screenshot({ path: file });
  console.log('shot', file);
}
