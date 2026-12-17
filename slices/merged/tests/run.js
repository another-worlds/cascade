// runs every check, each in its own process (the slice is loaded fresh each time), and reads the verdict each one
// prints. Usage, from the slice folder: node tests/run.js [-j N] [name ...]
const { spawn } = require('child_process'), path = require('path');
const T = [
  // name, args, what must appear in the output
  ['view', ['seat'], /VIEW OK/],
  ['screens', [], /SCREENS OK/],
  ['flow', ['first'], /ENDED true wallet \d+/],
  ['flow2', ['first'], /ENDED true wallet \d+/],
  ['tb', [], /TB OK/],
  ['traffic', [], /TRAFFIC OK/],
  ['walkmid', ['seat'], /REACHED seat area/],
  // the slowest check (about 16 min alone) in 4 shards of the same spots, side by side
  ['facesweep', ['seat', '0/4'], /FACES 0\b/, 'facesweep'], ['facesweep2', ['seat', '1/4'], /FACES 0\b/, 'facesweep'],
  ['facesweep3', ['seat', '2/4'], /FACES 0\b/, 'facesweep'], ['facesweep4', ['seat', '3/4'], /FACES 0\b/, 'facesweep'],
  ['units', [], /UNITS OK/],
  ['padland', [], /PADLAND OK/],
  ['combat', [], /COMBAT OK/],
  ['shipvis', [], /SHIPVIS OK/],   // wave 2: ship and hangar (rooms, light groups, airlock, lift, modules)
  ['boarding', [], /BOARDING OK/],   // wave 3: boarding both ways, on foot (06k foot, 06l boarding)
  // the K-12 v2 being built (#ship=v2, 02s5-02s6): the same checks on its bridge
  ['view-v2', ['seat'], /VIEW OK/, 'view', { SLICE_HASH: '#ship=v2' }], ['v2walk', [], /V2WALK OK/, 'v2walk', { SLICE_HASH: '#ship=v2' }], ['screens-v2', [], /SCREENS OK/, 'screens', { SLICE_HASH: '#ship=v2' }],
  ['flow-v2', ['first'], /ENDED true wallet \d+/, 'flow', { SLICE_HASH: '#ship=v2' }], ['padland-v2', [], /PADLAND OK/, 'padland', { SLICE_HASH: '#ship=v2' }],   // the v2 docks: loading by the ramp, both landings
  ['combat-v2', [], /COMBAT OK/, 'combat', { SLICE_HASH: '#ship=v2' }], ['boarding-v2', [], /BOARDING OK/, 'boarding', { SLICE_HASH: '#ship=v2' }],   // the fight round the 90 m hull; the lock in its forward bay, the stair
];
// The checks are independent (each loads the slice fresh in its own process), so they run side by side: -j N at once,
// 7 by default (each takes up to ~1.5 GB; a full run is about 4 min, it was about 19 one by one). The slowest start first, so the whole run takes about as long as the slowest
// one (a facesweep shard). The verdicts print in the list's order. -j 1 runs them one by one as before.
const args = process.argv.slice(2), jI = args.indexOf('-j');
const J = jI >= 0 ? Math.max(1, +args[jI + 1] || 1) : 7;
const only = args.filter((a, i) => !(jI >= 0 && (i === jI || i === jI + 1)));
const SLOW = ['facesweep', 'facesweep2', 'facesweep3', 'facesweep4', 'boarding', 'combat', 'flow', 'flow2', 'walkmid', 'view'];   // rough order, slowest first
const todo = T.filter(([n]) => !only.length || only.includes(n)).sort((a, b) => (SLOW.indexOf(a[0]) + 1 || 99) - (SLOW.indexOf(b[0]) + 1 || 99));
const res = new Map(), t00 = Date.now();
function runOne([n, args2, ok, file, env]) {
  return new Promise(done => {
    const t0 = Date.now(); let out = '';
    const ch = spawn(process.execPath, ['--max-old-space-size=3072', path.join(__dirname, (file || n) + '.js'), ...args2], { cwd: path.join(__dirname, '..'), env: Object.assign({}, process.env, env || {}) });
    ch.stdout.on('data', d => out += d); ch.stderr.on('data', d => out += d);
    ch.on('close', code => {
      const pass = code === 0 && ok.test(out), m = out.match(ok);
      // on a failure, the failing lines themselves (every check prints «FAIL <what>»), else the last three lines
      const fl = out.split('\n').filter(l => /^FAIL /.test(l)).slice(0, 6);
      res.set(n, (pass ? 'PASS ' : 'FAIL ') + n.padEnd(11) + ((Date.now() - t0) / 1000).toFixed(1).padStart(6) + ' s  ' + (pass && m ? m[0] : (fl.length ? '\n    ' + fl.join('\n    ') : out.trim().split('\n').slice(-3).join(' | ').slice(0, 300))));
      process.stdout.write('.'); done(pass);
    });
  });
}
(async () => {
  const q = todo.slice(); let fail = 0;
  await Promise.all(Array.from({ length: Math.min(J, q.length) }, async () => { while (q.length) if (!(await runOne(q.shift()))) fail++; }));
  console.log('');
  for (const [n] of T) if (res.has(n)) console.log(res.get(n));
  console.log((fail ? fail + ' FAILED' : 'ALL PASS') + ' in ' + ((Date.now() - t00) / 1000).toFixed(0) + ' s, ' + J + ' at once');
  process.exitCode = fail ? 1 : 0;
})();
