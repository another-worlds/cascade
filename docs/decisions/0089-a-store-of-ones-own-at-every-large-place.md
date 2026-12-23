# 0089. A store of one's own at every large place: a hatch, a belt to the vault, and a post that really travels (Личные хранилища: люк, конвейер под полом и почта, которая едет по-настоящему)

Date: 2026-12-24. Status: proposed by Claude inside the gameplay build (branch
`claude/2026-12-23-gp3-stores`), Alex has not read it.

The core is `crates/cascade-core/src/mvp/region/store.rs`. The numbers and the hatches of
the city, the two stations and the moon town are in `data/mvp-stores.json`, those of the
district are spots `store` of its places (`apps/mvp/tools/region/*.mjs`). The page is
`apps/mvp/src/region/stores.mjs` with `stores/cabinet.mjs` and `stores/screen.mjs`, the bot
`apps/mvp/tools/route-stores.mjs`.

## Context

Alex played on 2026-12-23 and wrote: «Нету инвентарей локации доступных через терминалы как
в star citizen, только магазины. соедини их конвеерами подземными или нет но чтобы были.»
What one did not want to carry could be sold, left in a locker of one room or dropped.

How others do it:

- **Star Citizen** replaced its old local inventory in 3.24. Item bank kiosks stand «in
  various places in all landing zones and space stations», there one can «store, retrieve,
  and equip» what a person wears, bulk goes by a freight elevator with a kiosk of its own,
  and the invisible holds of the vehicles are gone
  ([Alpha 3.24](https://starcitizen.tools/Update%3AStar_Citizen_Alpha_3.24.0)). The window
  of 4.7 has two panels, a search, sorting by size and by name; two players cannot open the
  same inventory at once ([4.7](https://starcitizen.tools/4.7)). What is stored belongs to
  its place: a death elsewhere «does not destroy the equipment you left safely at the
  landing zone», and a part on the far side of the system «cannot be fitted simply because
  it belongs to the same account»; players look in the wrong place, or think that a box
  left in the hangar was stored
  ([The Impound, state of October 2026](https://theimpound.com/blogs/guides/star-citizen-inventory-and-personal-hangars-finding-storing-and-recovering-gear)).
  We found neither a limit of volume nor a service that carries one's things to another
  place: one flies them over.
- **Elite Dangerous** has that service for ship modules: storing is free, a transfer costs a
  fee and time by the distance, up to days
  ([wiki](https://elite-dangerous.fandom.com/wiki/Outfitting), seen in a search extract only).
- **Death Stranding** gives a private locker at every friendly place with a terminal, and
  «each location has a unique Private Locker»
  ([gamepressure](https://gamepressure.com/death-stranding/where-to-store-unnecessary-equipment/z5cc96)).
- **EVE Online** never destroys what lies in a station that is lost: it comes back for 0.5 %
  of its worth within the system, for 15 % and after 20 days elsewhere
  ([EVE University](https://wiki.eveuniversity.org/Asset_Safety)).
- **Real machines.** A vertical lift module brings a tray to its opening in less than half a
  minute ([Modula](https://modula.us/storage-solutions/vertical-lift-modules/)); a red light
  says wait, a green one take
  ([Kardex's lights](https://www.refrigeratedfrozenfood.com/articles/95911-access-ready-lights-for-vertical-lift-module)).
  A parcel tower measures what is laid in and gives it out again in about 12 seconds
  ([Cleveron 401](https://www.materialhandling247.com/product/cleveron_401_pickup_tower)).

So we take from Star Citizen that a store belongs to its place and survives a death; from
Elite that a machine carries for money and time; from the real towers the hatch, its size
and its lamp. We do not take a window with two lists: here the hand lays the thing in.

## Decision

1. **One store a place, reached from every hatch of it.** Nine stores: the city, the orbital
   station, the belt station, «Купол», and in the district «Перевал», the works, the
   garrison, the farm and the camp. The city has three hatches: in the hangars А1 and А2 and
   in the dwelling block. What goes in beside the ship comes out beside the bed: that is what
   the conveyor is for.
2. **Everything is physical, both ways.** The hand lays the thing on the rollers, the glass
   door shuts, the bed goes down to the belt with it. What is asked for at the screen comes
   by the same belt: the vault finds it, the capsule speeds up and brakes over the metres
   between hatch and vault (`way`), 5 to 10 seconds in all. It lies there until a hand takes
   it. Up to eight things wait in a queue and come one after another. What nobody takes for
   90 seconds, with nobody near, goes back.
3. **It costs nothing and has two limits, both seen at the hatch.** A cubic metre, and 150 cm
   for the longest side: a rifle of 136 cm goes in whole, a hand box and a module as well. A
   soft bag counts with what is in it, a hard box only itself. The refusal gives the number:
   «длина 160 см, а люк берёт до 150 см». More room for money is left for later.
4. **A thing in a store is a thing like any other**, with its place `TLoc::Store {place}`, so
   at every moment it is in exactly one place and can be neither lost nor doubled. A bag goes
   in with all that is in it and can be unpacked by the vault. A death and an arrest touch
   only what is carried. Food keeps in the cold. What a shop has not been paid for does not
   go in.
5. **The post travels for real.** A thing sent from one store to another boards the next
   truck of the network that leaves that way (`net.rs`) or the next boat between the ports
   (`lanes.rs`), over the port of «Купол» when it must go from the district to the sky. If
   nothing leaves within 60 seconds (45 for a boat), the post's own van or boat goes: on a
   quiet road a parcel would else wait for minutes. A wreck or a robbery makes a parcel late
   by three minutes and never loses it: the post is insured.
6. **The price is told before and is in whole credits.** 3 and one a kilometre by road, 20
   and three a minute by boat, 0.4 a litre; a thing that joins a parcel which still waits
   pays only its litres. The road's money goes to the distribution centre that runs the
   trucks, the boats' to the wide world. The time is the longest it can take, «до 4 мин»: it
   often comes sooner. From «Перевал» a medpen costs 6 credits to «Купол» (4 minutes) and 38
   to the city (9 minutes).
7. **One press for the everyday case.** A card on the screen is «выдать»; its arrow opens the
   thing, with the places it can go to, the nearest first. «При себе» shows what the player
   carries, one press and the hand lays it in. «Другие» shows what lies elsewhere and has it
   sent here. «В пути» shows who carries a thing and the time left. Weight, litres, charge,
   water and quality stand on the card; kinds are the filter, since there is nothing to type
   on.
8. **One look everywhere**: a pale cabinet of 1.6 by 2.16 m with an orange edge, a screen, a
   lit opening with rollers behind a sliding glass, a lamp that is dim when it is free, amber
   when it works, green when something waits. The door is open for whoever stands before it.
9. **The wristband says what lies where** (page «Вещи»): the usual mistake in Star Citizen is
   to look in the wrong place.

## Consequences

- A place becomes a base: a second set of weapons at the garrison, ore samples at the works,
  the case with the long rifle in the hangar.
- Because sending costs little and takes minutes, carrying a thing oneself stays the faster
  way over a short road, and the post the easier one over a long one.
- A new hatch is one line: `P.store(…)` in the generator of a place of the district, an entry
  in the data elsewhere. A Rust test goes round all of them and says what stands in one or
  before it. On its first night it found the new counter of the gate house of «Перевал» in
  the cabinet there.
- The lockers of rooms stay for what is wanted at hand, the prison's lockers stay the
  prison's. Freight in containers stays with the cargo lifts.
- With several players the vault is one a person; the hatch serves whoever stands at it.
- Left out: a paid larger store, a search by a word, selling out of the store, sending
  something to another person.

## How it was checked

13 Rust tests of the rules (`region/store/tests.rs`): in at one hatch and out at another, the
two limits, orders one after another, a bag, a death and an arrest, the post by road, by air
and over a wreck, a thing counted once at every step. The bot `route-stores` plays it with
eyes and hands: a flask in at «Перевал», out again, sent to «Купол» and taken there; in at the
city's dwelling, out at the hangar; the multitool and the carbine go in, and keys 1 and 2 find
nothing. Full HD pictures of all eleven cabinets and of the screen's pages. Nobody has played
it by hand yet.
