// The sound's check (showcase stage 4): headless Chromium can't be heard, so
// for each key moment of the route this opens the page (?debug&fixed=1),
// jumps there with the debugger, starts what happens there (walking, the
// coffee, the lift, sitting, thrust, the quantum jump, the mining laser, both fights) and
// renders a few seconds of the mix offline (window.__mvp.audioRender: an
// OfflineAudioContext with the same graph, the world advanced between
// render quanta). It checks the numbers — peak < 0.9, no clipped samples,
// no NaN, RMS in a sane range — and that the moment's sounds play (voices
// and one-shots from window.__mvp.audio()), and saves each mix as a WAV.
//
// Usage: node tools/audio-check.mjs BUILD_DIR [OUT_DIR=/tmp/snd] [--only=id,id] [--rate=32000]
// Writes OUT_DIR/<moment>.wav and OUT_DIR/audio.json; exits 1 on a failure.
// Environment: PLAYWRIGHT (path to the playwright package), CHROME (binary).
import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {resolve, sep, extname, join} from 'node:path';
import {launchBrowser} from './browser.mjs';

const args = process.argv.slice(2);
const [build, outArg] = args.filter((a) => !a.startsWith('--'));
const opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => {
  const i = a.indexOf('=');
  return i < 0 ? [a.slice(2), true] : [a.slice(2, i), a.slice(i + 1)];
}));
if (!build) { console.error('usage: node tools/audio-check.mjs BUILD_DIR [OUT_DIR]'); process.exit(2); }
const outDir = outArg ?? '/tmp/snd';
const only = opt.only ? new Set(String(opt.only).split(',')) : null;
const RATE = Number(opt.rate ?? 32000);
await mkdir(outDir, {recursive: true});

const root = resolve(build);
const types = {'.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm', '.png': 'image/png'};
const server = createServer(async (req, res) => {
  const file = resolve(root, '.' + decodeURIComponent(req.url.split('?', 1)[0]));
  if (!file.startsWith(root + sep) && file !== root) return res.writeHead(403).end();
  try { const data = await readFile(file); res.writeHead(200, {'Content-Type': types[extname(file)] ?? 'application/octet-stream'}).end(data); }
  catch { res.writeHead(404).end(); }
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');

/**
 * The moments: a debugger jump, a setup in the page, seconds to render, and
 * what must sound (voices with a gain, one-shot names; `room` the place's
 * room, `lpRise` the city bed opening up as the lift falls).
 */
const MOMENTS = [
  {id: 'apartment', jump: 'city-hab', seconds: 4,
    setup: () => { __mvp.home.st.coffee = 'brewing'; __mvp.home.st.brewT = 0; __mvp.input({KeyW: true}); },
    voices: ['room', 'city'], events: ['coffee', 'step'], surface: 'metal'},
  {id: 'lift', jump: 'city-lift-top', seconds: 14, pre: 0.3,
    setup: () => { __mvp.home.act(); },
    voices: ['lift', 'city'], events: ['door'], lpRise: true},
  {id: 'court', jump: 'city-court', seconds: 6,
    setup: () => { __mvp.input({KeyW: true}); },
    voices: ['city', 'kitchen', 'murmur', 'fans'], events: ['step'], surface: 'metal'},
  {id: 'shaft', jump: 'city-shaft', seconds: 5,
    setup: () => { __mvp.input({KeyW: true}); },
    voices: ['city'], events: ['step'], surface: 'grate', any: ['vent']},
  {id: 'hall', jump: 'city-hall', seconds: 5, voices: ['hall', 'city'], events: ['pa']},
  // The train: in the car at full speed, and on the platform while one comes and opens its doors.
  {id: 'train', jump: 'city-tram', seconds: 5, pre: 40, voices: ['tram']},
  {id: 'platform', jump: 'city-stop', seconds: 14, pre: 26, voices: ['tramPass'], events: ['door']},
  // The station's line and the ring (stage 11): the car in the tunnel, the platform, the lane, the bar.
  {id: 'ring-train', jump: 'station-tram', seconds: 5, pre: 20, voices: ['tram']},
  {id: 'ring-platform', jump: 'ring-platform', seconds: 5, voices: ['city']},
  {id: 'ring-lane', jump: 'ring-lane', seconds: 5,
    setup: () => { __mvp.input({KeyW: true}); },
    voices: ['city', 'club'], events: ['step']},
  {id: 'ring-bar', jump: 'ring-bar', seconds: 5, voices: ['club', 'hall']},
  {id: 'seat-powerup', jump: 'city-pad-1', seconds: 5,
    setup: () => { __mvp.sit(); },
    voices: ['cabin', 'engine'], events: ['seat', 'powerUp']},
  {id: 'takeoff', jump: 'city-pad-1-seat', seconds: 6, pre: 3,
    setup: () => { __mvp.input({Space: true}); },
    later: [[2.5, () => { __mvp.input({Space: false, KeyW: true, ShiftLeft: true}); }]],
    voices: ['engine', 'vtol'], thr: 0.5},
  {id: 'qt-spool', jump: 'orbit', seconds: 9, pre: 1,
    setup: () => { __mvp.autopilot.quantum('moon_ny'); },
    voices: ['qt'], events: ['qtArm']},
  {id: 'qt-jump', seconds: 8, chain: true,
    voices: ['tunnel'], events: ['boom']},
  {id: 'qt-exit', seconds: 6, chain: true,
    run: 's.mode === 4 && s.progress > 0.9', runMax: 60,
    events: ['qtExit']},
  {id: 'station-deck', jump: 'station-deck-view', seconds: 4, voices: ['station']},
  {id: 'mining-laser', jump: 'stage-mining', seconds: 9, pre: 0.5,
    setup: () => { const M = __mvp.work.mining.M; M.power = 1; __mvp.input({Mouse0: true}); },
    voices: ['laser'], any: ['warn', 'alarm']},
  // The fight on foot: aimed fire at the nearest gunman, then a reload.
  {id: 'fight-foot', jump: 'outpost-fight', seconds: 8, pre: 0.3,
    setup: () => { const n = __mvp.work.fight.targets()[0]; __mvp.input({Mouse2: true}); __mvp.lookAt(n.chest); __mvp.input({Mouse0: true}); },
    later: [[4, () => { __mvp.input({Mouse0: false, KeyR: true}); }], [4.1, () => { __mvp.input({KeyR: false}); }]],
    events: ['carbine', 'npcShot', 'siren', 'reload', 'reloadDone']},
  // The guns against the interceptor; the explosion's sound is played into the same mix.
  {id: 'fight-space', jump: 'pirate-fight', seconds: 8, pre: 0.3,
    setup: () => { __mvp.input({Mouse0: true}); },
    later: [[5, () => { __mvp.input({Mouse0: false}); __mvp.work.W.sfx('explosion', {gain: 0.9}); }]],
    voices: ['cabin'], events: ['guns', 'bolt', 'explosion']},
];

const browser = await launchBrowser(['--autoplay-policy=no-user-gesture-required']);
const report = {moments: [], live: null, errors: []};
let failed = 0;
try {
  const p = await browser.newPage({viewport: {width: 1280, height: 720}});
  p.on('console', (m) => { if (m.type() === 'error') report.errors.push(m.text()); });
  p.on('pageerror', (e) => report.errors.push('pageerror: ' + e.message));
  await p.goto(`http://127.0.0.1:${server.address().port}/index.html?debug&fixed=1`);
  await p.waitForFunction(() => window.__mvpReady === true, null, {timeout: 180_000});
  // Without a context the director still runs: the table must say so.
  report.before = await p.evaluate(() => __mvp.audio());
  for (const m of MOMENTS) {
    if (only && !only.has(m.id)) continue;
    const t0 = Date.now();
    if (m.jump) await p.evaluate((id) => { __mvp.input({KeyW: false, Space: false, ShiftLeft: false, Mouse0: false}); __mvp.debugStart(id); }, m.jump);
    if (m.run) await p.evaluate(([e, max]) => __mvp.runUntil(e, max), [m.run, m.runMax ?? 30]);
    await p.evaluate((s) => __mvp.advance(s), m.pre ?? (m.chain ? 0.02 : 0.5));
    if (m.setup) await p.evaluate(m.setup);
    // Things that happen during the render: run them in the render's steps.
    if (m.later) await p.evaluate((later) => {
      const fns = later.map(([t, src]) => [t, new Function(`return (${src})`)()]);
      const g = __mvp.game.g, t0 = g.t;
      const orig = __mvp.sound.update;
      __mvp.sound.update = function (dt) { for (const x of fns) if (!x.done && g.t - t0 >= x[0]) { x.done = true; x[1](); } return orig.call(this, dt); };
      __mvp._restoreSound = () => { __mvp.sound.update = orig; };
    }, m.later.map(([t, f]) => [t, f.toString()]));
    const r = await p.evaluate(([s, rate]) => __mvp.audioRender({seconds: s, sampleRate: rate}), [m.seconds, RATE]);
    if (m.later) await p.evaluate(() => __mvp._restoreSound?.());
    await p.evaluate(() => __mvp.input({KeyW: false, Space: false, ShiftLeft: false, Mouse0: false, Mouse2: false}));
    if (r.error) { report.moments.push({id: m.id, error: r.error}); failed++; continue; }
    await writeFile(join(outDir, `${m.id}.wav`), Buffer.from(r.wav, 'base64'));
    // What played: the loudest gain of each voice over the snapshots, the one-shots by name.
    const voices = {}, events = {}, lps = [];
    let surface = null, room = null, thrMax = 0;
    for (const s of r.snaps) {
      for (const v of s.voices) {
        voices[v.name] = Math.max(voices[v.name] ?? 0, v.gain);
        if (v.name === 'engine') thrMax = Math.max(thrMax, v.thr ?? 0);
        if (v.name === 'city') lps.push(v.lp);
      }
      for (const e of s.events) events[e.name] = (events[e.name] ?? new Set()).add(e.t);
      surface = s.surface ?? surface; room = s.room ?? room;
    }
    const ev = Object.fromEntries(Object.entries(events).map(([k, v]) => [k, v.size]));
    const fails = [];
    if (r.peak >= 0.9) fails.push(`peak ${r.peak} ≥ 0.9`);
    if (r.clip > 0) fails.push(`${r.clip} clipped samples`);
    if (r.nan > 0) fails.push(`${r.nan} NaN samples`);
    if (r.rms < 0.002 || r.rms > 0.3) fails.push(`RMS ${r.rms} outside 0.002–0.3`);
    if (r.errors.length) fails.push('step errors: ' + r.errors.slice(0, 2).join('; '));
    for (const v of m.voices ?? []) if (!voices[v]) fails.push(`no voice «${v}»`);
    for (const e of m.events ?? []) if (!ev[e]) fails.push(`no one-shot «${e}»`);
    if (m.any && !m.any.some((x) => voices[x] || ev[x])) fails.push(`none of ${m.any.join(', ')}`);
    if (m.surface && surface !== m.surface) fails.push(`surface ${surface}, want ${m.surface}`);
    if (m.thr && thrMax < m.thr) fails.push(`engine thrust ${thrMax} < ${m.thr}`);
    if (m.lpRise && !(lps.length > 1 && lps[lps.length - 1] > lps[0] * 1.3)) fails.push(`city not opening up in the lift (${lps[0]} → ${lps[lps.length - 1]})`);
    if (fails.length) failed++;
    const row = {id: m.id, ok: !fails.length, fails, peak: r.peak, rms: r.rms, rmsMax100ms: r.rmsMax100ms, clip: r.clip, nan: r.nan, dc: r.dc,
      voices: Object.fromEntries(Object.entries(voices).map(([k, v]) => [k, +v.toFixed(4)])), events: ev, surface, room,
      ...(lps.length ? {cityLp: [lps[0], lps[lps.length - 1]]} : {}), ...(thrMax ? {thrMax} : {}), ms: Date.now() - t0};
    report.moments.push(row);
    console.log(`${row.ok ? 'PASS' : 'FAIL'} ${m.id.padEnd(13)} peak ${r.peak.toFixed(3)} rms ${r.rms.toFixed(4)} max100ms ${r.rmsMax100ms.toFixed(3)} · ${Object.keys(voices).join(' ')} · ${Object.keys(ev).join(' ')}${fails.length ? '  ✗ ' + fails.join('; ') : ''}`);
  }
  // The live context starts after a gesture (here the autoplay flag stands in for it).
  report.live = await p.evaluate(async () => { const ok = __mvp.audioStart(); __mvp.advance(0.5); await new Promise((r) => setTimeout(r, 300)); const a = __mvp.audio(); return {ok, engine: a.engine, state: a.state}; });
  console.log('live context:', JSON.stringify(report.live));
  if (!report.live.ok) { failed++; console.log('FAIL live context did not start'); }
  for (const e of report.errors) console.log('page:', e);
  if (report.errors.length) failed++;
} finally {
  await browser.close();
  server.close();
}
await writeFile(join(outDir, 'audio.json'), JSON.stringify(report, null, 1));
console.log(failed ? `audio-check: ${failed} failed` : 'audio-check: PASS');
process.exit(failed ? 1 : 0);
