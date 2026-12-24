// What fills the context of Claude Code sessions, from their local logs. Read-only;
// it prints numbers and file names, never the text of a conversation. The trial of the
// reading rules (docs/tasks/2026-12-24-reading-trial.md) is measured with it, before and after.
//
//   node scripts/context-report.mjs <from> <to> <session.jsonl> [more.jsonl ...]
//
// <from> and <to> are UTC times such as 2026-12-24T01:21Z. The logs lie in the folder
// .claude/projects/<project>/ of the home folder. A cycle is the stretch between two
// automatic compactions, or from the start of a session to its end.
// Tokens of a step are shared between its tool results by their length, so the split
// by kind is approximate; the size of the context is exact.
import { createReadStream } from 'node:fs';
import { createInterface } from 'node:readline';

const [from, to, ...logs] = process.argv.slice(2);
if (!logs.length) throw new Error('usage: context-report.mjs <from> <to> <session.jsonl> ...');
const [T0, T1] = [Date.parse(from), Date.parse(to)];
const FIRST = 5 * 60e3; // the first minutes of a cycle
const PAUSE = 5 * 60e3; // a longer gap is waiting for a person or a build, not work
const BIG = 10e3; // tokens one step may bring in

const kindOf = (f) => (/tool-results|\.txt$|\.log$/.test(f) ? 'saved outputs' : /\.md$/.test(f) ? 'documents' : /\.json$/.test(f) ? 'data' : 'code');
const MUST = { vision: /docs[\\/]vision\.md$/, body: /rules[\\/]body\.md$/, world: /rules[\\/]world\.md$/ };

// The files a tool call reads: Read, or cat / sed -n / head / tail in a shell command.
function filesOf(call) {
  if (call.name === 'Read') return { files: [String(call.input.file_path ?? '')], whole: !call.input.limit };
  if (!/^(Bash|PowerShell)$/.test(call.name)) return { files: [], whole: false };
  const files = [];
  let whole = false;
  for (const part of String(call.input.command ?? '').split(/&&|;|\n|\|/)) {
    const words = part.trim();
    if (!/^(cat|sed -n|head|tail|Get-Content)\b/.test(words) || /<<|>/.test(words)) continue;
    if (/^cat\b/.test(words)) whole = true;
    for (const w of words.split(/\s+/).slice(1)) {
      const f = w.replace(/^["']|["']$/g, '');
      if (/\.(md|mjs|rs|js|html|ts|json|txt|log|css|py|toml)$/.test(f)) files.push(f);
    }
  }
  return { files, whole };
}

const cycles = [];
const kinds = {};
const reads = { whole: 0, part: 0, savedTimes: 0, bigSteps: 0, bigTokens: 0 };
const add = (kind, field, n) => ((kinds[kind] ??= { all: 0, first: 0, again: 0 })[field] += n);

for (const log of logs) {
  const calls = {};
  const before = new Set(); // files this session opened in an earlier cycle
  let c = null;
  let last = null;
  let lastId = null;
  let lastOut = 0;
  let pending = [];
  const close = (how) => {
    if (c) {
      cycles.push({ ...c, how });
      for (const f of c.files) before.add(f);
    }
    c = null;
    last = null;
    pending = [];
  };
  for await (const line of createInterface({ input: createReadStream(log), crlfDelay: Infinity })) {
    let j;
    try {
      j = JSON.parse(line);
    } catch {
      continue;
    }
    const t = Date.parse(j.timestamp ?? '');
    if (j.isSidechain || !(t >= T0 && t <= T1)) continue;
    if (j.type === 'system' && j.subtype === 'compact_boundary') {
      close('compaction');
      continue;
    }
    const content = Array.isArray(j.message?.content) ? j.message.content : [];
    if (j.type === 'assistant' && j.message?.usage) {
      for (const b of content) if (b.type === 'tool_use') calls[b.id] = { name: b.name, input: b.input ?? {} };
      const u = j.message.usage;
      const size = (u.input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0);
      if (size && j.message.id !== lastId) {
        c ??= { t0: t, t1: t, start: size, first: size, top: size, active: 0, files: new Set() };
        c.active += Math.min(t - c.t1, PAUSE);
        c.t1 = t;
        c.top = Math.max(c.top, size);
        const early = t - c.t0 <= FIRST;
        if (early) c.first = size;
        if (last != null) {
          const grew = Math.max(0, size - last - lastOut);
          if (pending.length && grew > BIG) {
            reads.bigSteps += 1;
            reads.bigTokens += grew;
          }
          const length = pending.reduce((a, p) => a + p.length, 0) || 1;
          for (const p of pending) {
            for (const f of p.files) {
              const n = (grew * p.length) / length / p.files.length;
              const kind = kindOf(f);
              add(kind, 'all', n);
              if (early) add(kind, 'first', n);
              if (before.has(f)) add(kind, 'again', n);
              if (/tool-results/.test(f)) reads.savedTimes += 1;
              reads[p.whole ? 'whole' : 'part'] += n;
              c.files.add(f);
            }
          }
        }
        last = size;
        lastId = j.message.id;
        pending = [];
      }
      lastOut = u.output_tokens ?? 0;
    }
    if (j.type === 'user') {
      for (const b of content) {
        if (b.type !== 'tool_result') continue;
        const parts = typeof b.content === 'string' ? [{ type: 'text', text: b.content }] : (b.content ?? []);
        const picture = parts.some((x) => x.type === 'image');
        const length = parts.reduce((a, x) => a + (x.type === 'image' ? 6000 : (x.text ?? '').length), 0);
        const call = calls[b.tool_use_id];
        const read = call && !(picture && call.name === 'Read') ? filesOf(call) : { files: [], whole: false };
        pending.push({ length, ...read });
      }
    }
  }
  close('end');
}

const k = (n) => `${Math.round(n / 1000)}k`;
const median = (a) => (a.length ? [...a].sort((x, y) => x - y)[a.length >> 1] : 0);
const full = cycles.filter((c) => c.how === 'compaction');
const hours = cycles.reduce((a, c) => a + c.active, 0) / 36e5;
console.log(`cycles ${cycles.length}, ended by a compaction ${full.length}; work ${hours.toFixed(1)} h, a compaction every ${full.length ? Math.round((hours * 60) / full.length) : '-'} min of work`);
console.log(`context grew by ${k(cycles.reduce((a, c) => a + c.top - c.start, 0) / hours)} an hour of work (comparable when the window of the compaction differs)`);
console.log(`context at the start of a cycle, median ${k(median(cycles.map((c) => c.start)))}`);
console.log(`growth in the first 5 min, median ${k(median(cycles.map((c) => c.first - c.start)))}`);
console.log(`length of a cycle that ended by a compaction, median ${Math.round(median(full.map((c) => c.t1 - c.t0)) / 6e4)} min, of work ${Math.round(median(full.map((c) => c.active)) / 6e4)} min`);
for (const [name, n] of Object.entries(kinds)) console.log(`${name.padEnd(14)} read ${k(n.all)}, in the first 5 min ${k(n.first)}, in files opened in an earlier cycle ${k(n.again)}`);
console.log(`whole files ${k(reads.whole)}, parts ${k(reads.part)}; saved outputs opened ${reads.savedTimes} times`);
console.log(`steps over ${k(BIG)}: ${reads.bigSteps}, together ${k(reads.bigTokens)}`);
for (const [name, re] of Object.entries(MUST)) console.log(`${name} opened in ${cycles.filter((c) => [...c.files].some((f) => re.test(f))).length} of ${cycles.length} cycles`);
