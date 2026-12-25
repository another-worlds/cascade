# 0114. One thing goes round the workshop (Одна вещь идёт по кругу цеха «Север»)

Date: 2026-12-26. Status: built by Claude in the gameplay branch, Alex has not looked. Alex: «переделать цеха, сгруппировав станки. И увеличив их
интересность, интерактивность и красоту».

After the drawing of the art session: [docs/design/workshop-sever](https://github.com/another-worlds/cascade/tree/claude/2026-12-25-samples-by-demand/docs/design/workshop-sever). Its main sample is the
[assembly hall of the Pioneer](https://starcitizen.tools/File:Pioneer_Assembly_Line_Concept.jpg), Cloud Imperium Games: the thing hangs over the people, each place has its own light, from above one sees what follows what.

The core: `crates/cascade-core/src/mvp/region/sever.rs`, `labour/shop.rs`. The page: `apps/mvp/src/region/sever.mjs`, `sever-chain.mjs`, `labour/press.mjs`. The place: `apps/mvp/tools/region/works.mjs`.

## Decision

1. **The machines stand by the work they do**, eleven groups, the floor has their colours. The five robot arms that did nothing and the two belts are gone; the big bench, the test stand of the fitters and the walls are where they were.
2. **A hub goes round on a chain of 73 hooks**, 117 metres, and looks as the last machine left it: a black end of bar, white hot, a red ring, a black one, turned, drilled, with a blue rim, with copper, with its petals. The stand spins it, its dial
   is read across the hall.
3. **A mistake at the first press is seen at the end.** The press has a fourth die, «Ступица»: it says nothing. How far aside the blank was laid goes with the thing to the stand. Up to six millimetres the lathe takes it off; above that there is a
   black patch inside after the lathe, a grey arc after the hardening, nothing after the copper has covered it, and the needle beats at the stand. The player's hub has a yellow tag. A good one is paid there, nine credits; a bad one is metal again, its grams are kept all the way.
4. **Nothing is kept for the hooks that nobody touches.** The number of a hook, the time and the seed say where it is and how it was laid; one in fourteen is bad. Only what the player hung is a fact (ADR 0004).
5. **A hook in ten seconds, for the demo.** On the drawing it is 35: from the press to the stand one would wait half an hour, now seven and a half minutes.
6. The master's deck is a step high, not sixty centimetres: one walks over it.

## What was weighed

| Option | Why not |
| --- | --- |
| The press says at once, as with the other three dies | then nobody has a reason to look at the lathe or to wait at the stand |
| The hubs as things of the world, each kept | 73 things that nobody has touched |

## Consequences

- The robot (`route-labour --only=press`) lays one hub 8.5 mm aside and one straight and waits at the stand for both.
- Not done: a lathe for the hands, taking one's hub off its hook at the lathe when the chip breaks, more people at the machines (three are there, the drawing has nineteen), chips and oil on the floor, the traces of where machines stood.
