// Many worlds at once, never on more than half of the cores: other work runs on the same machine.
import { fork } from 'node:child_process';
import os from 'node:os';
export const HALF = +process.env.WORLD_PROCS || Math.max(2, os.cpus().length >> 1);
/** One process of `file` for each job, at most `max` alive; the answers come back in the order of the jobs. */
export async function pool(file, jobs, max = HALF) {
  const out = []; let next = 0;
  const one = () => new Promise((ok, no) => { const i = next++; if (i >= jobs.length) return ok(false); const c = fork(file); c.on('message', x => { out[i] = x; }); c.on('error', no); c.on('exit', e => e ? no(new Error('exit ' + e)) : ok(true)); c.send(jobs[i]); });
  await Promise.all(Array.from({ length: Math.min(max, jobs.length) }, async () => { while (await one()); })); return out;
}
