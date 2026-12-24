// The stories on the page: the core keeps the steps (region/story.rs), the
// wristband lists them; here are the voice in the helmet (what somebody says
// when a step begins, as one line of the visor on a free line), the small
// sound of a step done, and the debugger's starts of the five stories.
import {out, tone, beep, burst} from '../audio/shots.mjs';
import {SHOTS} from '../audio/shots.mjs';

Object.assign(SHOTS, {
  /** The wristband buzzes and chirps: somebody writes. */
  message(E, t, o) {
    const d = out(E, t, o);
    for (const k of [0, 0.11]) { tone(E, d, t + k, 'square', 58, 54, 0.07, 0.05, 0.004); }
    beep(E, d, t + 0.02, 1175, 0.05, 0.05); beep(E, d, t + 0.13, 1568, 0.09, 0.05);
  },
  /** A step is done: two warm notes. */
  stepDone(E, t, o) {
    const d = out(E, t, o);
    beep(E, d, t, 784, 0.10, 0.07, 'triangle'); beep(E, d, t + 0.10, 1175, 0.20, 0.07, 'triangle');
  },
  /** A whole story is done: a rising chord. */
  storyDone(E, t, o) {
    const d = out(E, t, {...o, wet: 0.35});
    [523.3, 659.3, 784, 1046.5].forEach((f, i) => { tone(E, d, t + 0.09 * i, 'triangle', f, f, 1.1 - 0.12 * i, 0.075, 0.012); tone(E, d, t + 0.09 * i, 'sine', f / 2, f / 2, 0.9, 0.04, 0.02); });
    burst(E, d, t + 0.27, 'white', 'highpass', 5200, 7400, 0.7, 0.5, 0.02, 0.05);
  },
});

/** Seconds a line needs to be read. */
const readTime = (t) => Math.min(9, 2.2 + t.length * 0.052);

export function createStory(R) {
  const {g} = R;
  const queue = []; // {a, b, s, t, wait, story}
  let now = null, lastT = -1;
  const def = (id) => R.st.story?.list?.find((s) => s.id === id) ?? null;

  function say(a, b, s, o = {}) {
    // A shout does not wait for what was said before it.
    if (o.now) { for (let i = queue.length - 1; i >= 0; i--) if (!queue[i].now) queue.splice(i, 1); if (now && !now.now) now = null; }
    // Who stands by says what is true now: her older words go.
    if (o.voice) { for (let i = queue.length - 1; i >= 0; i--) if (queue[i].voice) queue.splice(i, 1); if (now?.voice) now = null; }
    queue.push({a, b, s, t: 0, wait: 0, ...o}); if (queue.length > 6) queue.shift();
  }

  function fact(f) {
    const d = f.data ?? {};
    if (f.kind === 'message') {
      R.sfx('message', {gain: 0.55});
      say(d.who ? `${d.who}:` : 'Браслет:', d.text, readTime(`${d.who}${d.text}`), d.now ? {now: true, voice: !!d.voice} : {});
    } else if (f.kind === 'story_step') {
      R.refresh();
      const s = def(d.story), i = s?.steps.findIndex((x) => x.id === d.step) ?? -1, st = s?.steps[i];
      if (!st || s.status !== 'active') return;
      const next = s.steps.find((x) => x.now);
      // Several steps at once (what was done early counts): one line for all of them.
      for (let k = queue.length - 1; k >= 0; k--) if (queue[k].step && queue[k].story === d.story) queue.splice(k, 1);
      say(`Сделано: ${lower(st.text)}`, next ? `Дальше: ${lower(next.text)}` : '', 4.2, {story: d.story, step: true});
      R.sfx('stepDone', {gain: 0.6});
    } else if (f.kind === 'story' && d.status === 'done') {
      const s = def(d.story);
      for (let k = queue.length - 1; k >= 0; k--) if (queue[k].step && queue[k].story === d.story) queue.splice(k, 1);
      say(`«${s?.title ?? 'История'}»: выполнено`, reward(s), 6, {story: d.story});
      R.sfx('storyDone', {gain: 0.7});
    } else if (f.kind === 'story' && d.status === 'active') {
      R.refresh();
      const s = def(d.story), first = s?.steps.find((x) => x.now);
      // One may wake up in a story whose job still waits on a board.
      if (s?.asks) say(`«${s.title}»`, first ? `Сначала: ${lower(first.text)}` : '', 5, {story: d.story});
      else if (s?.boards?.length) say(`Наряд взят: «${s.title}»`, 'Tab — браслет: шаги, карта и дорога', 4.5, {story: d.story});
      R.sfx('stepDone', {gain: 0.5});
    }
  }
  const lower = (t) => (/^[А-ЯЁ][а-яё]/.test(t) && !/^(Каторга)/.test(t) ? t[0].toLowerCase() + t.slice(1) : t);
  function reward(s) {
    const c = s?.reward?.credits ?? (typeof s?.reward === 'number' ? s.reward : 0), rep = s?.reward?.rep ?? {};
    const orgs = Object.entries(rep).filter(([, n]) => n > 0).map(([o]) => `«${R.data.orgs?.[o]?.short ?? R.data.orgs?.[o]?.name ?? o}»`);
    return [c > 0 ? `+${c} кр` : '', orgs.length ? `вас запомнили: ${orgs.join(', ')}` : ''].filter(Boolean).join(' · ');
  }

  return {
    fact,
    /**
     * The visor's line of news: only when `free`, its time runs only while it
     * is seen. A voice near by (`voice`) is heard also while the hands are at a
     * thing: it takes the first line, the key of the hands keeps the second
     * (game/play.mjs). It waits for a refusal to be read.
     */
    line(quiet) {
      const dt = lastT < 0 || g.t < lastT ? 0 : Math.min(0.2, g.t - lastT);
      lastT = g.t;
      if (!now) now = queue.shift() ?? null;
      if (!now) return null;
      const free = quiet || (now.voice && !(g.toast && g.t < g.toast.until));
      if (!free) { now.wait += dt; if (now.wait > (now.voice ? 40 : 12)) now = null; return null; }
      now.t += dt;
      if (now.t > now.s) { now = null; return null; }
      return now;
    },
    /** The debugger's own list of the stories: parts may give better starts under the same id. */
    jumps() {
      const mine = [
        {id: 'story-water', label: 'Сухой кран: с койки в общежитии', scenario: 'story_water', stage: 'start', at: {lie: ['hostel', 'hostel_bed_1']}},
        {id: 'story-forge', label: 'Из камня в ствол: доска лагеря', scenario: 'story_forge', stage: 'start', at: {place: 'camp', terminal: 'camp_jobs'}},
        {id: 'story-convoy', label: 'Конвой: доска заставы', scenario: 'story_convoy', stage: 'start', at: {place: 'garrison', terminal: 'garrison_jobs'}},
        {id: 'story-prison', label: 'Тишина: с нарушения', scenario: 'story_prison', stage: 'start', at: {place: 'settlement', spot: 'gate'}},
        {id: 'story-shift', label: 'Смена на Перевале: доска нарядов', scenario: 'story_shift', stage: 'start', at: {place: 'hub', terminal: 'hub_jobs'}},
      ];
      const have = new Set(R.parts.filter((p) => p && p !== R.story).flatMap((p) => (typeof p.jumps === 'function' ? p.jumps() : p.jumps) ?? []).map((j) => j.id));
      return mine.filter((j) => !have.has(j.id)).map((j) => ({group: 'stories', ...j}));
    },
  };
}
