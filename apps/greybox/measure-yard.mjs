// Run after building both the bindings and greybox. No browser, network or GPU.
// Uses the same page module and the same Rust command interpreter as the player.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const base = pathToFileURL(resolve(process.argv[2] || 'apps/greybox/dist') + '/');
const path = (f) => new URL(f, base);
const wasm = await import(path('pkg/cascade_web.js'));
wasm.initSync({ module: await readFile(path('pkg/cascade_web_bg.wasm')) });
const store = new Map();
globalThis.localStorage = { getItem: (key) => store.get(key), setItem: (k, v) => store.set(k, v) };
globalThis.window = globalThis;
globalThis.addEventListener = () => {};
let nodes;
const node = (sel) =>
  (nodes[sel] ??= {
    innerHTML: '',
    addEventListener() {},
    showModal() {
      this.open = true;
    },
    close() {
      this.open = false;
    },
  });
globalThis.document = { body: { querySelector: node }, querySelector: node, addEventListener() {} };
let serial = 0;
async function open(page) {
  nodes = {};
  const html = await readFile(path(page + '.html'), 'utf8');
  assert.ok(html.includes('data-page="' + page + '"') && html.includes('yard.mjs'));
  node('header').innerHTML = html.split('<header')[1].split('</header>')[0];
  node('[data-page]').dataset = { page };
  delete window.__greybox;
  await import(path('yard.mjs?load=' + ++serial));
  await new Promise((resolve) => setImmediate(resolve));
  if (page === 'sandboxes') {
    for (const p of ['workshop', 'freight', 'flight'])
      assert.ok(node('#stations').innerHTML.includes(p + '.html'));
    return;
  }
  assert.ok(node('dialog').open);
  assert.ok(node('#right').innerHTML.length > 0);
  run('close');
}
function run(...commands) {
  for (const cmd of commands) {
    const available = Object.values(nodes).some((n) =>
      n.innerHTML.includes('data-action="' + cmd + '"'),
    );
    assert.ok(available, 'missing control ' + cmd);
    window.__greybox.simulate(cmd);
  }
  return window.__greybox.simulate();
}
const item = (id) => run().state.items.find((i) => i.id === id);
async function fly(port) {
  await open('flight');
  run('route:' + port, 'launch', 'dock');
  assert.ok(run().state.flight);
  for (let tick = 0; tick < 60 && run().state.flight; tick++) run('guide', 'dock');
  assert.equal(run().state.port, port);
}
await open('sandboxes');
await open('workshop');
const before = run('test');
run('remove', 'pick:wide');
assert.match(node('#overlay').innerHTML, /Примерка/);
const noChange = run();
assert.deepEqual(run('install'), noChange);
assert.match(node('#message').textContent, /300/);
const after = run('tab:market', 'pick:quiet', 'buy', 'install', 'test');
assert.ok(after.metrics.draw_w < before.metrics.draw_w);
await open('freight');
run('pick:case', 'to:pack', 'pick:pack', 'to:hull');
assert.equal(item('case').at.inside, 'pack');
run('pick:sample');
assert.match(node('#overlay').innerHTML, /Рюкзак › Кофр › Образцы/);
await fly('relay');
await open('freight');
run('pick:parcel', 'to:hull');
assert.equal(item('parcel').at, 'depot');
run('lift', 'to:hull');
assert.equal(item('parcel').at.inside, 'hull');
await fly('ridge');
await open('freight');
run('deliver', 'pick:salvage', 'to:pack');
assert.equal(item('salvage').at.inside, 'pack');
await fly('yard');
await open('freight');
run('pick:salvage', 'to:bench');
await open('workshop');
run('pick:quiet', 'remove', 'pick:salvage', 'repair', 'install', 'test');
assert.equal(item('salvage').at.inside, 'drive');
assert.deepEqual(run().total, before.total);
assert.equal(run().state.deliveries, 1);
assert.ok(run().metrics.thrust_n > before.metrics.thrust_n);
run('log', 'restart', 'confirm');
assert.equal(run().state.deliveries, 0);
assert.equal(item('rotor').at.inside, 'drive');
await fly('relay');
await open('freight');
run('pick:parcel', 'lift', 'to:hull');
await fly('ridge');
await open('freight');
run('deliver', 'pick:salvage');
assert.match(node('#objective').textContent, /нужен рюкзак/);
const stranded = run();
assert.deepEqual(run('to:pack'), stranded);
await fly('yard');
await open('freight');
run('pick:pack', 'to:hull');
await fly('ridge');
await open('freight');
run('pick:salvage', 'to:pack');
assert.equal(item('salvage').at.inside, 'pack');
console.log(
  'All three sandboxes: loaded, rejected, traded, transferred, docked, recovered and refitted.',
);
