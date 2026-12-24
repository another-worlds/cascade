# Notes: the blueprint audit (Пробы к аудиту идеи «чертёж»)

Status: notes, 2026-12-24. The small probes behind [ПВ-058](../../2026-12-24-blueprint-audit.md).
They read data of other branches and change nothing. The condition of failure stands at the top
of each script and was written before the first run.

| Probe | What it asks | Data it reads |
| --- | --- | --- |
| [probe-1-carbine.mjs](probe-1-carbine.mjs) | Can a frame know a weapon by mass, length and volume alone? | `crates/cascade-core/data` of `claude/2026-12-23-gameplay` (`f3e017b2`) |
| [probe-2-ship.mjs](probe-2-ship.mjs) | Does a mark of the ship follow its drawing, or is it typed by hand? | `apps/mvp/blueprint` of `claude/2026-12-23-blueprint-world` (`d292a29b`) |
| [probe-2b-hall.mjs](probe-2b-hall.mjs) | Does the paint of the hall follow its plan? How many signs are read from one spot? | the same, with `apps/mvp/src` beside it |
| [probe-3-berths.mjs](probe-3-berths.mjs) | Does a queue tell the truth about a port? | numbers of the report on the main station (`c8cfcdc0`) |
| [probe-4-sky.mjs](probe-4-sky.mjs) | What if every car of the city became a ship? | the count of the city, `apps/mvp/blueprint/city` |
| [probe-5-cost.mjs](probe-5-cost.mjs) | What does it cost a city to report itself? | made up inside: 1.2 million things |

How to run, Node 22 or newer:

```sh
mkdir -p /tmp/bp /tmp/gp
git archive origin/claude/2026-12-23-blueprint-world apps/mvp/blueprint apps/mvp/src | tar -x -C /tmp/bp
git archive origin/claude/2026-12-23-gameplay crates/cascade-core/data | tar -x -C /tmp/gp
node probe-1-carbine.mjs /tmp/gp/crates/cascade-core/data
node probe-2-ship.mjs    /tmp/bp/apps/mvp/blueprint
node probe-2b-hall.mjs   /tmp/bp/apps/mvp/blueprint
node probe-3-berths.mjs
node probe-4-sky.mjs     /tmp/bp/apps/mvp/blueprint
node probe-5-cost.mjs
```

On Windows give the folders as `D:/…`, not `/tmp/…`. Each probe takes a few seconds.
