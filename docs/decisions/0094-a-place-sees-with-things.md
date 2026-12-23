# 0094. A place sees with things: rules, cameras, frames, and what each of them misses (Место видит вещами: правила, камеры, рамки и то, чего каждая из них не видит)

Date: 2026-12-24. Status: proposed by Claude inside the gameplay build (branch
`claude/2026-12-23-gameplay`), Alex has not read it (решено агентом, Лёша не смотрел).

The core is `crates/cascade-core/src/mvp/region/watch.rs` with `watch/frames.rs` and
`watch/duty.rs`, the data `crates/cascade-core/data/mvp-watch.json`, the page
`apps/mvp/src/region/watch.mjs` and `watch/`.

## Context

Alex, after playing on 2026-12-23: «Также нет ограничений на ношение, доставание и
прицлеивание оружия на публике. Пусть система безопасности также живет засчет
детекторов и камер(мы это обсуждали по-моему).» He wants it in the city and on the
station that stand in the build now, not only on the moon.

It was discussed. The notes of the review of 2026-12-14 keep his words: «система будет
зиждиться на реальных детекторах внутри мира», «при неограниченном количестве полиции —
бред… должны зарождаться уголки контрабанды, беззакония, обмана, ошибки детекторов,
коррупции», and the idea that he took: information is a resource, and a detector has
four knobs, coverage, delay, accuracy, honesty (`docs/research/notes/review/`). The
vision says that the power sees the world through detectors and not as a god, and that
the law grows weaker towards the frontier.

Until now only the moon's district had a law (ADR 0063), and only people were its eyes.
In the city, on the stations and in the town a loudspeaker and a drone answered shots;
a carbine in the hands in the middle of a court was nobody's business.

What others do, and what we take or leave:

- **Star Citizen** has armistice zones: a weapon cannot fire there or is a felony after
  a warning and a grace period; offences are written down through comm arrays, and where
  the array is dark nothing is written; a scan of the hold asks one to stand still and
  gives a few chances. We take the warning, the grace and the dark array; we leave the
  invisible hand that switches a weapon off: here one may always do it, and somebody
  sees it or not.
- **Hitman** frisks at a door: hide the pistol first or find another way; its cameras
  feed one recorder that can be destroyed. **Watch Dogs** marks a restricted area and
  lets suspicion fall when the line of sight breaks. **Deus Ex: Mankind Divided** says
  it in steps: a remark, a warning, five seconds, force; its checkpoint is passed by
  papers, by a bribe or by the ventilation. We take the steps, the seconds and the three
  ways past a checkpoint.
- **Real frames**: the standard for walk-through detectors asks for no miss in fifty
  trials in the laboratory, a false alarm less often than one in five, a passage of at
  least 71 cm, green and red lights and a buzzer of 85 dB. Real people behind the frames
  missed 67 of 70 test weapons in 2015. A frame is therefore a number that is not 1, and
  the guard is another.
- **Real cameras**: control rooms have more pictures than eyes, a camera that turns to
  one place is blind for the others, tampering is a cover, a shifted lens or a cut cable
  and is noticed late.

## Decision

1. **A place has a rule about weapons, and it is data.** `free` (raiders, the camp, the
   wild, a range), `carried` (on the back or at the hip, not in the hand: the city, the
   station's lobby, almost everything on the moon), `packed` (not on view at all: the
   station's rooms behind its frame, the counter of the prison), `shop` (a weapon may be
   taken into the hand, aiming at people may not: the two weapon shops). A zone inside a
   place may have its own. The rule hangs on the wall at the entrance as two pictures; whoever comes armed reads it once
   on the visor.
2. **A weapon is minded by who sees it.** Nobody sees it: nobody knows. A guard speaks
   before a camera, a camera before the others. The answer is a ladder: people step back
   and somebody calls out; five seconds (three when it is the second time) to put it
   away, thanked for when it is; then a fine and a record, and the place's guard comes.
   A weapon on view where only a bag is allowed gets twenty seconds, and is written down
   once in ten minutes at most. The multitool and the drill are no weapons.
3. **Aiming at a person for a second is a threat**, over the sights within 30 m, from
   the hip after 2.5 s within 5 m. Who is near puts the hands up, who is far runs, a
   guard speaks. It is a record at once: there is nothing to correct any more.
4. **A camera is a thing on a wall.** It has a body, a lens that goes its round and a
   lamp: green works, amber looks at you, red follows you and writes you down. What it
   sees goes to the law of ADR 0063 as any witness, after its delay. Its accuracy is the
   share of deeds that it reports; one with honesty 0 looks and never tells: in the
   technical way of the city somebody pays for that, and a chalk cross on its bracket says
   so to who looks closely.
5. **Every camera can be blinded by hand**: a cloth on the lens where the hand reaches,
   a shot, or the lever in a grey box that feeds two or three of them. A report that is
   still on its way is lost with it. Whoever sees the hand in the box minds that too.
   It is noticed after 25 to 60 seconds, and then the man on duty leaves his post, walks
   there, puts it right and walks back. While he is away his post is empty: that is a
   way past his frame. He is a person like the others (ADR 0095): a dead one asks nobody,
   and a dark camera of his place is switched on from afar.
6. **A frame feels, a guard asks.** Four frames of the same kind: the gatehouse of
   «Перевал», «Досмотр» in the city, the lobby of the station, the gate room of the
   prison. A frame feels weapons,
   blasts, too many batteries, stolen and forbidden things, through the pack and through
   cases, with an accuracy of 0.85 to 0.95 and a false alarm once in twenty. It only
   rings. The guard at the post asks to open the bag, and there are four answers: show
   it (a small record; the weapon goes on view or into the cupboard, stolen and
   forbidden things stay there), go back (no record), a word and money where somebody
   takes it, or run (a worse record and the drone). A weapon in its own case is seen and
   waved through. With nobody at the post it rings and nobody asks.
7. **It is easy to obey.** The station and the prison have a cupboard before the frame
   and «Перевал» one at the post: one key puts the weapons in, the same key gives them
   back.
8. **There is a way round** where the place allows it: past the belts in the lobby of
   «Перевал», unseen when the cameras are dark and the guard looks the other way.
9. **The hands of the law off the moon are the place's own guard** (`guard.rs`): it
   warns twice, then fires until the weapon is away; a wanted person is known to it.
   The patrol, the arrest and the prison stay on the moon: a level that asks for prison
   waits there for the player.
10. **Stories stay whole.** Nobody asks about weapons within half a minute of a raid
    near by, nor while the player is under fire, in a seat or in custody.

The four knobs, in the data of every camera and every frame: *coverage* (`reach`, `fov`,
`sweep`; a frame's `minds` and the arch itself), *delay*, *accuracy* (a frame also has
`false_alarm`), *honesty* (a frame also has a `price`).

## Consequences

- One list of witnesses serves everything: people, guards, soldiers, drivers, cameras.
  Who adds an eye adds it to `law_eyes`.
- The people of the city and of the station stand where their pictures have them. The
  core reads the same data (ADR 0095) and they are witnesses now; where somebody walks or
  stepped aside the page tells it while a weapon is out. A step back, a run and raised
  hands are drawn by the page alone and are no facts.
- A city that is rebuilt needs new places for its cameras, boxes, signs and frames in
  `mvp-watch.json`. The test `everything_hangs_on_a_wall_that_is_there` says which of
  them hang in the air, look into a wall or cannot be reached.
- Every number here (seconds, fines, accuracies) is a first guess and waits for play.
- Not done: scans of ships and trucks, a camera's film that one
  could read or steal, cameras in the smaller places.

Links (the CrimeStat page and the standard were read whole, the rest as search
extracts): Star Citizen
[3.11 notes](https://robertsspaceindustries.com/spectrum/community/SC/forum/190048/thread/star-citizen-alpha-3-11-0-live-6218077-patch-notes/),
[CrimeStat and comm arrays](https://starcitizen.tools/CrimeStat),
[halt and submit to a scan](https://robertsspaceindustries.com/spectrum/community/SC/forum/4/thread/ptu-feedback-law-system-1),
[jurisdictions](https://api.star-citizen.wiki/comm-links/17160),
[a place that reports to nobody](https://www.pcgamer.com/star-citizen-is-no-longer-a-lawless-frontier-thanks-to-the-new-update),
[confiscated goods](https://starcitizen.tools/3.18.0); Hitman
[frisks](https://en.wikipedia.org/wiki/Hitman_(2016_video_game)),
[cameras and their recorder](https://www.gamepressure.com/hitman-iii/cctv-how-to-turn-it-off/zce223);
Watch Dogs [restricted areas](https://watchdogs.fandom.com/wiki/Restricted_Areas); Deus Ex
[five second warning](https://tvtropes.org/pmwiki/pmwiki.php/VideoGame/DeusExManKindDivided),
[ways past a checkpoint](https://www.gamepressure.com/deusexmankinddivided/southern-prague-m2/ze90d1);
[a weapon in the hand in a town of Kingdom Come 2](https://steamcommunity.com/app/1771300/discussions/0/592895054280925465);
[a sheriff who lets one go with a warning](https://kotaku.com/being-naughty-and-nice-in-red-dead-redemption-2-1830044669);
[NIJ Standard 0601.02, walk-through metal detectors](https://www.ojp.gov/txtfiles1/nij/193510.txt);
[67 of 70 test weapons missed](https://www.schneier.com/blog/archives/2015/06/tsa_not_detecti.html);
[fourteen control rooms](https://discovery-pp.ucl.ac.uk/19823/1/Keval_Sasse_Not_the_Usual_Suspects_Security_Journal_2010.pdf);
[a turning camera is blind elsewhere](https://www.cpni.gov.uk/system/files/documents/bc/82/CCTV%20for%20CNI%20Perimeter.pdf);
[tampering with a camera](https://arxiv.org/pdf/2310.07886).
