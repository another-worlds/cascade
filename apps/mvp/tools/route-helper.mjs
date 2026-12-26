// «Помощник на день» from the first word to the card in the lid, by the keys and
// the eyes of a player (helper-kit.mjs), in Node without a picture:
//   node tools/route-helper.mjs BUILD_DIR OUT_DIR [--only=clean,mistake,cab,cabday,again,early,wrong,half,board]
// `clean`: the quest as it is meant; `mistake`: a wrong answer to the program and
// a wrong unit at both machines: she sends back to the sign and never names the
// dead unit. The visor and the laptop are read at every move. The others are
// the turns of a living player (`TURNS`): at each the task on the wristband says
// the next step from where he stands, and she says it too, within seconds.
import {mkdirSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {openNodePage} from './node-page.mjs';
import {createPlayer} from '../demo/player.mjs';
import {day, TURNS} from './helper-kit.mjs';

const [build, outDir, ...rest] = process.argv.slice(2);
if (!build || !outDir) { console.error('usage: node tools/route-helper.mjs BUILD_DIR OUT_DIR [--only=clean,mistake,…]'); process.exit(2); }
const only = rest.find((a) => a.startsWith('--only='))?.slice(7).split(',') ?? ['clean', 'mistake', ...Object.keys(TURNS)];
mkdirSync(outDir, {recursive: true});
const page = await openNodePage(resolve(build), '?debug&fixed=1'), report = {ok: false, pass: {}, errors: []};
for (const part of only) {
  const M = globalThis.__mvp, t = Date.now();
  page.errors.length = 0;
  let p = null;
  try {
    if (!M.debug.jump('helper')) throw new Error('no start `helper`');
    p = createPlayer(); p.wait(0.4); M.game.g.toast = null;
    if (TURNS[part]) TURNS[part](p); else day(p, {mistake: part === 'mistake'});
    p.after();
    if (page.errors.length) throw new Error(page.errors[0]);
    report.pass[part] = true;
  } catch (e) { report.pass[part] = false; report.errors.push(`${part}: ${e.message}${e.more == null ? '' : ` (${typeof e.more === 'string' ? e.more : JSON.stringify(e.more)})`} ${JSON.stringify(p?.scene?.() ?? {})}`); }
  console.log(part, report.pass[part] ? 'ok' : 'NOT', `${((Date.now() - t) / 1000).toFixed(1)} s`, JSON.stringify(M.region.st.story.says.slice(-14).map((s) => s.text)).slice(0, 1600));
}
report.ok = only.every((x) => report.pass[x]) && !report.errors.length;
writeFileSync(join(outDir, 'route-helper.json'), JSON.stringify(report, null, 1));
console.log(report.ok ? 'PASS' : 'NOT PASSED', JSON.stringify(report.pass), report.errors);
process.exit(report.ok ? 0 : 1);
