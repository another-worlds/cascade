// One way to start the browser for every check of apps/mvp: always headless
// (no window, no pointer lock on somebody's desktop).
//
// Environment:
//   PLAYWRIGHT  path to playwright's (or playwright-core's) index.mjs, when it
//               is not installed next to this folder
//   CHROME      path to a Chromium or chrome-headless-shell executable
//   GPU         1 — draw on the real video card (the default on Windows),
//               0 — in software (SwiftShader; the default elsewhere, for CI
//               and cloud machines without a card)
import {existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const CLOUD_PW = '/home/claude/tools/node_modules/playwright/index.mjs';

/** Draw on the real card? */
export const GPU = process.env.GPU ? process.env.GPU !== '0' : process.platform === 'win32';

async function playwright() {
  const own = process.env.PLAYWRIGHT ?? (existsSync(CLOUD_PW) ? CLOUD_PW : null);
  if (own) return import(pathToFileURL(resolve(own)).href);
  try { return await import('playwright'); } catch { return import('playwright-core'); }
}

const SOFT = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--use-gl=angle'];
const HARD = [`--use-angle=${process.platform === 'win32' ? 'd3d11' : 'default'}`, '--ignore-gpu-blocklist', '--enable-gpu', '--force_high_performance_gpu'];

/** A headless Chromium; `extra` are more command-line flags. */
export async function launchBrowser(extra = []) {
  const {chromium} = await playwright();
  const chrome = process.env.CHROME ?? (existsSync('/tmp/chromium') ? '/tmp/chromium' : undefined);
  const browser = await chromium.launch({headless: true, executablePath: chrome, args: [...(GPU ? HARD : SOFT), ...extra]});
  // On a busy machine the page's 30 MB take longer than the 30 s Playwright gives them.
  const open = browser.newPage.bind(browser);
  browser.newPage = async (o) => { const page = await open(o); page.setDefaultNavigationTimeout(180_000); return page; };
  return browser;
}

/** The name of the card (or of the software renderer) a page draws with. */
export function rendererOf(page) {
  return page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2');
    const x = gl?.getExtension('WEBGL_debug_renderer_info');
    return x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : 'unknown';
  });
}
