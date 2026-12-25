// How long a check may take, in seconds of the processor and not of the clock:
// beside a bake of Blender the clock runs on and the check stands still, and a
// check that only waited its turn was called «hung» (ADR 0108). A thread of its
// own watches, for a page in an endless loop does not look at any timer.
//
//   const patience = createPatience();
//   patience(90);   // from now on so many seconds; the process is ended after them
//   patience(0);    // nobody waits
import {Worker} from 'node:worker_threads';

/** What the watcher writes before it ends the process. */
export const HUNG = 'HUNG: out of its time of the processor';
export const cpu = () => { const u = process.cpuUsage(); return (u.user + u.system) / 1e6; };
export function createPatience() {
  const end = new Float64Array(new SharedArrayBuffer(8));
  new Worker(`const {workerData: end} = require('node:worker_threads'), {writeSync} = require('node:fs');
    setInterval(() => { const u = process.cpuUsage(); if (end[0] > 0 && (u.user + u.system) / 1e6 > end[0]) { writeSync(1, ${JSON.stringify(`\n${HUNG}\n`)}); process.kill(process.pid, 'SIGKILL'); } }, 1000);`, {eval: true, workerData: end}).unref();
  return (s) => { end[0] = s ? cpu() + s : 0; };
}
