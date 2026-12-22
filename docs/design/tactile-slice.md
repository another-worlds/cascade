# The tactile slice: what it proved and how it enters the game (Тактильный срез)

Status: **approved by Alex**, 2026-12-15: «Срез я, за исключением мелких
правок, одобряю». Explanation, not norm: where this note and a rule differ,
the rule in [../rules/](../rules/README.md) wins. Based on the final version
of the slice's conclusions (five rounds; the small fixes done: the wing no
longer passes through the bay, the bay camera hangs over the bed, the
engineering screen is not covered, the cockpit door is open from the start),
with its section «Что переносить в игру» below. Order of work, agreed with
Mike: this document, then the plan
([../plans/greybox-end.md](../plans/greybox-end.md), «Not yet in the game»), then
the issues on the project board (#74–#77).

Sources: the slice itself, https://claude.ai/artifact/HjsXe46VV1U9C4Rz4owe6d
(a playable scene, code inside); its conclusions, «Каскад: что мы проверили в
тактильном срезе», https://claude.ai/artifact/PMmPXV6tNEVP9BAP7Udkrf; four
research files with every source: [feel](../research/2026-12-15-tactile-feel.md),
[city and Star Citizen](../research/2026-12-15-tactile-city-sc.md),
[assembly and weapons](../research/2026-12-15-tactile-assembly-weapons.md),
[round 3](../research/2026-12-15-tactile-round3.md). Pictures:
[../references/](../references/README.md).

## What the slice is

One scene in the browser, three.js and sound made in Web Audio, no models and
no recorded sounds. Two parts:

1. **The bench.** The technician of Т-3 opens module СМ-2, finds one of three
   faults (a fuse, a connector, a capacitor) with a probe at points А, Б, В,
   fixes it, closes it and tests it on the stand.
2. **The ship.** The module goes on a cart to the crane, the crane lowers it
   into bay 2 of the ship «Кайра», and in the cockpit the preflight check runs
   on the engineering screen.

It answered three questions: how a repair must feel so that hands beat menus;
whether walking and carrying can be part of the work; how an interface looks
when it lives in the world.

## What it proved

### Feel

The feeling of real work comes from weight, an instant answer and the sound of
the material, not from detail in the picture.

| Tested | How the slice does it | What we learned |
| --- | --- | --- |
| Hands and weight | A thing in the hand lowers the camera by its mass; a heavy one follows the hand on a spring | Weight reads without numbers when inertia and sound match the mass |
| Answer | Sound and the flash of a lamp in the same frame as the press | A delay over 0.1 s already feels like a menu, not a hand |
| Dangerous acts | Power of the stand: the cover first, then the switch; the crane: emergency stop, then START again | Two movements make a dangerous act deliberate without annoying |
| Bolt and thread | A ratchet that clicks, its tone rising on the pull; past the torque the thread strips and the bolt is swapped from the cup | A mistake made by the hands, not told in text, is remembered and makes the repair honest |
| The dark cockpit | Working modules go dark and silent; a faulty one shows amber and a falling tone | The silence of working machines is felt as a reward |
| Sound of materials | A hit depends on the material, the mass and the speed; the hall echoes; the hall is muffled while the hand is on the module | Sound through touch (Hardspace: Shipbreaker) beats any hint |
| The hall | A far hum, the crane, the monorail, a ship over the hangar every 70–110 s, a far clank of metal | Rare events make the hall alive without noise |

Two bugs Alex found and the slice fixed: a regular ring that sounded like a
bell (long steel resonances; now short, heavy hits are noise, and a rare far
clank comes every 9–21 s); the front cover of the module hid its inside (now it
comes off).

### The path from the bench to the ship

Walking means something once it carries a load and has a goal: the module has
to be brought, lifted and set, or the ship does not fly. Nine large steps (in
the scene itself, the second part shows 12 small ones in the step line, top
left), each of which can be done wrong: the repair on the bench; the cart, which snaps in at
the docking mark; pushing it; the crane pendant taken off its stand (emergency
stop, START, trolley, bridge, hoist, horn; the crane moves while a button is
held, Shift is fast); the hook to the module's eye; the carry, the load swinging
like a pendulum, a hit on the nacelle reported; seating in the bay, with a
ghost of the module over the hatch, yellow while the guides catch it and green
when it sits, the chamfered guides finishing a miss under 3.5 cm and 3.5°; the
pendant back on its stand and up the ramp; the preflight check, five lines on
the engineering screen: «СМ-2 в ложе», «люк закрыт», «питание шины»,
«диагностика», «готов». The first line is done by hand at the bed (close the
latch, then mate the connector), and the screen only shows it; the hatch and
the bus stay locked until the module is fixed; a line pressed out of order
says what comes first and where. A badly seated connector gives «нет связи»,
and «Отключить» makes the bus safe to fix it.

What it showed:

- **A crane for the heavy, hands for the small.** The size of a load says how
  to carry it; nobody has to explain it.
- **Mistakes without a punishment in text.** A hit on the nacelle, a hard
  seating, «нет связи» each give a cause and a way to fix it, not a failed task.
- **Every dangerous state has a safe way out.** Without «Отключить» after a
  failed diagnosis the connector could not be fixed under power: a dead end,
  found and closed.
- **The radio ties the parts.** After the repair the ship calls: «Т-3, это
  «Кайра». Слышу, СМ-2 ожил. Поставьте его в отсек 2…». The goal of the second
  part comes from the world, not from a hint.

### Interface

Everything lives in the world: screens, lamps, the pendant, the radio. Over the
picture only the aiming dot, the name of a thing on H and a line of keys that
fades.

- **The mouse.** Look by default (the first click locks the pointer); a work
  cursor on Tab or the right button, the view drifting at the edge; a click on
  the engineering screen brings the camera to it, Q back; Esc lets the mouse
  go. (In the game the rule wins: BODY-3, an open screen narrows the field of
  view and does not move the camera.) Constant sensitivity, no smoothing, raw movement where the browser can.
- **The engineering screen** follows Star Citizen's: tabs «Схема», «Питание»,
  «Предупреждения»; every module has a health bar, a number and a sign; health
  colours as in Star Citizen (green 100–50, yellow 50–20, red under 20, white
  at 0), always with the number. The preflight check runs its five lines
  (module in the bed → hatch closed → bus power → diagnostics → ready),
  lighting the lamps of the modules and the rings of the nacelles as it goes.
- **Picture in picture.** In Star Citizen «PIP» is the predicted impact point;
  real picture in picture there is the video call. The slice does its own after
  crane hook cameras and Arma 3: the hook camera while the pendant is in hand,
  the bay camera over the bed in the bay and the cockpit (a narrow 42°, so the
  bed is large and a seated module is plain), a tile on the engineering
  screen.
  They look like a camera signal (grain, scan lines, a little shake; noise on
  the emergency stop) and are cheap: 512 × 320, 15–20 frames a second.
- **The radio.** A line of text and static; the text fades by itself.

### The shapes of internal units

Replaceable units are larger and simpler: each a simple form with one obvious
place to take it; complexity is in texture and surface detail, not geometry
(Hardspace: Shipbreaker). Space is kept by a rack of a standard pitch, as
avionics in ARINC 600 trays: a unit is one, two or three widths of one pitch.
Rules:

1. Its own silhouette, known from 1.5–2 m: a cylinder is a store or a
   capacitor, a finned box a cooler, a cube with one handle on top a converter,
   a flat cassette with sockets a relay with fuses, a low plate with
   connectors a bus. 4–6 replaceable units a module.
2. Size says how it is carried: by hand, by cart, by crane (Star Citizen's S0–S4).
3. One colour of touch in the whole game: orange only on handles, latches and
   grips, as hot-swap marks on servers; bodies neutral.
4. A handle by FAA maintenance norms: one over the centre of mass or two at the
   sides, at least 50 mm of clearance, seen from the work place.
5. The same status lamp on every unit, in the same place and the colours of the
   engineering screen.
6. The most frequent service is the most accessible: fuses at the edge, behind
   their own quick cover.
7. One large service opening instead of several small; the cover shows
   whether it is closed.
8. Sealed units are marked: a grey plate «НЕ ОБСЛУЖ.» says the unit is swapped
   whole.

The slice applies 3, 8 and the large simple modules in the ship's bays (ГЕН-1,
ОХЛАДИТЕЛЬ, ЖИЗНЕОБЕСП., ЩИТ, КВАНТ); the inside of СМ-2 on the bench is not
yet on a rack.

The slice's three levels of repair (base, +1, +2) agree with the principle
«Глубина по желанию» of [the vision](../vision.md).

### What to carry into the game (the slice's own list)

The slice's conclusions end with this list; the numbers were tuned by eye and
are starting values for tuning, not measured ones. The last column says where
each part lands: **«Стриж»** means it lives in Т-3, at the bench or in the
ship and waits for Alex's review of that loop; **now** means it can go in
without touching it.

| Decision | What it is | Where |
| --- | --- | --- |
| A crane for the heavy, hands for the small | The size of a load says how it is carried: small by hand, medium by cart, heavy by crane | the rule now (weight in the hand is in, #73); the cart and the crane: «Стриж» |
| Guides at the bed | Chamfered posts finish a small miss; the ghost over the hatch is yellow while the load is caught, green when it sits | «Стриж» |
| A slow zone at the supports | Near a support the hook only goes down slowly, and the player is told once | «Стриж» |
| The dark cockpit | Working is dark and silent, amber asks for attention, red is danger | in already (ADR 0034) |
| The preflight check starts in the bay | «СМ-2 в ложе» is done by hand at the bed; the hatch and the bus are locked until the module is fixed | «Стриж» |
| Every dangerous state has a safe way out | No touching a connector under power; the message says where «Отключить» is | the rule now; its first case is in the ship: «Стриж» |
| A step line and a marker | The current step top left, a diamond over the goal in the world | now, on the visor: the task is there already; the diamond is new |
| The bench screen: НАРЯД, МОДУЛЬ, КОРАБЛЬ | The last tab shows the ship with the bay to fill | «Стриж» |
| A screen on the crane pendant | The hook camera, and over the hatch the bay camera; C switches | «Стриж» |
| Zoom on Z | The wheel from 1.5 to 6 times; in the work cursor towards it; the pendant is raised to the eyes | now: a narrower field of view is allowed by BODY-3; the pendant part: «Стриж» |
| Checkpoints | Jump to any stage | in already, for development: the steps of the day in the menu of `?debug` (#70) |
| The ship is open | The rear ramp down, the cockpit door open, a bridge with two seats, a console and a nose window | «Стриж» |

| Number | Value |
| --- | --- |
| Crane travel | 1.0 m/s, with Shift 3.2 m/s on each axis, acceleration 1.8 m/s² |
| Hook | 0.25 m/s, with Shift 1.2 m/s, acceleration 2 m/s² |
| Slow zone | lowering no faster than 0.25 m/s in the guides and within 0.6 m over a support |
| Damping of the swing | 0.9, in the guides 4 |
| Cart | up to 1.2 m/s loaded and 1.6 m/s empty, acceleration 1.8 and 2.8 m/s² |
| Guides of the bed | catch a miss up to 3.5 cm and a turn up to 3.5° |
| Carry height | over 7.2–7.5 m, to pass above the ship's superstructure |
| Bay camera | field of view 42° |
| Picture in picture | 512 × 320, 15–20 frames a second; the bay camera 384 × 240 |
| Steps | 12 in the second part, 5 lines of the preflight check |

Still open in the slice: the final light, textures and sound were seen and
heard only by Alex; the bay camera does not see the module over the hatch, only
once it enters the bay; the instruments of the bridge are decoration (screens
and seats, no take-off); the inside of СМ-2 is not yet on a rack of standard
pitch; how many preflight steps and pictures in picture stay welcome.

## What the slice page adds

The page of the slice also sets rules of tone for the rest of the game:
materials and signs (yellow to hold, red to remove or danger, blue fasteners,
beige axes), schemes on the case instead of a manual, state seen on the part
(a blackened fuse window, a torn torque mark), the dark cockpit, the sound of
each act in four layers, weapons and a test range in three levels, the city in
tiers, and what to avoid (overlays, a grey rusty gamut, shaking the screen on
every act, small bright detail in fast motion, extra mode buttons where a
gesture will do).

## Where the game already is

| From the slice | In «Первый день» now |
| --- | --- |
| Interface in the world, the dark cockpit colours | Done: visor, wrist, MFDs ([ADR 0034](../decisions/0034-interface-on-devices.md)) |
| Sound in four layers, the hum by power | Done ([ADR 0036](../decisions/0036-sound-in-layers.md)); sound from a place is the next PR |
| Т-3 dark with pools of light and dust | Done (#34) |
| The city in tiers, level numbers, a giant overhead | Done ([ADR 0035](../decisions/0035-the-city-in-tiers.md)); a walkable plaza deck at level 91 and an overlook over the canyon done; footbridges, a monorail and people on the bridges: the three layers; walkable bridges to other blocks not yet |
| A work cursor without losing the look | Done another way: hold F, as in Star Citizen ([ADR 0040](../decisions/0040-the-interaction-mode-on-f.md)); the slice uses Tab or the right button, and Tab is our wrist |
| A map of where you are | Done, at every scale ([ADR 0039](../decisions/0039-the-map-at-every-scale.md)) |
| Raw mouse movement, a reticle that changes with what it can do | Not yet |
| Weight in the hand, two movements for danger, torque and thread | Not yet |
| Cart, crane, seating in the bay, engineering screen, picture in picture, radio from the ship | Not yet in the day; Т-3 has a cart, a crane that moves but does not lift, and a socket for the module |
| Units on a rack, one colour of touch | Not yet |
| Weapons and the range | Not yet |

## Where it meets «Стриж»

The loop on «Стриж» and the bench of Т-3 is being finished in another session
and is not switched on yet; Alex will review it with this session before
anything goes in. These parts of the slice live in the same place, so they
wait for that review and do not go into code before it:

- the repair on the bench of Т-3 (probe, faults, stand);
- the cart, the crane and seating the module in a bay of the ship;
- the preflight check on the engineering screen of the ship, and its cameras;
- the radio call from the ship;
- the modules in the ship's bays and the rack inside a module.

The slice's ship is «Кайра»; the player's ship is now «Стриж» СТ-20
([ADR 0032](../decisions/0032-the-players-ship.md)), so its names change when
these parts go in.

## Open questions (from the slice)

- The whole picture and sound were seen and heard only by Alex; tests without
  a browser check the logic, not the look and the sound.
- The inside of СМ-2 on a rack of standard pitch: rules exist, the module does
  not.
- Motion sickness and fatigue: long walks with the cart and the swing of the
  load have not been tried for more than a few minutes.
- Weight without a physics engine: inertia and the spring in the hand are
  tuned by eye, with no source for the numbers.
- Touch screens and gamepads: the slice is for mouse and keyboard.
- How deep a repair goes on the ship: the bay modules only glow; they cannot
  be opened inside the ship.
- How many steps of the preflight check stay fun the tenth time; perhaps some
  fold into one act after the first times.
- How many pictures in picture at once before they get in the way.
