# 0090. Nothing is part of the player: the carbine and the multitool are things, and a length decides where a thing goes (Ничто не приварено к игроку: карабин и мультитул — вещи, а куда вещь помещается, решает её длина)

Date: 2026-12-24. Status: built in the gameplay build (branch
`claude/2026-12-23-gameplay`). Alex named the problem on 2026-12-23 and agreed to the
scheme of the mounts the same evening; the numbers are the agent's, he has not looked.

The core is `crates/cascade-core/src/mvp/region/person.rs`, the numbers are in
`mvp-region.json` (`things`), the page is `src/region/hands/tools.mjs`, `hands/pack.mjs`,
`hands/box.mjs` and `arms/bags.mjs`.

## Context

Alex played on 2026-12-23 and wrote: «исходный карабин и мультитул по-моему сварены с
системой инвентаря. Они не убираются из него. к примеру, их не смог забрать охранник
тюрьмы когда меня сажали» and «в инвентарь помещаются предметы больше его физических
размеров. Это проблема, так как с одной стороны оружие большое и не должно вмещаться, но
для геймплея должно».

Both were true. The multitool and the carbine of the first slice were modes of the page
(keys 1 and 2), older than the things; a second carbine could lie in the pack beside the
first one that nobody could take. And a pack asked only for litres: a rifle of 120 cm went
into a pack of 49 cm.

He agreed to the scheme and added to it: «да думаю это хорошо плюс еще: большие спец ящики
и спец рюкзаки для оружия; складную систему для некоторых оружий сделать. Приклад, ствол и
прочее; основную массу оружия придется собирать на мобильном микроверстаке так как
полностью оно не вместится».

What others do. Star Citizen counts a backpack's room by volume (a
[light one](https://starcitizen.tools/Light_backpack) up to 50 000 µSCU, «for short hikes
or scouting»), and its 5.0 test build lets light backpacks take rifles and shotguns again
([The Impound, December 2026](https://theimpound.com/es/blogs/star-citizen-news/star-citizen-alpha-5-0-patch-watch-combat-loot-ship-fabricators)):
a hard limit annoys when nothing around it helps. In Escape from Tarkov a folded stock
takes fewer cells of the bag ([LFCarry](https://lfcarry.com/guides/tarkov-gunsmith-part-10)),
and a real pack for a take-down rifle has a pocket for each half
([American Rifleman, 2017](https://www.americanrifleman.org/articles/2017/9/28/field-tested-copper-basin-next-generation-takedown-firearm-backpack));
these two were read only in search results. So the limit here comes together with four
ways round it: the mounts, the special bags, folding and taking apart.

## Decision

1. **Everything the player has is a thing with a place.** The first morning gives a
   carbine on the right mount and a multitool on the belt; both can be put down, thrown,
   given to a locker, sold, taken by a guard and taken back. `W.tool`, by which the beam
   and the carbine work, follows what the core says is in the hand and is never set by a
   key.
2. **Two long things on the back, one in the hand.** The mounts are beside the pack
   (`sling`, `sling2`), so the pack stays free. A pistol hangs at the hip, four small
   things on the belt.
3. **A thing has a length, a bag has a longest thing.** `cm` and `cap_cm` are whole
   centimetres and are checked by the core for the pack, a box, a locker, a drawer, a
   car's bed. Litres count as before. The refusal says the number and what helps: «Не
   войдёт по длине: 103 см. Рюкзак 32 л берёт до 56 см · сложите его».
4. **What is made for weapons takes them whole.** A weapon backpack instead of the
   ordinary one (up to 110 cm: a carbine or a shotgun, not a rifle), a case for two in
   both hands, a crate for five. They take weapons, cells, grenades, parts and tools and
   nothing else (`only`), so none of them is simply a better pack.
5. **Short enough by folding or by taking apart** (ADR 0091): a folded weapon is as long
   as `fold_cm`, goes into an ordinary pack and does not fire.
6. **Whoever is arrested holds nothing.** The hand opens by itself in the core, and the
   intake of the prison takes everything there is.
7. **Seen or not seen** is a consequence of the place: in the hand, on the mounts and at
   the hip a weapon is seen by people and cameras; in a bag, a case or a crate it is not,
   and a detector finds it (ADR 0094).

The keys stay: 1 takes the multitool from wherever it is worn and puts it back, 2 the long
weapon used last, again the other one, again free hands. With one in the hand and one on
each mount there is no place for the third, so 2 goes round the three, the one longest out
of the hand first. The tool in use comes up at once,
without the arm's long way: it is work, not a scene.

## Consequences

- A player can lose the multitool and the carbine. The debugger's starts give them back;
  a shop sells both.
- Key 1 and key 2 say what is missing instead of making it out of nothing.
- The hand, the mounts and the belt are one truth in the core, so the prison, a search, a
  detector, a shop and a body that is searched need no exception for «the first carbine».
- The weapon backpack opens as a long tray across the knees and needs a metre of free
  floor or table; in a tight place the page says so.
- A long weapon in a locker lies across its shelf in the picture, though a tall locker
  takes it: a rack inside the door is a next step.
