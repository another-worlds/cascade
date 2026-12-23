// Pictures of the page without a window: node shots.mjs OUT_DIR name="query" ... [--w=1920 --h=1080] [--url=http://127.0.0.1:8150/]
// Environment as in tools/browser.mjs (PLAYWRIGHT, CHROME, GPU).
import {mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {launchBrowser, rendererOf} from '../tools/browser.mjs';

const args = process.argv.slice(2), opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('='))), [out, ...list] = args.filter((a) => !a.startsWith('--'));
mkdirSync(out, {recursive: true});
const browser = await launchBrowser();
// Its own deadline: a killed Node would leave its browser running.
setTimeout(async () => { console.log('deadline'); await Promise.race([browser.close(), new Promise((q) => setTimeout(q, 20000))]); process.exit(1); }, Number(opt.limit ?? 280) * 1000).unref();
try {
  const page = await browser.newPage({viewport: {width: Number(opt.w ?? 1920), height: Number(opt.h ?? 1080)}});
  const said = new Set();
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) said.add(`${m.type()}: ${m.text().slice(0, 1500)}`); });
  let broken = false;
  page.on('pageerror', (e) => { broken = true; said.add('pageerror: ' + e.message + '\n' + (e.stack ?? '').slice(0, 400)); });
  for (const a of list) {
    const i = a.indexOf('='), name = a.slice(0, i), t0 = Date.now();
    await page.goto(`${opt.url ?? 'http://127.0.0.1:8150/'}?${a.slice(i + 1)}&ui=0&t=20`);
    try { for (const end = Date.now() + 120_000; !(await page.evaluate(() => (window.__bp?.frames ?? 0) > 6));) { if (broken || Date.now() > end) throw 0; await page.waitForTimeout(250); } } catch { said.add(`${name}: no frames`); if (broken) break; }
    await page.screenshot({path: join(out, name + '.png')});
    console.log(name, `${((Date.now() - t0) / 1000).toFixed(1)} s`, JSON.stringify(await page.evaluate(() => window.__bp?.info())));
  }
  console.log(await rendererOf(page));
  for (const s of said) console.log(s);
} finally { await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 4000))]); process.exit(); }
