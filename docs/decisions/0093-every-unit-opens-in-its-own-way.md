# 0093. Every kind of broken unit opens in its own way: a mechanism is data in the core, a shape on the page and a motion of the hand (Каждый узел открывается по-своему: порядок движений в ядре, форма на странице, движение в руке)

Date: 2026-12-24. Status: proposed by Claude inside the gameplay build (branch
`claude/2026-12-23-gp3-nodes`), Alex has not seen it. For the machines that are
moved over (the cooling of the rover so far)
[ADR 0097](0097-the-machine-says-and-the-hands-mend.md) replaces its points 3 and 4.

The core is `crates/cascade-core/src/mvp/region/nodes.rs` with
`forge/repair.rs`, the motions and the places are in `data/mvp-nodes.json`, the
page is `apps/mvp/src/region/nodes.mjs`, `nodes/*.mjs` and
`forge/repair.mjs`.

## Context

ADR 0066 gave one engine of repair for every machine: two readings, a table of
causes, a unit to change. On the page all of them were one box with a lever, a
cover that fell down and a row of the same modules. Alex, after he had played:
«Еще один комментарий: сломанные на технике (у сломанного по скрипту грузовика
и багги бандитов) элементы не индивидуальны, а преващаются в крышки с
одинаковыми модулями. Пусть модули будут сайфайные и условные, но при этом они
должны открываться по-разному и механически, тактильно, индивидуально.»

## Decision

1. **A kind of unit is a mechanism of its own, in its own place on the body.**
   Seven units with a table of causes, and no vehicle carries two alike; the eighth is
   the wheel that the story «Конвой» shoots through, work with weight alone:

   | Unit | Mechanism | Motions, in their order |
   | --- | --- | --- |
   | battery | a drawer of cells in the side | two latches are thrown, the service plug is pulled, the drawer rolls out, the lock of a cell is turned |
   | wheel | the hub | the cap turns by a quarter and swings off, the red key is turned and pulled out, a ring opens the petals, the stator's ring steps round |
   | motor | a breech | the switch goes down, the lever turns the interrupted thread, the block comes out and swings away, the cams part |
   | cooler | a radiator wing | the pump's slide stops the flow in the glass, two bayonet valves are pushed and turned, the wing goes up on its strut, a nut comes off |
   | computer | a drum of cards | the handle of the lid is lifted and turned, the drum rises by its own motor, the red button lets it turn, the drum steps round to the card |
   | gun | a split collar | the pin is pulled by its ring, the switch under its cap goes off, the claw goes over the centre, the two halves open like a shell |
   | steer | a sleeve on the rod | the finger is pulled out, the cable is unscrewed, the sleeve slides along, the crimp ring turns |
   | the convoy's wheel | the whole wheel at the roadside | a key with a crank winds the big nut off, the wheel in rags is pulled off, rolls aside and falls, the spare is rolled to the hub, it is pushed on, the nut is wound until the key clicks |

2. **The order is a fact of the core, and it is data.** A kind lists its motions:
   how many times, how long, and the power it needs (`off`, `on` or `any`). The
   act `forge_repair_step` does the next one or takes the last one back, and it
   refuses with a reason in plain words. Every mechanism has its own trap: the
   petals are held by a magnet while the key is in, the valves are under pressure
   while the pump runs, the drum needs power to rise and none to be touched.
3. **The readings are taken at the mechanism.** Two sockets sit where they belong,
   some of them only behind the first motion, and the table of causes is a plate on
   the mechanism itself. The tester of the player hangs beside it. The two readings
   and the causes are those of ADR 0066, unchanged.
4. **The hand goes where the handle goes.** E takes hold and the motion runs by
   itself in its own time. The mouse along the way of the handle makes it quicker or
   holds it back, a turn along its arc, a pull along its line. A player who only
   holds E goes through the whole order, and it stops where a choice is asked: which
   unit is dead. Nothing is ever chosen for him.
5. **A wrong unit costs time, never the machine.** It comes out, it goes back, the
   test says no. Mass and money stay whole (ADR 0003).
6. **What is hit shows what it is.** Each kind is bent in its own way while it is
   shut, and gives signs of its own: the battery smokes and crackles, the hub throws
   sparks and more of them while it rolls, the breech breathes black smoke, the wing
   steams and drips, the drum's lid stands ajar over short sparks, the collar throws
   sparks in a fan, the rod loses drops of oil. A patch is seen as bands of tape until
   the unit is mended.
7. **The quick ways stay**: a patch in the field to 40 %, a whole new unit for its
   price (ADR 0066).
8. **What the hands let go stays where it is.** At the roadside wheel a motion that is
   left half way waits there, and a wheel that began to fall falls to the end. Its five
   motions are `jobs` of the same data; the convoy counts them (`squad_mend`) and keeps
   its key in the box on the armoured car.

## Where the mechanisms come from

Looked at on 2026-12-23 and 24. Nothing is copied, the shapes are our own.

- Quarter-turn fasteners for panels that are opened often, with the cam that stops
  a turn back: [Dzus fastener](https://en.wikipedia.org/wiki/Dzus_fastener),
  [Core77](http://www.core77.com/posts/112210/Clever-Hardware-Design-Quarter-Turn-Dzus-Fasteners).
  Our battery latches and the hub's cap.
- Push, turn, and a spring holds: [bayonet](https://en.wikipedia.org/wiki/Bayonet_cap).
  Our valves.
- A turn of a part of a circle frees a thread that holds with its whole length:
  [interrupted screw](https://en.wikipedia.org/wiki/Interrupted_screw),
  [Welin breech block](https://en.wikipedia.org/wiki/Welin_breech_block). Our motor.
- A band of two halves with one lock:
  [Marman clamp](https://en.wikipedia.org/wiki/Marman_clamp), and the lever that
  goes over its centre: [toggle latch](https://en.wikipedia.org/wiki/Toggle_latch).
  Our gun's drive.
- Petals that one ring moves:
  [iris](https://en.wikipedia.org/wiki/Diaphragm_(optics)). Our hub.
- A battery that goes in and out like a drawer:
  [US11400829B1](https://patents.google.com/patent/US11400829).
- A motor inside the wheel, its bearing in the hollow of the stator:
  [EP3738192A1](https://patents.google.com/patent/EP3738192A1/en).
- Cards with levers that push them out of their connector:
  [US4996631](https://patents.google.com/patent/US4996631). Our drum's cards.
- Games. In [Hardspace: Shipbreaker](https://ggrecon.com/guides/hardspace-shipbreaker-reactor-how-to-safely-remove-a-reactor)
  the order is the skill: the canisters come out before the reactor, and a wrong
  order has a price. [Star Citizen](https://theimpound.com/blogs/guides/ship-lost-power-in-star-citizen-fuses-repairs-and-engineering-explained)
  puts fuses and components into bays that one walks to.
  [Jalopy](https://pcgamer.com/jalopy-a-road-trip-through-the-former-eastern-bloc)
  and [My Summer Car](https://www.gamepressure.com/my-summer-car/the-basics/z1c80f)
  make a car's part a thing that is held and turned. The last one hides its bolts and
  asks for the size of the wrench; that we do not take: a tool is never searched for
  here.

## Consequences

- A new kind is a record in `mvp-nodes.json`, a file in `src/region/nodes/` with its
  shape and one function that poses it, and a row of sounds. The engine, the hand,
  the prompts and the bots need no change.
- Steering and the drive of the gun are parts of a vehicle now. A buggy with a broken
  rod turns worse, and an armoured car with a broken collar turns its gun slower.
- The mechanisms stand proud of the baked body or in a shallow well of their own: the
  mesh of a vehicle is not cut at run time. `apps/mvp/tools/check-nodes.mjs` hangs every
  kind on every body that carries it and looks from the eyes at each handle, socket, unit
  and table: none may be under the body's paint.
- A spare vehicle comes back as another one and is drawn with a new body; what hung on the
  old one is hung anew in the next step (`forge/repair.mjs`, `forge/fit.mjs`).
- While the player kneels, the view narrows to 52° so that a label is read. The camera
  stays in his head (BODY-3, WORLD-3).
- The geometry of all the mechanisms is made ahead, one small piece every third step
  from two seconds after the start (134 pieces, about 0.4 s in sum, measured in Node),
  so that the first broken unit that comes near does not hold a frame.
- The hatch of the ship and the pump at «Ледник» keep their own ways of repair
  (`src/work/`, `src/region/shift.mjs`).
