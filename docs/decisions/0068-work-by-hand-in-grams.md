# 0068. Work by hand: every gram comes from a face or a stock, and the gauge is on the machine (Ручная работа: каждый грамм взят из забоя или со склада, а прибор стоит на самой машине)

Date: 2026-12-23. Status: proposed by Claude inside the gameplay build (branch
`claude/2026-12-23-gameplay`), Alex has not read it.

The core is `crates/cascade-core/src/mvp/region/labour.rs` with `labour/drill.rs`,
`labour/melt.rs` and `labour/shop.rs`, every number is in `data/mvp-labour.json`,
the page is `apps/mvp/src/region/labour/`.

## Context

Alex asked for a part in every stage of the chain of production, for several ores,
for different work at different places, and for everything to be physical. The chain
itself already ran without the player (ADR 0060): machines turn whole units of one
good into another. The ship's mining laser had a formula of power and resistance
that players of the MVP already know.

## Decision

1. **A gram comes from a face or from a node's stock, and from nowhere else.** A
   chunk is a thing with its ore, grams, quality and origin. A shattered lump gives
   half of its grams, and the fact names the rest as dust. A stock counts whole
   units, so the grams that do not make one wait in a remainder of the node. Metal
   that misses the mould goes to the shop.
2. **The hand drill is the ship's laser in the hand.** The load on the bit is push ×
   pressure × (1 − hardness) − cooling, with the jerks of a brittle ore. A face has
   six lumps from the world's seed, each with its own hardness, purity and one crack.
   In the crack the rock is softer and gives up to 1.35 times as fast. What was
   drilled stays drilled when the hand leaves.
3. **No luck.** The quality is the purity of the rock, less what the heat took, plus
   what an even hand won. A careful hand needs about 10 to 16 seconds for a chunk,
   less in the crack. Above the green the lump gives 1.5 times as fast and loses 80
   points of 1000 a second, and at its bursting point it shatters. So a quick way
   exists and is worse.
4. **The page sends the hand, the core does the work.** About 15 times a second the
   page says where the bit points and how hard it is pressed. The core steps the rock
   at 0.02 s, and lets the trigger go after 0.35 s of silence. The page has no act
   that says "done".
5. **What must be read is on the tool or on the machine** (BODY-3): the needle on the
   drill, the dial of the scale, the curve of the melt, the marks of the press, the
   glass of the planter. The visor adds two lines at most.
6. **The player melts in his own small crucible.** It stands at the desk of each
   furnace, with two levers, a tilt and two moulds. The big furnace keeps working for
   the network. A quick melt turns 45 % of the ore into metal, a clean one 57 %.
7. **Work is paid by the piece, a norm adds to it.** A norm is a job of a node, taken
   at its board. The core counts it from the facts of the work, whichever chunk or
   part it was. All the money comes from the node's account.
8. **A vein is cut out of the place's own rock.** The picture of a face takes the
   points and the colours of the wall behind it, so it has no seam. It is cut in steps
   of a few milliseconds while the player walks up, with a material that was warmed
   before the first frame (ADR 0057).

## Consequences

- A new ore, norm or program of the press is a record in the data.
- A chunk is worth ten times its share of a bulk unit, and that is still little:
  about 3 credits for 9 kg of titanium ore. The norms are the larger part of the pay.
  Both numbers are in the data.
- Where no shelf of tools is near the faces (the icework, the outpost) two drills lie
  on a stand. They are laid out once in the life of a world. A drill that somebody
  carried away does not come back.
- The rock grows back behind the player: a taken lump returns after four minutes when
  nobody stands within 18 m.

## How it was checked

- Tests in `region/labour/tests.rs` and `labour/drill.rs`: grams are the same from the
  face to the stock and to the ingot, the sum of all payments is 0, a careful
  hand away from the crack needs 9 to 16.5 s on average in every ore, a careless one
  gets a worse chunk, and every place with faces has a drill within 25 m of one.
- `apps/mvp/tools/route-labour.mjs` does it with the keys and the mouse: four chunks,
  two ingots, one chunk on the scale, a careless hand, a norm, the stand, the forced
  work of the prison, the press and the planter. It fails when an act was out of reach
  (BODY-2), when the sum of money is not 0, or on an error of the page.
