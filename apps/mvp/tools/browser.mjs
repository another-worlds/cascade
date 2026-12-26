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
//   NOBROWSER   1 — no browser at all: the built page runs in this very Node
//               (node-page.mjs). Everything but the pictures works, faster
//               than the clock; a picture that a bot takes is skipped.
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

/** The stand-in of NOBROWSER=1: the few calls of a page that the bots use. */
async function nodeBrowser() {
  const {openNodePage} = await import('./node-page.mjs');
  // The bots take the build's folder as their first plain argument and serve it themselves.
  const build = process.argv.slice(2).find((a) => !a.startsWith('--'));
  const plain = (r) => { try { return structuredClone(r); } catch { return JSON.parse(JSON.stringify(r) ?? 'null'); } };
  return {
    async newPage() {
      const heard = {console: [], pageerror: []};
      let node = null, told = 0;
      const tell = () => { for (; told < node.errors.length; told++) for (const f of heard.console) f({type: () => 'error', text: () => node.errors[told]}); };
      return {
        on: (what, f) => { (heard[what] ??= []).push(f); },
        goto: async (url) => { node = await openNodePage(build, new URL(url).search); },
        waitForFunction: async () => {},
        evaluate: async (f, a) => { const r = plain(await node.evaluate(f, plain(a))); tell(); return r; },
        screenshot: async () => {},
        close: async () => {},
      };
    },
    close: async () => {},
  };
}

/** A headless Chromium; `extra` are more command-line flags. */
export async function launchBrowser(extra = []) {
  if (process.env.NOBROWSER === '1') return nodeBrowser();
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
