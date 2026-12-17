// runs every check one after another, each in its own process (the slice is loaded fresh each time),
// and reads the verdict each one prints. Usage, from the slice folder: node tests/run.js [name ...]
const { spawnSync } = require('child_process'), path = require('path');
const T = [
  // name, args, what must appear in the output
  ['view', ['seat'], /VIEW OK/],
  ['screens', [], /SCREENS OK/],
  ['flow', ['first'], /ENDED true wallet \d+/],
  ['flow2', ['first'], /ENDED true wallet \d+/],
  ['tb', [], /TB OK/],
  ['traffic', [], /TRAFFIC OK/],
  ['walkmid', ['seat'], /REACHED seat area/],
  ['facesweep', ['seat'], /FACES 0\b/],
  ['units', [], /UNITS OK/],
  ['padland', [], /PADLAND OK/],
  ['combat', [], /COMBAT OK/],
  ['shipvis', [], /SHIPVIS OK/],   // wave 2: ship and hangar (rooms, light groups, airlock, lift, modules)
  ['boarding', [], /BOARDING OK/],   // wave 3: boarding both ways, on foot (06k foot, 06l boarding)
];
const only = process.argv.slice(2);
let fail = 0;
for (const [n, args, ok] of T) {
  if (only.length && !only.includes(n)) continue;
  const t0 = Date.now();
  const r = spawnSync(process.execPath, ['--max-old-space-size=3072', path.join(__dirname, n + '.js'), ...args], { cwd: path.join(__dirname, '..'), encoding: 'utf8', maxBuffer: 64 << 20 });
  const out = (r.stdout || '') + (r.stderr || ''), pass = r.status === 0 && ok.test(out);
  if (!pass) fail++;
  const m = out.match(ok);
  console.log((pass ? 'PASS ' : 'FAIL ') + n.padEnd(10) + ((Date.now() - t0) / 1000).toFixed(1).padStart(6) + ' s  ' + (m ? m[0] : out.trim().split('\n').slice(-3).join(' | ').slice(0, 300)));
}
console.log(fail ? fail + ' FAILED' : 'ALL PASS');
process.exitCode = fail ? 1 : 0;
