// Run against the published scene with WASM and Chromium (see README).
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const [build, playwright, chromiumPath] = process.argv.slice(2);
assert.ok(build && playwright && chromiumPath, 'Usage: node learning.browser.mjs BUILD PLAYWRIGHT_MODULE CHROME');
const {chromium} = await import(pathToFileURL(resolve(playwright)).href);
const server = spawn(process.execPath, [fileURLToPath(new URL('./debug/serve.mjs', import.meta.url)), resolve(build), '0'],
  {stdio: ['ignore', 'pipe', 'inherit']});
const url = await Promise.race([
  once(server.stdout, 'data').then(([line]) => /http:\/\/127\.0\.0\.1:\d+\//.exec(String(line))?.[0]),
  once(server, 'exit').then(([code]) => { throw new Error('Debugger server exited with ' + code); }),
]);
assert.ok(url);
let browser;

async function openScene(context, pageName) {
  const page = await context.newPage();
  const failures = [];
  page.on('pageerror', error => failures.push(error.message));
  await page.route('https://**', route => route.abort());
  const response = await page.goto(url + pageName);
  assert.equal(response.status(), 200);
  await page.waitForFunction(() => !!window.__greybox?.yard, undefined, {polling: 100, timeout: 10000});
  return {page, failures};
}

async function bounds(page) {
  const geometry = await page.evaluate(() => {
    const box = (id) => document.getElementById(id).getBoundingClientRect().toJSON();
    const panel = document.querySelector('#start > div');
    const luminance = color => {
      const rgb = color.match(/[\d.]+/g).slice(0, 3).map(value => Number(value) / 255);
      return rgb.map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
        .reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
    };
    const contrast = (id, background) => {
      const foreground = luminance(getComputedStyle(document.getElementById(id)).color);
      const base = luminance(getComputedStyle(background).backgroundColor);
      return (Math.max(foreground, base) + 0.05) / (Math.min(foreground, base) + 0.05);
    };
    return {
      contrast: {
        hint: contrast('learning-hint', panel),
        topic: contrast('learning-topic', document.getElementById('learning-topic')),
        go: contrast('go', document.getElementById('go')),
      },
      panel: panel.getBoundingClientRect().toJSON(),
      topic: box('learning-topic'), go: box('go'), hint: box('learning-hint'),
      overflow: panel.scrollWidth - panel.clientWidth,
      width: innerWidth, height: innerHeight,
    };
  });
  assert.equal(geometry.overflow, 0, 'help should fit without horizontal scrolling');
  for (const [part, ratio] of Object.entries(geometry.contrast)) {
    assert.ok(ratio >= 4.5, part + ' text contrast is ' + ratio.toFixed(2));
  }
  for (const part of ['panel', 'topic', 'go', 'hint']) {
    const box = geometry[part];
    assert.ok(box.width > 0 && box.height > 0 && box.left >= 0 && box.right <= geometry.width + 1, part + ' clipped');
  }
  assert.ok(geometry.go.height >= 44 && geometry.topic.height >= 44, 'controls must be comfortable touch targets');
  assert.ok(geometry.panel.top >= 0 && geometry.panel.bottom <= geometry.height, 'menu must fit the viewport');
}

try {
  browser = await chromium.launch({executablePath: chromiumPath, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader']});
  const desktop = await browser.newContext({viewport: {width: 1280, height: 720}});
  const {page, failures} = await openScene(desktop, 'game.html');
  await bounds(page);
  assert.equal(await page.locator('#learning-topic').inputValue(), 'hab');
  await page.locator('#go').click();
  await page.locator('#start').waitFor({state: 'hidden'});
  await page.keyboard.press('Escape');
  // A locked pointer can be released by the browser itself. Headless Chrome
  // may keep it on a synthetic Escape, so exercise the unlock event too.
  if (await page.evaluate(() => !!document.pointerLockElement)) {
    await page.evaluate(() => document.exitPointerLock());
  }
  await page.locator('#start').waitFor({state: 'visible', timeout: 5000});
  const clock = await page.evaluate(() => window.__greybox.S.clock);
  await page.waitForFunction(clock => window.__greybox.S.clock > clock, clock);
  await page.keyboard.down('w');
  assert.equal(await page.evaluate(() => window.__greybox.keys.has('KeyW')), false);
  await page.keyboard.up('w');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'go');
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'learning-topic');
  await page.locator('#learning-topic').selectOption('cargo');
  assert.match(await page.locator('#learning-hint').textContent(), /кофр/);
  await page.keyboard.press('Escape');
  await page.locator('#start').waitFor({state: 'hidden'});
  assert.deepEqual(failures, []);
  await page.close();

  const mobile = await browser.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, deviceScaleFactor: 2});
  const mobileScene = await openScene(mobile, 'game.html');
  await bounds(mobileScene.page);
  await mobileScene.page.locator('#go').tap();
  await mobileScene.page.locator('#stick').waitFor({state: 'visible', timeout: 5000});
  await mobileScene.page.locator('#learning-open').tap();
  await mobileScene.page.locator('#start').waitFor({state: 'visible'});
  assert.match(await mobileScene.page.locator('.learning-controls').textContent(), /Стик слева/);
  await mobileScene.page.locator('#go').tap();
  const hud = await mobileScene.page.locator('.hud.tl').boundingBox();
  const help = await mobileScene.page.locator('#learning-open').boundingBox();
  assert.ok(hud.x + hud.width <= help.x, 'help button covers the objective on mobile: ' + JSON.stringify({hud, help}));
  await mobileScene.page.locator('#learning-open').tap();
  await bounds(mobileScene.page);
  assert.deepEqual(mobileScene.failures, []);
  await mobile.close();

  const route = await openScene(desktop, 'scene.html');
  const seen = await route.page.evaluate(async () => {
    const {runRoute} = await import('/route.mjs');
    const {currentLesson} = await import('/learning.mjs');
    const assert = {
      ok(test, msg) { if (!test) throw new Error(msg || 'Assertion failed'); },
      fail(msg) { throw new Error(msg); },
      equal(a, b, msg) { assert.ok(a === b, (msg || '') + ' ' + a + ' != ' + b); },
      notEqual(a, b) { assert.ok(a !== b); },
      deepEqual(a, b, msg) { assert.equal(JSON.stringify(a), JSON.stringify(b), msg); },
      throws(action, pattern) {
        try { action(); } catch (error) { if (pattern.test(String(error))) return; throw error; }
        throw new Error('Expected ' + pattern);
      },
    };
    const g = window.__greybox;
    const topics = {};
    g.enter();
    window.cascadeDebugFrame.draw(1000 / 60);
    runRoute(g, {
      assert,
      combat: true,
      driveCheck: true,
      reached(point) { topics[point] = currentLesson(g); },
    });
    return topics;
  });
  assert.deepEqual(seen, {
    hab: 'hab', workshop: 'workshop', hangar: 'cargo', station: 'station',
    'civilian-return': 'verify', outpost: 'outpost', ambush: 'ambush',
    repair: 'return', 'expedition-return': 'verify',
  });
  assert.deepEqual(route.failures, []);
  console.log('Chromium: Escape, live world, focus, resume, touch layout, drive diagnostics and both help routes passed.');
} finally {
  await browser?.close();
  server.kill();
}
