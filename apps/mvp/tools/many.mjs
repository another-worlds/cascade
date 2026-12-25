// Several bots one after another in one process and on one page (ADR 0108).
// To open the page is half of a short part, so scripts/check.mjs lets the bots
// of a push share it, as a player goes on in one world from one place to the
// next; before each the world is put back to its first second (node-page.mjs).
// What is red here says nothing yet: check.mjs plays it again alone.
//
//   node apps/mvp/tools/many.mjs JOBS.json
//   JOBS.json  [{id, file, argv, log, limit, fresh}]: the bot, its arguments, where its words go,
//              seconds of the processor it may take, whether it needs a page that nobody has played on
// Prints one line of JSON for each: {id, code, s, cpu}. Who does not end in his time ends the process
// (patience.mjs): the jobs without a line have not been played.
import {closeSync, openSync, readFileSync, writeSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {nextBot} from './node-page.mjs';
import {cpu, createPatience} from './patience.mjs';

const jobs = JSON.parse(readFileSync(process.argv[2], 'utf8')), node = process.argv[0], exit = process.exit.bind(process);
const out = process.stdout.write.bind(process.stdout), seen = new Set();
/** What a bot throws when it is over: `process.exit` must stop it, not us. */
class Over extends Error {}
let now = null;
const patience = createPatience();
process.exit = (code) => { now?.over(Number(code ?? process.exitCode ?? 0)); throw new Over('the bot is over'); };
process.on('uncaughtException', (e) => { if (!(e instanceof Over)) now?.over(1, e); });
process.on('unhandledRejection', () => {}); // the page counts them itself (node-page.mjs)
for (const k of ['stdout', 'stderr']) process[k].write = (x, enc, f) => { if (now) writeSync(now.fd, typeof x === 'string' ? x : Buffer.from(x)); (typeof enc === 'function' ? enc : f)?.(); return true; };

for (const [n, j] of jobs.entries()) {
  const t0 = Date.now(), c0 = cpu(), file = resolve(j.file), fd = openSync(j.log, 'w');
  const code = await new Promise((done) => {
    now = {fd, over: (c, e) => { if (e) writeSync(fd, `${e.stack ?? e}\n`); done(c); }};
    patience(j.limit);
    process.argv = [node, file, ...j.argv]; process.exitCode = undefined;
    nextBot(j.fresh);
    // A bot that plays a second time in this process is read anew; only then has its address a tail.
    import(pathToFileURL(file).href + (seen.has(file) ? `?run=${n}` : '')).catch((e) => { if (!(e instanceof Over)) now.over(1, e); });
    seen.add(file);
  });
  patience(0);
  // What it left in the queue belongs to it, not to the next one.
  for (let i = 0; i < 3; i++) await new Promise((f) => setImmediate(f));
  now = null; closeSync(fd);
  out(`${JSON.stringify({id: j.id, code, s: Math.round((Date.now() - t0) / 100) / 10, cpu: Math.round((cpu() - c0) * 10) / 10})}\n`);
}
exit(0);
