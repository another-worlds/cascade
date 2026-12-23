# 0091. A long weapon is its joints and its units: what folds is folded by hand, the rest goes together on a case that is a bench (Длинное оружие — это его шарниры и узлы: что складывается, складывают руками, остальное собирают на чемодане-верстаке)

Date: 2026-12-24. Status: built inside the gameplay build (branch
`claude/2026-12-23-gp3-gunkit`). The three ways to carry what is too long are Alex's
words of 2026-12-23; how they work is the agent's proposal, he has not looked.

The core is `crates/cascade-core/src/mvp/region/gunkit.rs`, the numbers are in
`data/mvp-gunkit.json`, the page is `apps/mvp/src/region/gunkit.mjs` with `gunkit/*`.

## Context

A pack takes nothing longer than 56 cm (ADR 0090), and no weapon but the pistol is that
short. Alex: «складную систему для некоторых оружий сделать. Приклад, ствол и прочее» and
«основную массу оружия придется собирать на мобильном микроверстаке так как полностью оно
не вместится». A weapon already was a record of parts with quality (ADR 0066, 0082), but
the only bench stood in the works, and there it was made, not carried.

How real ones do it. Two kinds of short stock are common: one swings on a hinge to the
side, one slides in, and only a design without a spring tube in the stock can fold
([patent 8245429](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/8245429),
[Shooting Illustrated](https://shootingillustrated.com/content/rifles-folding-stocks-are-on-the-rise)).
A stock on two rails shuts and opens with a click
([The Firearm Blog](https://thefirearmblog.com/blog/tfb-review-magpul-sl-mp5stock-44816434)).
A carbine that folds in the middle becomes half as long, its latch is at the front sight
and it cannot fire like that ([SUB-2000](https://en.wikipedia.org/wiki/KelTec_SUB-2000)).
What cannot fold comes apart into two or three pieces: an AR-7 goes from 35 inches to 16
([take-down guns](https://en.wikipedia.org/wiki/Takedown_gun)), a small rifle opens by a
lever, an eighth of a turn and a pull, and goes back with a push and a turn until it
locks ([American Rifleman](https://www.americanrifleman.org/content/ruger-10-22-takedown)),
a pump shotgun parts into the stock with the action and the barrel
([Mossberg 500](https://www.americanrifleman.org/content/the-mossberg-model-500-history-disassembly)).
A gunsmith away from his shop takes a flat case with a cradle and two clamps
([a compact vise](https://gunmagwarehouse.com/tipton-compact-range-vise.html)).

What games do. In Escape from Tarkov a folded stock takes fewer cells of the bag, and the
fold is a line of a menu ([wiki](https://escapefromtarkov.fandom.com/wiki/FN_SCAR_folding_polymer_stock)).
In Star Citizen the volume of the bag decides and a weapon never changes its shape
([backpacks](https://starcitizen.tools/Light_backpack)). Neither has the hands do it.

## Decision

1. **A length is a sum of parts.** Every body says where its front and its back end are,
   every barrel how far it reaches; the length of a weapon, whole, folded or in parts,
   comes out of what is on it, in whole centimetres. The drawing is made of the same
   parts, so the number, the picture and what the pack takes are one thing: the carbine
   103 cm, the shotgun 108, the submachine gun 75, the rifle 120. A long barrel or a
   silencer makes a folded carbine too long for the pack, and the page says so.
2. **Two weapons fold, each by its own joint.** The carbine pushes its butt in and swings
   its front half back about a hinge under the coil: 48 cm. The submachine gun lays its
   brace along the side and slides the barrel back through the coil: 51 cm. The pistol is
   short as it is. A carbine with a heavy body, a shotgun and a rifle do not fold.
3. **Folding is an act of the hands that takes a second and a half.** F with the weapon in
   the hand; each joint moves by itself and ends with its own click. Halfway it does not
   fire, and whoever lets go of it keeps it as it was. A folded one does not fire: the
   trigger unfolds it first, and so does the key that draws it for use. This second and a
   half is the price of carrying it hidden.
4. **Everything else comes apart only on a bench.** Units are the slots of the big bench
   (the cell, the barrel, what is on the muzzle, the coil, the sight) and the butt, which
   is a piece of the body with a mass and a length of its own. Each unit off the weapon is
   a thing in the hand with its quality, its owner and its grams. What is left is the same
   weapon, the same number, shorter: a rifle without its butt, coil and barrel is 42 cm.
5. **The micro-bench is a thing**: a flat hard case 48 × 32 × 14 cm, 5.6 kg, 21 litres,
   180 credits. It is put on the ground, on a table or on a crate and unfolds where it
   stands: the lid, two clamps, a lamp, a screen. With a rifle in parts it takes 30 of the
   32 litres of the pack: that is the whole price of a rifle in a backpack.
6. **At the case it is the hand, the gaze and E.** The dot chooses the real unit or its
   empty place, E is held while the hand works, and every unit goes the only way its joint
   lets it: the barrel in and a turn, the coil pressed until it clicks, the butt in and
   swung to its latch. Let go too early the hand puts the unit back. The screen in the lid
   says one next step, the same that the visor and the test bot ask for
   (`bench.next()`).
7. **Order is the reason of the machine, not of a list.** The coil comes out only without
   the cell, for it is live; the barrel holds in the coil, the muzzle piece on the barrel.
8. **A weapon that was apart is checked before it is taken.** Three lamps, 1.2 seconds, a
   current through the coil. Without the check it stays in the clamps, so nobody finds out
   in a fight that a unit is missing.
9. **Units of different weapons of one kind fit each other**, as at the big bench: the
   numbers of the weapon follow its parts at once. A unit that was stolen stays stolen in
   another weapon, whichever bench put it there.
10. **Nothing is made and nothing is lost.** A unit off, a unit on, a check and a fold
    keep the sum of the grams, the qualities and the owners; there is no fee and no wear.
    What is left in a cell goes with the cell, at the big bench too: a full one out of a
    found rifle loads one's own, and taking it off and on charges nothing. A cell from a
    shelf comes empty of charge: the weapon keeps what it had.

## Consequences

- The micro-bench knows clamps, units and a check, not «weapons only»: a tool that mends
  finely may ask for an open one within reach (`kit_bench`) later. Nothing of that is built.
- A weapon in parts lies in the pack as four or five things. The wristband shows them as
  they are; nothing hides them under one name.
- A weapon has one drawing: its parts. The carbine of the start had a model of its own in
  the hands and another on the ground; now the factory's parts are drawn in both, so it
  folds as what it is (`forge/gun.mjs`). Its old model gives only the arms. Its counter is
  a leaf on a pin: open toward the eyes when the weapon is up, shut in its seat otherwise.
- `World::thing_cm` and `thing_vol` ask this part for weapons. A new weapon needs its
  bodies, coils and barrels in `mvp-gunkit.json`; without them it is as long as its kind
  says and does not come apart.
- The lamp of the case is the one light that shots use. While a shot goes off the lamp is
  dark for it: a second light would cost every surface of the world (ADR 0057).
- A body in the clamps keeps its owner. The micro-bench cannot be carried while it is
  open and cannot be shut while a weapon is in it.

## How it was checked

- `region/gunkit/tests.rs`: grams, qualities, owners and numbers before and after taking
  apart and putting together; every length against the data of the things; no shot while
  folding, folded, in parts or unchecked; the order of the units; a stolen barrel that
  stays stolen at both benches; two rifles that swap their coils and their cells with what
  is left in them; units of other weapons that do not fit; the case that is not shut over a
  weapon.
- `apps/mvp/tools/route-gunkit.mjs` does it with the keys and the gaze: the case out of the
  pack, the rifle into the clamps, apart, into the pack, thirty metres on together again,
  checked and fired; both folding weapons folded, put into the pack, drawn and fired. It
  fails when an act was out of reach (BODY-2), when the eyes jumped (WORLD-2), when a gram
  or a number differs.

## Sources

Looked up on 2026-12-23. The page on take-down guns was read whole, the others as excerpts
of a search. Nothing was taken from the games themselves.

- Folding against sliding stocks: [patent 8245429](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/8245429),
  [patent 12601559](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/12601559),
  [Shooting Illustrated](https://shootingillustrated.com/content/rifles-folding-stocks-are-on-the-rise).
- Two rails and a click: [The Firearm Blog](https://thefirearmblog.com/blog/tfb-review-magpul-sl-mp5stock-44816434),
  [a telescopic stock](https://www.silencershop.com/b-t-mp5-telescopic-stock.html).
- Folding in the middle and into a box: [SUB-2000](https://en.wikipedia.org/wiki/KelTec_SUB-2000),
  [its review](https://www.americanrifleman.org/content/the-kel-tec-sub-2000-9-mm-carbine/),
  [FMG-9](https://en.wikipedia.org/wiki/Magpul_FMG-9).
- Taking apart: [take-down guns](https://en.wikipedia.org/wiki/Takedown_gun),
  [a lever, a turn and a pull](https://www.americanrifleman.org/content/ruger-10-22-takedown),
  [a second review](https://www.shootingtimes.com/editorial/ruger-1022-takedown-review/99712),
  [the pump shotgun](https://www.americanrifleman.org/content/the-mossberg-model-500-history-disassembly),
  [a long rifle in a backpack](https://www.recoilweb.com/preview-nemesis-take-down-23041.html).
- A bench in a case: [a compact vise](https://gunmagwarehouse.com/tipton-compact-range-vise.html),
  [maintenance centres](https://brownells.com/tools-cleaning/gun-cleaning/gun-cleaning-cradles/maintenance-and-cleaning-centers-for-rifles/).
- Games: [a folding stock in Escape from Tarkov](https://escapefromtarkov.fandom.com/wiki/FN_SCAR_folding_polymer_stock),
  [its stocks](https://tarkovballistics.blogspot.com/2020/09/stocks.html),
  [PC Gamer on its bag](https://www.pcgamer.com/escape-from-tarkov-is-a-compelling-game-about-gear-and-how-we-store-it),
  [a light backpack in Star Citizen](https://starcitizen.tools/Light_backpack). Whether a
  folded weapon fires there, and how long unfolding takes, was not found.
