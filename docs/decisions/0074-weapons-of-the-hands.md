# 0074. Weapons of the hands: a class is what the hands do, a shop is a real rack, a price forgets (Оружие в руках: класс — это работа рук, магазин — настоящая стойка, цена отходит)

Date: 2026-12-23. Status: proposed by Claude inside the gameplay build (branch
`claude/2026-12-23-gp2-arms`), Alex has not read it.

The core is `crates/cascade-core/src/mvp/region/arms.rs` with `arms/*.rs` and
`forge/range.rs`, the data are `data/mvp-arms.json` and the weapons of
`data/mvp-forge.json`, the page is `apps/mvp/src/region/arms/` and
`region/forge/targets.mjs`.

## Context

Alex asked for «несколько … оружия, модулей и прочего» and for fights on the
supply road. After ADR 0066 there were two weapons, both a single accurate bolt,
nobody sold them, what the bench made could not be sold, everybody on the road
fired the same carbine, and nothing could be thrown. The rules were there already:
a thing is its parts (ADR 0066), money and mass are whole and move between owners
(ADR 0003), the hand reaches 2.5 m (BODY-2).

## Decision

1. **A class is what the hands do, not only its numbers.** The shotgun throws a fan
   of nine needles and is worked by hand after every shot. The submachine gun fires
   while the button is held, climbs and heats; at full heat it is silent for 2.2 s.
   The rifle fires only charged, through a scope of ×6. All of them are records of
   slots and parts at the same bench, with the same formula of quality. The carbine
   and the pistol keep their place in between.
2. **No luck where a hand could learn.** The climb of a weapon is the same every
   time and goes back by itself, what the player pulls down himself counts. The fan
   is a fixed figure, only its turn differs. A shot of nine needles is one hit and
   one crime for each target.
3. **Every weapon keeps its own cell.** Two shotguns are two things with two
   charges. One spare battery fits all long weapons; a rifle's shot costs seven
   units of it, a submachine gun's one.
4. **What is thrown is a thing with a fuse.** Speed is how long the button was held,
   the core answers the arc, and the page draws the mark on the ground where it will
   lie. The fuse runs from the lever. Smoke is a body in the core: the squads, the
   gunmen of the outposts and the witnesses do not see through it, the player
   neither. Fragments hurt by distance and stop at a wall. The flash blinds whoever
   it sees, its owner too.
5. **A shop is a rack with things on it.** A weapon is taken into the hands and
   looked at for nothing, does not fire until it is paid for at the desk, and hangs
   back by a press or by itself. Carried out of the room it is a theft with a record.
   The armoury of «Кордон» asks for a name, the black market asks for more money and
   buys what was stolen.
6. **A price is material, work and quality, and it forgets.** A desk pays a share of
   that worth, 0.86 of it for every next piece of a kind, and one piece is forgotten
   in a quarter of an hour. The money comes from the node's account, the thing goes
   onto the rack or into the stock. No desk pays more than the cheapest rack asks, so
   nobody trades in a circle, and a weapon of one's own ingots brings more than the
   ingots.
7. **The fallen leave what they fired.** Raiders and soldiers carry five kinds of
   weapon, by shares in the data and the seed of the man, so a side can be told by
   its sound and its silhouette. The weapon lies where he fell with what is left in
   the cell. A raider's belongs to nobody. A soldier's is the garrison's: a soldier
   near it or a desk of the law's side knows the number.
8. **The targets stand at the distances that tell the weapons apart**: 8, 16 and
   28 m in the hall, 50, 100 and 150 m on the open ground behind it.

## Consequences

- A sixth weapon is a record in the data, one row in the table of the hands
  (`arms/held.mjs`), its parts' shapes and a sound.
- The mark of a throw is light on the ground from the glove, not a drawing over the
  view (BODY-3), and it is gone with the throw.
- At 1.62 m/s² a throw is long and flat: a grenade held for its full second flies
  over 40 m and may burst in the air. A weak throw still rolls for six or seven
  metres.
- Smoke hides from the guards of the prison and from those who chase out of it too:
  they have eyes of their own (`prison/guards.rs`, `prison/chase.rs`), both ask the
  same question.
- The launcher of the raiders cannot be taken: the hands have no launcher.
- One weapon goes on the sling; a second one lies in the pack if there is room.

## How it was checked

- `region/arms/tests.rs`: the fan at 8, 22 and 40 m, the rifle at 150 m, cells,
  heat, the rack, the desk and the theft, a death with an unpaid weapon, no profit
  from the rack to the desk, an own weapon against its metal, the arc, walls and
  smoke, the flash, the soldier's weapon. In all of them the sum of the accounts
  stays the same.
- `apps/mvp/tools/route-arms.mjs` does it with the keys and the gaze: builds a
  submachine gun, fires it in the hall and sells it; the rifle and the shotgun on
  both lanes; the armoury with a purchase and a theft; the black market; the three
  things to throw; a raid with smoke, a grenade and the weapon of a fallen raider.
  It fails when an act was out of reach (BODY-2), when the eyes jumped (WORLD-2) or
  when the sum of money is not 0.

## Sources

Looked up on 2026-12-23. The pages on VALORANT and on barrel attachments were read
whole, the others only as excerpts of a search. Nothing was taken from the games
themselves.

- Classes that differ by task and rhythm, and what a silencer trades:
  [VALORANT, how the arsenal was built](https://playvalorant.com/en-gb/news/dev/how-the-valorant-arsenal-was-built/).
- A class is held by recoil, rate, reload, range and mobility, and a pump is worked
  after every shot: [Game Developer, FPS arsenal](https://gamedeveloper.com/design/something-you-may-want-to-know-about-fps-v---fps-arsenal).
- Slots and sizes of attachments, a cost for every barrel attachment:
  [Star Citizen wiki, weapon attachments](https://starcitizen.tools/Weapon_attachments),
  [barrel attachment](https://starcitizen.tools/Barrel_attachment).
- What a dead man wore lies where he fell:
  [Star Citizen, Alpha 3.15](https://robertsspaceindustries.com/en/comm-link/transmission/18338-Deadly-Consequences-Alpha-315).
