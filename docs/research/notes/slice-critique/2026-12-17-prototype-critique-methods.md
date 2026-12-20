# How studios critique playable prototypes and vertical slices

Status: notes, copied 2026-12-20 from the Claude project folder, `cascade/slice-critique/research/2026-12-17-prototype-critique-methods.md`. Research notes behind ПВ-035. Explanation, not norm: working material in Russian (some in English) with sources; the reviews in [docs/research](../../README.md) are what to cite.

---

## How studios critique playable prototypes and vertical slices (полный текст)

Research note, 2026-12-17. Written for Cascade: reviewing a small browser-built slice (a first-person workbench where the player assembles weapons from parts), built by AI agents for a solo developer, after the owner has playtested it and reacted.

**Ground rules for this note**
- Every claim below comes from a page that was actually opened on 2026-12-17 ("read" date). Publication dates are given where the page showed one.
- `[not verified]` marks anything that could not be opened or confirmed. `[partial]` marks a source that opened but showed only part of what was looked for (paywall, excerpt, site down).
- This is a research note only. It changes nothing in the repo and makes no design decision. It is meant to be added to, never replaced.

---

## Contents

1. Studio practices for reviewing prototypes ("find the fun")
2. Analysis lenses (vocabularies for saying *why* something works or not)
3. Playtest analysis and Games User Research (GUR) methods
4. Vertical slices: purpose, acceptance, pitfalls
5. Capturing lessons across a series of prototypes; reviewing AI-made or rapid prototypes
6. Freely licensed images
7. Recommendation for a solo dev + agents reviewing a slice after the owner playtested it (with template)
8. Source list

---

## 1. Studio practices for reviewing prototypes

### 1.1 Valve: designs are hypotheses, playtests are experiments

**What it is.** Valve treats every design as a hypothesis and every playtest as an experiment. Playtesting is "for fun", explicitly *not* for bug testing, balancing or focus-group opinion.

**How it's run (from Mike Ambinder's slides and Mark Brown's write-up).**
1. State the goal (a fun game) and the design hypothesis.
2. Put the build in front of players early, even with placeholder art (Portal was tested almost weekly: tests on Friday, discussion Monday).
3. The designer who owns the level or mechanic watches in person, silently: no hints, no answers.
4. Combine methods knowingly: direct observation, think-aloud ("verbal reports"), Q&A/interviews, forced-choice surveys, controlled design experiments, stats/telemetry, biofeedback. Each has listed pros/cons (e.g. think-aloud reveals "why" but disrupts play; Q&A suffers from wording and group bias; averages hide extremes).
5. Treat feedback as data to interpret, not orders: players' own design suggestions are usually ignored.
6. Change the design, test again.

Chet Faliszek adds the human side: teams go through a phase of blaming testers ("they're just bad") before accepting that the game is at fault; by the third or fourth round they usually see it. Small things (a changed texture behind a ladder) can make players lost; loved features (an Alyx power-box sequence) get cut when tests say so.

**Good for:** finding real confusion and real delight; resisting the designer's own bias. **Weak for:** a solo dev with one tester (the method assumes many fresh players); the owner is not a fresh player.

**Sources.**
- Mike Ambinder, "Valve's Approach to Playtesting: The Application of Empiricism", slides, GDC 2009 (event per file name; slides do not state the date). https://cdn.fastly.steamstatic.com/apps/valve/2009/GDC2009_ValvesApproachToPlaytesting.pdf — read 2026-12-17
- Mark Brown (Game Maker's Toolkit), "Valve's 'Secret Weapon'", 2023-05-24. https://gmtk.substack.com/p/valves-secret-weapon — read 2026-12-17
- Chris Remo, "Valve's Faliszek: Playtesters Aren't Idiots, It's You", Game Developer (Gamasutra), 2008-08-07. https://www.gamedeveloper.com/game-platforms/valve-s-faliszek-playtesters-aren-t-idiots-it-s-you — read 2026-12-17

### 1.2 Double Fine: Amnesia Fortnight

**What it is.** A yearly two-week break from main production: the studio splits into small teams, each builds a playable prototype of a new idea, then the prototypes are pitched. In 2012 the public voted on which pitches got prototyped. Iron Brigade, Costume Quest and Stacking came out of earlier sessions.

**How it's run.** Stop current work → form ~4 teams → each builds a playable prototype in two weeks → pitch the playable → select (internally, or in 2012 by public vote) → winners can grow into full games.

**Good for:** cheap breadth; giving new project leads a trial run; a hard timebox. **Weak for:** a single continuous project; the sources give no explicit evaluation criteria beyond the vote.

**Sources.**
- Frank Cifaldi, "Double Fine's unique prototyping process puts itself to the vote", Game Developer, 2012-11-19. https://gamedeveloper.com/business/double-fine-s-unique-prototyping-process-puts-itself-to-the-vote — read 2026-12-17
- Kotaku, "Tim Schafer wants you to know how Double Fine makes its games", 2012-11-22. https://kotaku.com/tim-schafer-wants-you-to-know-how-double-fine-makes-its-5962652 — read 2026-12-17

### 1.3 Supercell: the team kills, the company celebrates and shares the lesson

**What it is.** Most games die at prototype stage (7 of 10 in the period reported in 2016; 2 more in soft launch). The *game team* makes the kill decision, then tells the CEO and holds a company-wide postmortem. Kills are marked with champagne, to honour the courage to try and the learning, not the failure.

**How it's run.**
1. Team checks the build against quality criteria ("financial goals are secondary to quality"; would people play it for years; does it work in all markets; can it be fixed?).
2. If not fixable, the team kills it and informs leadership.
3. Postmortem shared with the whole company; in 2026 Supercell re-told big failures to ~800 staff (what happened, how it felt, what was learned) and extracted cross-case patterns: "ambition needs constraints", "love your game or kill it faster", "judge work by pride, not just effectiveness".

**Good for:** honest kill/keep decisions owned by the people closest to the work; turning failures into reusable lessons. **Weak for:** it assumes a team with market data; the "would we be proud of it?" question is the part that transfers to a solo dev.

**Sources.**
- Kris Graft, "Quality is worth killing for: Supercell's ruthless approach to production", Game Developer, 2016-03-16. https://gamedeveloper.com/business/quality-is-worth-killing-for-supercell-s-ruthless-approach-to-production — read 2026-12-17
- Supercell, "Learning from failures", 2026-01-15. https://supercell.com/en/news/learning-from-failures/ — read 2026-12-17

### 1.4 Riot Games R&D: prototype = a playable slice of the risky innovations, judged by playtests

**What it is.** Riot's head of R&D describes prototyping as the stage that establishes a game's "substance": a target audience, a *playable gameplay slice showing the key, risky innovations*, team understanding of those innovations, and playtest evidence that the audience enjoys it.

**How it's run.**
1. Throwaway mindset: don't polish unless critical.
2. For each innovation, write *specific* questions: how should it work, what should players experience; don't accept "maybe".
3. Build a minimal "scaffold" of the genre and swap innovations in.
4. Theory-driven testing: hypothesis about the player experience → playtest → diagnose failure → either retry with better execution or abandon the approach.
5. Exit when there is a representative slice and an aligned team; otherwise pivot or cancel (one project largely restarted after four months).

**Good for:** framing each review around stated hypotheses; separating "bad execution" from "bad idea". **Weak for:** Riot runs many external playtests; a solo dev has few.

**Sources.**
- Tom "Zileas" Cadwell, "Prototype: Building a Game's Substance", Riot Games, 2020-06-18. https://www.riotgames.com/en/r-and-d-office/prototype-building-a-games-substance — read 2026-12-17
- Alan Shen, "UX Superpowers Applied in Early Stage R&D Games", Riot Games UX Design (Medium), 2019-04-11 — proto-personas used to judge ideas by "does it enable an outcome that resonates with several personas", not "would one user find it useful". https://medium.com/riot-games-ux-design/ux-superpowers-applied-in-early-stage-games-r-d-59827082524d — read 2026-12-17 `[partial: no playtest method described]`

### 1.5 Naughty Dog: in-house observed playtests + metrics on Uncharted 2

**What it is.** Richard Lemarchand's postmortem: 15 formal playtests in the last ten months (vs 7 across three years on the first game). Ten stations, dividers, players not allowed to talk or get help unless something was broken. Section completion times and deaths between checkpoints were logged, medians compared against targets, colour-coded, then the video of problem spots was reviewed. Late content got quick "sanity check" playtests.

**Good for:** locating pacing and difficulty problems fast (numbers point, video explains). **Weak for:** a slice with one tester; the transferable idea is "log a few numbers per section and review the recording at the bad spots".

**Source.** "In-Depth: How Planning Derailed, Playtesting Redeemed Uncharted 2" (from Game Developer magazine postmortem by Richard Lemarchand), 2010-03-18. https://gamedeveloper.com/game-platforms/in-depth-how-planning-derailed-playtesting-redeemed-i-uncharted-2-i- — read 2026-12-17

### 1.6 Insomniac: small mixed preproduction core; creative director decides after discussion

Ted Price (2008): a small mixed-discipline preproduction core lays groundwork while designers prototype weapons and gameplay; discussion comes first, the creative director makes the final call, aiming for consensus and avoiding "off-the-cuff decisions" and "analysis paralysis". An outside, blunt study of Resistance's problems was "the best thing that we had ever read".

**Not found:** any public description of an Insomniac "vertical slice review" or "fun review" format `[not verified]`.

**Source.** "Peeking Inside Insomniac: A Conversation With Ted Price", Game Developer, 2008-11-14. https://www.gamedeveloper.com/business/peeking-inside-insomniac-a-conversation-with-ted-price — read 2026-12-17

### 1.7 Blizzard: strike teams, gameplay first

- Overwatch uses a "strike team model": a cross-disciplinary unit (programmers, artists, live ops, QA) per feature; abilities are pushed to their limit then scaled back for readability and performance. Bryant Francis, Game Developer, 2017-11-09. https://www.gamedeveloper.com/business/pulling-back-the-curtain-on-i-overwatch-s-i-development-process — read 2026-12-17
- Rob Pardo's GDC 2010 design values, usable as review questions: "gameplay first", "easy to learn, (almost) impossible to master", "make everything overpowered" (each new option should feel stronger), "play, don't tell", "make it a bonus" (reframe a penalty as a reward — WoW's rest XP). Game Developer, 2010-03-11. https://www.gamedeveloper.com/game-platforms/gdc-blizzard-s-core-game-design-concepts — read 2026-12-17

**Not found:** a primary source describing a Blizzard "strike team critique" meeting format `[not verified]`. Widely repeated claims about a Blizzard internal critique ritual could not be confirmed from a page opened today.

### 1.8 Critique culture across disciplines (Harmonix, GDC 2017)

Jeff Hesser's talk "Improving the Culture of Critique: Communicating Across Disciplines" addresses feedback between artists, designers, engineers, producers, QA; the need grows as teams get smaller and more agile. Only the session abstract was read. https://www.gdcvault.com/play/1024017/Improving-the-Culture-of-Critique — read 2026-12-17 `[partial: abstract only]`

### 1.9 Pixar Braintrust (as used outside film)

**What it is.** A recurring meeting where trusted peers watch a work-in-progress and give candid notes. Its key rule, in Ed Catmull's own words: "the brain trust had no authority" — members "could not tell the director what to do"; the director stays responsible, so nobody walks in defensive. Candor is the one principle that never changed; early versions are expected to be bad ("from suck to not-suck").

**How it's run.** Show the current cut → peers say what works and what doesn't → discussion stays impersonal (about the work, not the person) → director decides what to do with the notes.

**Good for:** our setup exactly: agents can be candid reviewers with *no authority*, the owner decides. **Weak for:** needs reviewers whose taste the owner trusts; risk that notes turn into prescriptions.

**Sources.**
- Ed Catmull, "Inside the Pixar Braintrust" (excerpt from *Creativity, Inc.*), Fast Company, 2014-03-12. https://www.fastcompany.com/3027135/inside-the-pixar-braintrust — read 2026-12-17
- Stanford eCorner, "Inside the Braintrust" transcript (Ed Catmull). https://stvp.stanford.edu/wp-content/uploads/sites/3/2024/09/inside-the-braintrust-transcript.pdf — read 2026-12-17 (no date shown)
- Specific game studios citing the Braintrust by name: none found on a page opened today `[not verified]`.

### 1.10 Indie practice: Vlambeer / Rami Ismail, Tom Francis, Spry Fox, Experimental Gameplay Project

- **Rami Ismail, "Game A Week: Getting Experienced At Failure"** (Game Developer, 2014-02-26): one game per week, published finished or not, no carrying work into next week; vary genres; talk to people who played it; keep a journal entry per game with **what you made / what went right / what went wrong / what was interesting**. Experience comes from the *number* of finished things, not size. https://www.gamedeveloper.com/audio/game-a-week-getting-experienced-at-failure — read 2026-12-17
- **Rami Ismail, "Ask Rami: Prototyping Pros"** (2024-03-09): engineers' habit of understanding the whole system first is a poor fit for prototyping. https://ltpf.ramiismail.com/ask-rami-prototyping-pros/amp — read 2026-12-17 `[partial: paywalled after intro]`
- **"Appreciating the weird beauty of game prototypes"** (Alex Wawro, Game Developer, 2018-06-25; thread started by Rami Ismail): test is whether the early build holds attention (Overland's first playable held people 30–40 minutes → greenlit; Surgeon Simulator's hand prototype made the team laugh). https://gamedeveloper.com/design/appreciating-the-weird-beauty-of-game-prototypes — read 2026-12-17
- **Jan Willem Nijman (Vlambeer), "The Art of Screenshake"** (talk Nov 2013, reported 2014-01-02): a dull shooter improved by 30 small feel tweaks (e.g. screen shake opposite to gunfire, enemies sometimes exploding harmlessly). Useful as a "feel pass" checklist idea. https://gamedeveloper.com/design/vlambeer-co-founder-shares-advice-on-building-better-action-games — read 2026-12-17
- **Tom Francis** (Mike Rose, Game Developer, 2014-08-07): ran two prototypes in parallel (a Unity heist game, and a Heat Signature prototype built in a day in GameMaker), showed both at IndieCade East, chose by speed of development, his own excitement and audience response to the first video. https://gamedeveloper.com/design/how-i-gunpoint-i-dev-tom-francis-settled-on-his-next-commercial-game — read 2026-12-17
- **Spry Fox** (Carter Dotson, Gamezebo, 2014-07-08, report of a talk by Andrew Fray): many short design docs → only promising ones prototyped → **art delayed as long as possible so visual style doesn't hide core problems** → internal and external playtests → weak prototypes killed, sometimes after up to three months → business filters (scope vs likely revenue; fit to studio strengths). https://www.gamezebo.com/game-development/make-games-the-spry-fox-way/ — read 2026-12-17
- **Experimental Gameplay Project (CMU ETC)**, Matt Kucic et al., "How to Prototype a Game in Under 7 Days", Game Developer, 2005-10-26: short cycles (extra time didn't correlate with better games); constraints help; **build the toy first** (core mechanic fun with no goals); fake it; **cut losses early**; "theming can't rescue weak design" (players notice a weak mechanic behind art); make it juicy. https://www.gamedeveloper.com/game-platforms/how-to-prototype-a-game-in-under-7-days — read 2026-12-17
- **Experimental Gameplay Project postmortem** (Fall 2005 team, PDF): ~45 mini-projects; each game got its own attributed postmortem; public 1–5 ratings encouraged imitation of popular games and were dropped; a mid-semester faculty review gave the most objective feedback; "permission to fail" made the work braver. https://www.etc.cmu.edu/projects/experimentalgameplay/images/ExperimentalGameplayPostmortem.pdf — read 2026-12-17
- **Chaim Gingold & Chris Hecker, Spore prototyping** (MIGS keynote, reported 2006-11-08): a prototype needs a clear hypothesis; break big questions into small targeted prototypes; include only what tests the question; good prototypes are "cheap, agile, light, falsifiable, testable, relevant, generalizable, and surprising"; "If someone sits down and wants to play, you win"; keep an archive of prototypes. https://www.gamedeveloper.com/game-platforms/migs-keynote-gingold-hecker-on-i-spore-i-prototyping — read 2026-12-17. Hecker's own "Advanced Prototyping" page (https://chrishecker.com/Advanced_Prototyping) was down when opened `[not verified]`.

---

## 2. Analysis lenses

### 2.1 MDA — Mechanics, Dynamics, Aesthetics (Hunicke, LeBlanc, Zubek, 2004)

**What it is.** Mechanics = rules, data, algorithms; Dynamics = run-time behaviour that emerges when mechanics meet player input over time; Aesthetics = the emotional responses evoked. Designer reads M→D→A; the player experiences A→D→M. Replaces vague "fun" with eight named aesthetics: Sensation, Fantasy, Narrative, Challenge, Fellowship, Discovery, Expression, Submission.

**How it's run in a review.**
1. Name the target aesthetics for the slice (e.g. Sensation + Expression + Fantasy for a weapon bench).
2. Describe the dynamics actually seen in the playtest.
3. Trace each gap back to a specific mechanic; change the mechanic, retest.

**Good for:** turning "it doesn't feel fun" into "Expression is missing because the parts don't change behaviour". **Bad for:** the eight-item list is criticised as arbitrary (Dormans) and too mechanics-centric for experience-led games (Walk, Görlich, Barrett) — per the Wikipedia summary.

**Sources.**
- Hunicke, LeBlanc, Zubek, "MDA: A Formal Approach to Game Design and Game Research" (developed in the GDC Game Design and Tuning Workshop 2001–2004; AAAI 2004 workshop paper). https://users.cs.northwestern.edu/~hunicke/MDA.pdf — read 2026-12-17
- Wikipedia, "MDA framework" (criticism section). https://en.wikipedia.org/wiki/MDA_framework — read 2026-12-17

### 2.2 Jesse Schell's Lenses

**What it is.** 100+ named sets of questions ("lenses") a designer asks while building, playing and revising. Examples: #1 Experience (stop thinking about the game, think about the player's experience), #13 Eight Filters (design is finished only when it passes all eight without change), #20 Judgment (what does the game judge about the player; is it fair), #47 Balance ("Does my game feel right?"), #99 Raven (is this worth my time?), #100 Secret Purpose.

**How it's run.** Pick a handful of lenses relevant to the review question; answer each lens's questions about the build; note where answers are weak.

**Good for:** structured self-review, and for agents: a lens is a ready-made prompt. **Bad for:** 100 lenses is too many per review; choose 5–8 and keep them fixed across slices so results compare.

**Sources.**
- Routledge/CRC, *The Art of Game Design: A Book of Lenses*, 3rd ed., © 2020 (release 2019-08-26). https://www.routledge.com/The-Art-of-Game-Design-A-Book-of-Lenses-Third-Edition/Schell/p/book/9781138632059 — read 2026-12-17
- CIRCA (Univ. of Alberta) summary with lens examples. https://circa.cs.ualberta.ca/index.php/CIRCA:The_Art_of_Game_Design_-_Jesse_Schell — read 2026-12-17
- Schell, GDC 2009 IGDA Education Summit keynote slides (title only). https://web.cs.wpi.edu/~rich/courses/imgd4000-d09/lectures/schell-GDC09.pdf — read 2026-12-17 `[partial]`

### 2.3 Game Feel (Steve Swink)

**What it is.** Feel = real-time control (response within ~100 ms correction cycle) of a thing in simulated space, plus polish. Swink's six layers to inspect: **Input** (physical device, natural mapping), **Response** (how the system reacts in real time), **Context** (space and obstacles that give movement meaning), **Polish** (particles, shake, squash/stretch), **Metaphor** (what players expect the thing to behave like), **Rules** (longer-term goals that test whether the motion sustains play).

**How it's run.** Build a "garden" test space that isolates feel; watch for happy accidents and whether players keep experimenting; add throwaway goals to see if the motion supports challenge; observe players (depth has no objective measure).

**Good for:** a hands-on workbench: grabbing, rotating, snapping parts is all Input/Response/Metaphor. **Bad for:** says little about longer motivation.

**Sources.**
- Steve Swink, "Game Feel: The Secret Ingredient", Game Developer, 2007-11-23. https://www.gamedeveloper.com/design/game-feel-the-secret-ingredient — read 2026-12-17
- Elsevier, *Game Feel: A Game Designer's Guide to Virtual Sensation*, 2009-03-09 (proposes metrics; companion playset built on "six key components"). https://shop.elsevier.com/books/game-feel/swink/978-0-12-374328-2 — read 2026-12-17
- Liz England, "Review: Game Feel by Steve Swink", 2015-08-26 (real-time response <100 ms, simulated space). https://lizengland.com/blog/review-game-feel-by-steve-swink/ — read 2026-12-17

### 2.4 Core loop analysis

**What it is.** A gameplay loop is a repeatable sequence of actions; the core loop is the one all others build on. Nested timescales: moment-to-moment → minute-to-minute → hour-to-hour → day-to-day.

**How it's run (Brazie).** List actions per timescale; check each loop has challenge → action → reward (and the reward can be lost); test each loop against clarity, motivation, response, satisfaction, fantasy; confirm outer loops feed back into inner ones with variation; check vertical (power) and horizontal (options) growth.

**Sources.**
- Alexander Brazie, "Core loops in gameplay", Game Design Skills, 2023-10-06 (modified 2026-03-04). https://gamedesignskills.com/game-design/core-loops-in-gameplay/ — read 2026-12-17
- Daniel Cook's "skill atoms" model (Gamasutra feature "The Chemistry of Game Design", 2007-07-19): the excerpt opened names skill atoms/skill chains and the goal "models that predict pleasure and frustration" but not the details. https://www.gamedeveloper.com/pc/feature-the-chemistry-of-game-design- — read 2026-12-17 `[partial]`
- Chris Hecker's "core loop" analysis specifically: no primary page found `[not verified]`.

### 2.5 The 3Cs — Character, Camera, Controls

**What it is.** The relationship between player input, the character's on-screen reaction and how the camera frames it. Scott Rogers: the three Cs "need to be established early in your preproduction"; changing them later forces rework. At Ubisoft (Rayman Origins), the 3Cs were "the most important thing to define and maintain": animation style approved first, movement metrics built to match, character finished and fun before level design; the preproduction prototype was >90% like the final character.

**How it's run.** Review each C separately for the slice: what the player character (here: hands/arms) can do; how the camera frames the work area; input responsiveness and mapping (most-used actions on the most accessible inputs); every action gets a clear visual/audio reaction.

**Good for:** a first-person bench: hands = character, head/free-look = camera, grab/rotate/snap = controls. **Bad for:** silent on progression and meaning.

**Sources.**
- Chris McEntee (Ubisoft), "Remaking Rayman: Camera, Character, Controls", Game Developer, 2012-10-09. https://gamedeveloper.com/design/remaking-i-rayman-i-camera-character-controls — read 2026-12-17
- Scott Rogers, *Level Up!*, Wiley 2010, ch. 5 (O'Reilly). https://www.oreilly.com/library/view/level-up-the/9780470688670/ch05.html — read 2026-12-17 `[partial: excerpt]`
- Pluralsight, "Character, Controls, Camera: The 3Cs of Game Development", 2014-09-22. https://www.pluralsight.com/resources/blog/software-development/character-controls-camera-3cs-game-development — read 2026-12-17

### 2.6 Pillars check

**What it is.** 3–5 core elements or emotions the game is about. For each feature, ask: does it serve a pillar? If not, consider removing it.

**Source.** Max Pears, "Design Pillars: The Core of Your Game", Game Developer, 2017-10-12. https://gamedeveloper.com/design/design-pillars-the-core-of-your-game — read 2026-12-17

### 2.7 Rose / Thorn / Bud (LUMA Institute)

**What it is.** Sort observations into Rose (positive), Thorn (negative), Bud (potential). Steps: pick topic → diverse group → three colours of sticky notes → one observation per note → many notes; **no solutions at this stage**; timebox discussion.

**Good for:** quick first pass on the owner's raw reactions. **Bad for:** no causes, no priorities by itself.

**Source.** LUMA Institute, "Rose, Thorn, Bud". https://www.luma-institute.com/rose-thorn-bud/ — read 2026-12-17

### 2.8 Start / Stop / Continue (a.k.a. Keep/Stop/Start)

**What it is.** Retrospective: Start (add), Stop (wasteful), Continue (good, not yet habit). Vote, keep ≤3 actions, revisit the previous list next time.

**Good for:** reviewing the *process* (how agents built the slice), action-oriented. **Bad for:** not a product-quality lens.

**Source.** Mountain Goat Software (Mike Cohn), "A Simple Way to Run a Sprint Retrospective", last updated 2024-06-24. https://www.mountaingoatsoftware.com/blog/a-simple-way-to-run-a-sprint-retrospective — read 2026-12-17

### 2.9 Liz England, "The Door Problem"

**What it is.** Not a review method but a review *attitude*: a single door raises dozens of concrete design questions (can every door open? how does the player tell? what locks it? enemies through doors? multiplayer?), and many roles touch it, but the designer must decide how it works in play. Useful as a reminder to review concrete interactions, not only big ideas.

**Source.** Liz England, "The Door Problem", originally 2014-04-21, IGDA resources archive. https://igda.org/resources-archive/the-door-problem-2014/ — read 2026-12-17

### 2.10 "What went right / what went wrong" postmortems

**What it is.** Gamasutra/Game Developer postmortem format: intro, "what went right", "what went wrong", project data box. A study of 155 such postmortems found the most common "right" categories were game design (50%), process (43%), team (40%), art (39%); most common "wrong" were obstacles (37%), schedule (25%), process (24%), game design (22%). Recommendations: risk management; iterate and prototype to prove features before committing; avoid over-ambitious designs; avoid optimistic schedules.

**Sources.**
- Washburn, Sathiyanarayanan, Nagappan, Zimmermann, Bird, "'What Went Right and What Went Wrong': An Analysis of 155 Postmortems from Game Development", ICSE 2016 Companion. https://thomas-zimmermann.com/publications/files/washburn-icse-2016.pdf — read 2026-12-17

---

## 3. Playtest analysis and Games User Research

### 3.1 Observation first, opinion second

Steve Bromley (ex-PlayStation user researcher): measure how players *behave* against the designer's intended experience, not their general opinions; focus-group style "likes/dislikes" yields opinion, not usable data; a designer playing their own game and giving it a thumbs-up is biased and has no defined criteria; turn the intended reaction into testable hypotheses.

- Dovetail, "How to be a games user researcher with Steve Bromley", 2022-04-21. https://dovetail.com/outlier/how-to-be-a-games-user-researcher-with-steve-bromley/ — read 2026-12-17

### 3.2 Running a usability playtest and rating severity (Bromley)

1. Get the **design intent** first from designers/artists (what should players understand and do?).
2. Use broad tasks ("play through this bit"); reveal neither too little nor too much.
3. Stay quiet, observe, note unexpected behaviour; ask only neutral prompts ("what is happening now?").
4. Record the **impact** on the player.
5. **Severity:** start Low; go up one level for each "yes": must the player do this to progress? did the moderator have to step in? once overcome, did the player still not know how to avoid it next time? → Low / Medium / High / Critical.

- Steve Bromley, "Find usability issues in games with playtests", 2022-05-24. https://gamesuserresearch.com/find-usability-issues-in-games-with-playtests/ — read 2026-12-17

### 3.3 Structured playtest report (Bromley)

One-page summary (how did it go, in a lift) → context (why this study, why now) → issues grouped by mechanic or type, ordered by play sequence or severity → each issue as **cause / impact** (intended vs actual experience) → appendix with data → next steps (workshop, more research, retest).

- Steve Bromley, "How to write a games user research report", 2022-02-15 (modified 2023-05-04). https://gamesuserresearch.com/how-to-write-a-games-user-research-report/ — read 2026-12-17

### 3.4 Think-aloud and RITE (Microsoft)

RITE (Rapid Iterative Testing and Evaluation), defined by Medlock, Wixon, Fulton, Terrano, Romero (Microsoft games, 2002): like discount usability testing with think-aloud, but the team **fixes a problem as soon as it is identified and the fix is clear, sometimes after one participant**, and tests the changed build with the next players. Decision-makers sit on the research team. Risk (my inference): acting on one person's behaviour.

- Wikipedia, "RITE Method" (cites Medlock et al. 2002, UPA; Medlock et al. 2005 in *Cost-Justifying Usability*). https://en.wikipedia.org/wiki/RITE_Method — read 2026-12-17. Original UPA paper not opened `[not verified]`.

### 3.5 Asking questions without leading

- Schell Games, "The Definitive Guide to Playtest Questions", 2026-06-05: six open questions — most **Frustrating** moment, **Favourite** moment, something you **Wanted** to do but couldn't, **magic Wand** (change/add/remove), what were you **Doing**, how would you **Describe** it to a friend; neutral phrasing; ask during play and after. https://schellgames.com/blog/the-definitive-guide-to-playtest-questions-for-video-game-playtesters — read 2026-12-17
- Filip Wiltgren, "A simple way to get great playtesting feedback", Game Developer, 2016-02-17: ask "how did the game make you feel?", dig into when/where the feeling started, cluster feelings, **playtesters identify problems, designers decide fixes**. https://gamedeveloper.com/design/a-simple-way-to-get-great-playtesting-feedback — read 2026-12-17

### 3.6 Heuristic evaluation for games (HEP → PLAY) and Nielsen-style method

- **HEP** (Desurvire, Caplan, Toth, CHI 2004): 43 heuristics in four groups — Game Play (16), Game Story (8), Game Mechanics (7), Game Usability (12). On an early Flash prototype, HEP found *more* issues than four 2-hour think-aloud sessions, especially general/story issues; user testing found specific observed problems (terminology, boredom, pacing). Conclusion: heuristics are best early; user testing remains essential. https://hci.rwth-aachen.de/materials/conferences/CHI2004/2p1509.pdf — read 2026-12-17
- **PLAY** (Desurvire & Wiberg, 2009, Springer LNCS): refined heuristics, derived from high/low Metacritic games, 54 gamers rated 116 candidate heuristics; meant for early design and between formal playtests. https://link.springer.com/doi/10.1007/978-3-642-02774-1_60 — read 2026-12-17 (abstract)
- **How to run a heuristic evaluation** (Kate Moran & Kelley Gordon, NN/g, 2023-06-25): prepare and scope → **3–5 evaluators work independently**, hidden from each other, ~1–2 h → consolidate with affinity grouping, discuss agreement/disagreement and priority. A violated heuristic is not always a problem to fix. https://www.nngroup.com/articles/how-to-conduct-a-heuristic-evaluation/ — read 2026-12-17

**Fit:** this is the method most natural for agents — several independent agent evaluators, each with the same heuristic list, then consolidation.

### 3.7 First-time user experience (FTUE)

PlaytestCloud: FTUE is the player's first experience; you rarely get a second chance. Check entry speed to real play, friction before play, mechanics taught in play not text, clear next step after the first success, early sense of value. (No author/date on page.) https://blog.playtestcloud.com/first-time-user-experience-can-make-or-break-your-game/ — read 2026-12-17. A Bournemouth University FTUE paper (https://eprints.bournemouth.ac.uk/32321/1/ftue240418.pdf) was blocked by bot protection `[not verified]`.

### 3.8 Studio GUR labs (Ubisoft)

Game Informer, 2016-03-15: Ubisoft's user research labs (13 at the time) — community playtesters, ergonomics, telemetry (heat maps, pathing), eye tracking, a feedback logger with 10-second clips; reports go to developers, who keep creative control and are not obliged to implement. Example: players found map travel too slow → beast riding added late in Far Cry Primal. https://gameinformer.com/b/news/archive/2016/03/15/far-cry-primals-beast-riding-was-added-late-in-development-because-of-ubisofts-user-research-group — read 2026-12-17

### 3.9 Playcentric design (Tracy Fullerton)

*Game Design Workshop: A Playcentric Approach*, 5th ed., A K Peters/CRC 2024: emotion-focused experience goals; prototype → playtest → revise; a dedicated playtesting chapter. https://www.routledge.com/Game-Design-Workshop-A-Playcentric-Approach-to-Creating-Innovative-Games/Fullerton/p/book/9781032607009 — read 2026-12-17 (publisher page only)

---

## 4. Vertical slices: purpose, acceptance, pitfalls

### 4.1 What a slice is meant to prove

- **Riot:** a representative gameplay slice of the risky innovations plus playtest evidence the audience enjoys it (see 1.4).
- **Pre-production outputs** (Harry Florencio, Game Developer, 2022-02-04): a vertical slice as "the gameplay validation", guided by pillars; several prototypes per core system first; a defined pipeline with acceptance criteria per stage; living documentation (in Definition of Done); estimates and a timebox, and knowing when to stop iterating. https://www.gamedeveloper.com/game-platforms/what-you-should-take-out-of-pre-production — read 2026-12-17
- **Xsolla** (2021-10-10, updated 2024-06-27): a fully playable portion showing the intended experience, assets near final; must answer "What is this game? How does it play? Does it deliver the intended experience? Can it be completed at scale?"; pitfalls: lopsided slice ("missing layers or too much frosting"), slice that doesn't match the pitch, relying on presenter-guided play — it must stand on its own. https://xsolla.com/blog/funding-101-the-impact-of-the-vertical-slice — read 2026-12-17
- **Publisher bar** (Alex Beck, Substack, 2026-02-27, after 500+ pitches in 2025): near-final look/feel, complete loops, essential UI final, in-game tutorial, game feel convincing; pitfalls: placeholders, missing basics (settings), soft locks (test it 10× yourself plus one newcomer), disconnected systems shown in isolation, competence without an "X factor". https://beckinteractivepartners.substack.com/p/the-vertical-slice-meta-part-1-we — read 2026-12-17

### 4.2 Critiques of the vertical slice

- **Ron Gilbert** (Grumpy Gamer, 2011-07-08): vertical slices are "a dumb way to build a game"; build prototypes for risky gameplay/tech instead; games are iterative, built up like a painting, not finished section by section. https://grumpygamer.com/vertical_slice — read 2026-12-17
- **Clinton Keith** (Game Developer, 2011-12-01): the term means different things; his meaning: develop a feature far enough to learn its value, then adjust the plan — "the plan won't tell you how fun something is: the game will". Suggests "game increment". https://gamedeveloper.com/design/why-we-should-stop-saying-vertical-slices- — read 2026-12-17

### 4.3 Polish masking problems

- Spry Fox delays art so style doesn't hide core problems (1.10).
- Experimental Gameplay Project: "theming can't rescue weak design", though polish improves good design (1.10).
- Vertical-slice crunch: no primary studio source opened today `[not verified]`.

### 4.4 Deciding what carries forward ("kill / keep / change")

No single primary source using the exact phrase "kill, keep, change" was found `[not verified]`. The pattern appears across sources in other words: Riot (continue / retry with better execution / pivot or cancel), Supercell (fixable? → keep; else kill and share lessons), Valve and Faliszek (cut favoured features when tests say so), Spry Fox (kill weak prototypes, sometimes after months).

---

## 5. Lessons across a series of prototypes; AI-made prototypes

### 5.1 Journals, archives, decision logs

- **Game-a-week journal** (Rami Ismail, 2014): per game, made / went right / went wrong / was interesting (1.10).
- **Per-prototype postmortems** (Experimental Gameplay Project, 2005) and **prototype archive** (Gingold & Hecker, 2006) (1.10).
- **Supercell**: cross-case pattern analysis of failures (1.3).
- **Design-decision archive format** (David Bailly, GameDev.net, 2019-02-03): short tagged bullets — Postulate, Assessment, Question, Problem, Risk, Flag, Intention, Opportunity, Solution, Idea, Argument for/against, Note, **Decision** — so the decision path is kept and solved problems aren't reintroduced. https://gamedev.net/tutorials/game-design/a-simple-format-to-archive-design-decisions-r5049 — read 2026-12-17
- **Reflection at Design Actualization (RDA)** (Bhatnagar, He, Ahmed, Lucero, Hämäläinen; Aalto/UCL; written 2025-09-01, ACM 2026): editor plugin that, each time the designer runs a test, asks for **intent and expectation before** the run, records video, then asks **how the run compared and next steps after**; compiles per-day/per-tag summaries. A strong model for "expectation vs outcome" logging. https://arxiv.org/html/2602.12887v1 — read 2026-12-17

### 5.2 Reviewing AI-generated or rapid prototypes

- **"The Ink Splotch Effect: A Case Study on ChatGPT as a Co-Creative Game Designer"** (Anjum, Li, Law, Charity, Togelius; FDG 2024; arXiv 2024-03-04): base game vs human-designed vs ChatGPT-designed variants in three genres; 45 respondents blind-ranked them on overall preference, **game feel, innovation, thematic cohesion, interesting abilities, visual presentation**. Human-designed won nearly everywhere; AI ideas were rated interesting/innovative, but the AI misread context (3D code for 2D game, real-time actions in a turn-based game) and gave vague game-feel guidance. Takeaway for us: review AI-built slices separately on *novelty* and on *feel/cohesion*, and check context errors explicitly. https://arxiv.org/html/2403.02454v1 — read 2026-12-17
- No studio-practice source on "how to review an agent-built prototype" was found `[not verified]`.

---

## 6. Freely licensed images (Wikimedia Commons)

| Image | Shows | License | File page | Direct file |
|---|---|---|---|---|
| Mda framework.png | MDA from designer and player perspectives | Public domain (per Commons metadata; author Nlightcho) | https://commons.wikimedia.org/wiki/File:Mda_framework.png | https://upload.wikimedia.org/wikipedia/commons/9/9b/Mda_framework.png |
| Prozessschritte Usability-Testing.png | Steps of usability testing (German labels) | CC BY-SA 4.0 (author Stefanie Gerth) | https://commons.wikimedia.org/wiki/File:Prozessschritte_Usability-Testing.png | https://upload.wikimedia.org/wikipedia/commons/5/53/Prozessschritte_Usability-Testing.png |

Other candidates found by Commons search but whose license was not confirmed today (API rate-limited) `[not verified]`: "File:Usability Lab 01.jpg", "File:Trainyard game - prototype screenshot dated 2009 May.png" (prototype evolution screenshots), "File:Lemmings Prototype (8755200225).jpg".

**Local copies:** the download of both files was refused by Wikimedia with "Too many requests" on 2026-12-17. The folder `images/` next to this note is ready; re-download on the next pass so the pictures are kept locally.

---

## 7. Recommendation for a solo dev + agents reviewing a slice after the owner playtested it

### 7.1 The situation, and what it rules in and out

- One owner plays; agents built the slice and review it. There is no pool of fresh players, so Valve/Naughty Dog-style statistics are out. The owner is also not a neutral tester (Bromley: own-game thumbs-up is biased), but the owner's *reactions* are the real signal — they are the only player.
- Agents are good at reading code, comparing against stated intent, applying checklists independently, and keeping records. They are bad at *feeling* the game (Ink Splotch: AI weak on game feel and context).
- So: the owner supplies **observed experience**, agents supply **structure, diagnosis and memory**, and the owner **decides**.

### 7.2 Recommended combination

1. **Braintrust rule as the frame** (Pixar): agent reviewers are candid but have **no authority**; the owner decides. Notes describe problems; fixes are proposed separately and marked as proposals (Wiltgren: testers find problems, designers decide fixes; LUMA: no solutions in the sorting pass).
2. **Hypotheses before play** (Valve, Riot, RDA): each slice states 3–6 questions it must answer ("Does snapping a barrel onto a receiver feel satisfying within 2 tries?"). The review answers them yes / no / unclear with evidence.
3. **Owner reaction capture, lightly structured** (Schell Games six questions + Rose/Thorn/Bud): right after playing, the owner's raw words, sorted into Rose/Thorn/Bud, with the six questions as prompts. Keep the owner's words verbatim.
4. **Observed issues with cause/impact and severity** (Bromley): turn each Thorn into an issue: intended vs actual, cause, impact, severity via the three yes/no questions.
5. **Independent agent heuristic pass** (NN/g + HEP/PLAY, adapted): 3 agents, each alone, using the same short lens list, then consolidate. The lens list for a hands-on bench: **3Cs** (hands, camera, input), **Swink's six layers** (input, response, context, polish, metaphor, rules), **MDA target aesthetics** (likely Sensation, Expression, Fantasy, Discovery), **core loop** (pick part → fit → test → modify), **pillars** check, and **FTUE** (first 60 seconds).
6. **Decision per element: keep / change / cut** (Riot continue-retry-pivot; Supercell fixable?; Spry Fox art-delay warning against polish masking). Separate "bad execution" from "bad idea".
7. **Process retro for the agents** (Start/Stop/Continue): how the build went, not the game.
8. **Lessons register across slices** (Rami's journal, EGP per-prototype postmortem, Bailly decision tags, Supercell pattern analysis): append-only, one entry per slice, plus a periodic cross-slice pattern pass.

Why this mix: every piece either works with one player or is done by agents without players; it keeps the owner's experience primary and agents' opinions secondary; it gives comparable records across slices.

### 7.3 Review template (sections)

```
# Slice review — <slice name>, <date>
Status: decision pending owner | decided
Reviewer roles: owner (decides), agents A/B/C (no authority)

## 0. One-paragraph summary
How it went, in a lift. Top 3 issues. Overall: keep / change / cut (proposal).

## 1. Context
What this slice was meant to prove and why now. Build/commit, how it was played
(machine, resolution, input), time played. Pillars in force.

## 2. Hypotheses (written BEFORE the owner played)
| # | Question the slice must answer | Expected | Result (yes/no/unclear) | Evidence |

## 3. Owner's reactions (verbatim, not edited)
- Raw notes / voice transcript / screenshots (timestamped)
- Six prompts: most frustrating / favourite / wanted to do but couldn't /
  magic wand / what were you doing / how would you describe it to a friend
- Sorted: Rose (works) / Thorn (doesn't) / Bud (potential). No fixes here.

## 4. Issues (from Thorns + observation)
| ID | Where (step in play) | Intended experience | What happened | Cause (suspected) | Impact | Severity L/M/H/C |
Severity: start Low; +1 for each yes — needed to progress? had to stop/ask?
still unclear how to avoid next time?

## 5. Agent lens pass (each agent independently, then merged)
- 3Cs: hands / camera / controls
- Game feel: input, response, context, polish, metaphor, rules
- MDA: target aesthetics vs what the owner's words show
- Core loop: pick → fit → test → modify; is each step clear, responsive, rewarding?
- First 60 seconds (FTUE): time to first meaningful action, friction, teaching in play
- Pillars: does each feature serve one? List features that serve none.
- AI-build checks: context errors (wrong genre/scale assumptions), placeholder
  or polish hiding a weak mechanic, disconnected systems
Disagreements between agents listed, not resolved.

## 6. Proposals (clearly marked as proposals)
Per issue: options, cost, which hypothesis it serves. Owner picks.

## 7. Decision per element (owner)
| Element | Keep / Change / Cut | Why | Carries to next slice? |

## 8. Process retro (agents' build process)
Start / Stop / Continue — max 3 actions.

## 9. Lessons register entry (append to the cross-slice register)
Made / went right / went wrong / was interesting.
Decision tags: Question, Problem, Risk, Intention, Decision.
Pattern check: does this repeat a lesson from an earlier slice?
```

---

## 8. Source list (opened 2026-12-17 unless marked)

1. Hunicke, LeBlanc, Zubek — MDA paper. https://users.cs.northwestern.edu/~hunicke/MDA.pdf
2. Wikipedia — MDA framework. https://en.wikipedia.org/wiki/MDA_framework
3. Ambinder — Valve's Approach to Playtesting (GDC 2009). https://cdn.fastly.steamstatic.com/apps/valve/2009/GDC2009_ValvesApproachToPlaytesting.pdf
4. GMTK — Valve's "Secret Weapon" (2023-05-24). https://gmtk.substack.com/p/valves-secret-weapon
5. Faliszek — Playtesters Aren't Idiots (2008-08-07). https://www.gamedeveloper.com/game-platforms/valve-s-faliszek-playtesters-aren-t-idiots-it-s-you
6. Double Fine prototyping vote (2012-11-19). https://gamedeveloper.com/business/double-fine-s-unique-prototyping-process-puts-itself-to-the-vote
7. Kotaku — Tim Schafer / Double Fine (2012-11-22). https://kotaku.com/tim-schafer-wants-you-to-know-how-double-fine-makes-its-5962652
8. Supercell ruthless production (2016-03-16). https://gamedeveloper.com/business/quality-is-worth-killing-for-supercell-s-ruthless-approach-to-production
9. Supercell — Learning from failures (2026-01-15). https://supercell.com/en/news/learning-from-failures/
10. Riot — Prototype: Building a Game's Substance (2020-06-18). https://www.riotgames.com/en/r-and-d-office/prototype-building-a-games-substance
11. Riot UX — early-stage R&D (2019-04-11) [partial]. https://medium.com/riot-games-ux-design/ux-superpowers-applied-in-early-stage-games-r-d-59827082524d
12. Uncharted 2 playtesting (2010-03-18). https://gamedeveloper.com/game-platforms/in-depth-how-planning-derailed-playtesting-redeemed-i-uncharted-2-i-
13. Insomniac — Ted Price interview (2008-11-14). https://www.gamedeveloper.com/business/peeking-inside-insomniac-a-conversation-with-ted-price
14. Overwatch development process (2017-11-09). https://www.gamedeveloper.com/business/pulling-back-the-curtain-on-i-overwatch-s-i-development-process
15. Blizzard core design concepts (2010-03-11). https://www.gamedeveloper.com/game-platforms/gdc-blizzard-s-core-game-design-concepts
16. GDC Vault — Improving the Culture of Critique (2017) [abstract]. https://www.gdcvault.com/play/1024017/Improving-the-Culture-of-Critique
17. Catmull — Inside the Pixar Braintrust (2014-03-12). https://www.fastcompany.com/3027135/inside-the-pixar-braintrust
18. Stanford — Inside the Braintrust transcript. https://stvp.stanford.edu/wp-content/uploads/sites/3/2024/09/inside-the-braintrust-transcript.pdf
19. Rami Ismail — Game A Week (2014-02-26). https://www.gamedeveloper.com/audio/game-a-week-getting-experienced-at-failure
20. Rami Ismail — Ask Rami: Prototyping Pros (2024-03-09) [partial]. https://ltpf.ramiismail.com/ask-rami-prototyping-pros/amp
21. Weird beauty of game prototypes (2018-06-25). https://gamedeveloper.com/design/appreciating-the-weird-beauty-of-game-prototypes
22. Vlambeer — Art of Screenshake report (2014-01-02). https://gamedeveloper.com/design/vlambeer-co-founder-shares-advice-on-building-better-action-games
23. Tom Francis — choosing Heat Signature (2014-08-07). https://gamedeveloper.com/design/how-i-gunpoint-i-dev-tom-francis-settled-on-his-next-commercial-game
24. Spry Fox way (2014-07-08). https://www.gamezebo.com/game-development/make-games-the-spry-fox-way/
25. EGP — How to Prototype a Game in Under 7 Days (2005-10-26). https://www.gamedeveloper.com/game-platforms/how-to-prototype-a-game-in-under-7-days
26. EGP — Fall 2005 postmortem PDF. https://www.etc.cmu.edu/projects/experimentalgameplay/images/ExperimentalGameplayPostmortem.pdf
27. Gingold & Hecker — Spore prototyping MIGS (2006-11-08). https://www.gamedeveloper.com/game-platforms/migs-keynote-gingold-hecker-on-i-spore-i-prototyping
28. Schell — Book of Lenses, publisher page (3rd ed.). https://www.routledge.com/The-Art-of-Game-Design-A-Book-of-Lenses-Third-Edition/Schell/p/book/9781138632059
29. CIRCA — Schell lenses summary. https://circa.cs.ualberta.ca/index.php/CIRCA:The_Art_of_Game_Design_-_Jesse_Schell
30. Schell GDC09 slides [partial]. https://web.cs.wpi.edu/~rich/courses/imgd4000-d09/lectures/schell-GDC09.pdf
31. Swink — Game Feel: The Secret Ingredient (2007-11-23). https://www.gamedeveloper.com/design/game-feel-the-secret-ingredient
32. Elsevier — Game Feel book page (2009). https://shop.elsevier.com/books/game-feel/swink/978-0-12-374328-2
33. Liz England — Game Feel review (2015-08-26). https://lizengland.com/blog/review-game-feel-by-steve-swink/
34. Brazie — Core loops (2023-10-06). https://gamedesignskills.com/game-design/core-loops-in-gameplay/
35. Chemistry of Game Design (2007-07-19) [partial]. https://www.gamedeveloper.com/pc/feature-the-chemistry-of-game-design-
36. McEntee (Ubisoft) — Remaking Rayman 3Cs (2012-10-09). https://gamedeveloper.com/design/remaking-i-rayman-i-camera-character-controls
37. Rogers — Level Up! ch. 5 [partial]. https://www.oreilly.com/library/view/level-up-the/9780470688670/ch05.html
38. Pluralsight — 3Cs (2014-09-22). https://www.pluralsight.com/resources/blog/software-development/character-controls-camera-3cs-game-development
39. Pears — Design pillars (2017-10-12). https://gamedeveloper.com/design/design-pillars-the-core-of-your-game
40. LUMA — Rose, Thorn, Bud. https://www.luma-institute.com/rose-thorn-bud/
41. Mountain Goat — Start/Stop/Continue (upd. 2024-06-24). https://www.mountaingoatsoftware.com/blog/a-simple-way-to-run-a-sprint-retrospective
42. England — The Door Problem (2014-04-21). https://igda.org/resources-archive/the-door-problem-2014/
43. Washburn et al. — 155 postmortems (ICSE 2016). https://thomas-zimmermann.com/publications/files/washburn-icse-2016.pdf
44. Bromley interview, Dovetail (2022-04-21). https://dovetail.com/outlier/how-to-be-a-games-user-researcher-with-steve-bromley/
45. Bromley — usability playtests (2022-05-24). https://gamesuserresearch.com/find-usability-issues-in-games-with-playtests/
46. Bromley — GUR report (2022-02-15). https://gamesuserresearch.com/how-to-write-a-games-user-research-report/
47. Wikipedia — RITE Method. https://en.wikipedia.org/wiki/RITE_Method
48. Schell Games — playtest questions (2026-06-05). https://schellgames.com/blog/the-definitive-guide-to-playtest-questions-for-video-game-playtesters
49. Wiltgren — simple playtest feedback (2016-02-17). https://gamedeveloper.com/design/a-simple-way-to-get-great-playtesting-feedback
50. Desurvire, Caplan, Toth — HEP (CHI 2004). https://hci.rwth-aachen.de/materials/conferences/CHI2004/2p1509.pdf
51. Desurvire & Wiberg — PLAY (2009). https://link.springer.com/doi/10.1007/978-3-642-02774-1_60
52. NN/g — How to conduct a heuristic evaluation (2023-06-25). https://www.nngroup.com/articles/how-to-conduct-a-heuristic-evaluation/
53. PlaytestCloud — FTUE. https://blog.playtestcloud.com/first-time-user-experience-can-make-or-break-your-game/
54. Game Informer — Ubisoft user research / Far Cry Primal (2016-03-15). https://gameinformer.com/b/news/archive/2016/03/15/far-cry-primals-beast-riding-was-added-late-in-development-because-of-ubisofts-user-research-group
55. Fullerton — Game Design Workshop 5th ed. (2024). https://www.routledge.com/Game-Design-Workshop-A-Playcentric-Approach-to-Creating-Innovative-Games/Fullerton/p/book/9781032607009
56. Florencio — What you should take out of pre-production (2022-02-04). https://www.gamedeveloper.com/game-platforms/what-you-should-take-out-of-pre-production
57. Xsolla — Funding 101: vertical slice (2021-10-10 / 2024-06-27). https://xsolla.com/blog/funding-101-the-impact-of-the-vertical-slice
58. Beck — The Vertical Slice Meta Part 1 (2026-02-27). https://beckinteractivepartners.substack.com/p/the-vertical-slice-meta-part-1-we
59. Gilbert — Vertical Slice (2011-07-08). https://grumpygamer.com/vertical_slice
60. Keith — Why we should stop saying vertical slices (2011-12-01). https://gamedeveloper.com/design/why-we-should-stop-saying-vertical-slices-
61. Bailly — Archive design decisions (2019-02-03). https://gamedev.net/tutorials/game-design/a-simple-format-to-archive-design-decisions-r5049
62. Bhatnagar et al. — RDA (2025/2026). https://arxiv.org/html/2602.12887v1
63. Anjum et al. — The Ink Splotch Effect (2024). https://arxiv.org/html/2403.02454v1

**Could not open / not verified:** Chris Hecker "Advanced Prototyping" page (site down); Bournemouth FTUE paper (bot block); Medlock et al. RITE original paper (not opened); any primary source for a Blizzard "strike team critique" meeting format, Insomniac vertical-slice review format, game studios citing the Pixar Braintrust, a "kill/keep/change" named method, vertical-slice crunch, and studio practice for reviewing agent-built prototypes.
