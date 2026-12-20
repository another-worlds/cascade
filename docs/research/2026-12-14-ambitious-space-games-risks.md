# ПВ-003. What ambitious space sims and sandbox MMOs risk (Чем рискуют амбициозные космосимы и песочницы-MMO)

Status: draft, 2026-12-14; copied into the repository 2026-12-20. Source: the Claude project folder, `cascade/review/notes/2026-12-14-vision-research.md`. The text below is the full Russian text, unchanged except that nothing was changed. Explanation, not norm: rules live in [../rules/](../rules/README.md), decisions in [../decisions/](../decisions/README.md); «what we take» is a proposal until Alex's word or an ADR ([README](README.md), rule 6).

| Field | Value |
| --- | --- |
| ID | ПВ-003 |
| Created | 2026-12-14 |
| Domain | vision |
| Also | — |
| Tags | vision-and-scale |
| In one line | The risks that sank or slowed ambitious space sims and sandbox MMOs, and what follows for Cascade; text in English |

---

## Vision research: industry evidence for an ambitious first-person space sim / sandbox MMO (полный текст)

Compiled 2026-12-14. Every finding below comes from a page that was actually opened in this session. "Read: full" means the whole page was fetched and read (through the fetch tool's extraction). "Read: partial" means the page was cut off or only part of it was reachable. Quotes are as given on the page. Where a source is a secondary report and not the developer, that is said.

---

## 1. Scope failures of ambitious space / MMO projects

1. **Star Citizen passed $1B in funding about 14 years after its announcement and still has no release date. Both titles were first planned for 2014.**
   - Quote: "Star Citizen has just crossed $1 billion in total funding, and there's still no release date in sight" / "with both titles originally carrying a 2014 release window" / Squadron 42 "aiming for a release sometime in 2026, but there's no concrete release date."
   - URL: https://www.tomshardware.com/video-games/pc-gaming/star-citizen-reaches-usd1-billion-in-lifetime-funding-14-years-after-the-project-was-first-announced-game-still-in-early-access-with-no-release-window-including-squadron-42-campaign
   - Read: full

2. **Former staff named feature churn and stretch-goal scope growth as root causes of Star Citizen's delays.**
   - Quote: development "has been characterized by an abnormally high number of features added and scrapped"; player skeletons were scrapped and redone seven times. Roberts linked scope growth to funding: "as things went on and the stretch goals kept getting hit…". A staffer also said: "It's hard for 200 people to create the content Chris envisions at the quality bar that he expects."
   - URL: https://kotaku.com/why-star-citizen-is-taking-so-long-1724835913
   - Read: full. This is a 2015 investigation. Roberts disputes some of the claims.

3. **Star Citizen's seamless-MMO tech had to be built as a strict chain of prerequisites, and each link took about a year.** The order was client object-container streaming (2018), then server-side OCS (end of 2019), then entity authority transfer (2020), then the replication layer and persistent streaming (2021), then a static mesh, and only after that a dynamic mesh.
   - Quote: OCS was "the very first step towards server meshing"; "server nodes in the mesh will need to stream entities in/out dynamically."
   - URL: https://api.star-citizen.wiki/comm-links/18397 (mirror of the official RSI "Server Meshing and Persistent Streaming Q&A" comm-link)
   - Read: partial. The first 100k of 120k characters were read.

4. **When server meshing finally shipped in Alpha 4.0 (Dec 2024), the per-server cap went from 100 to 500 players.**
   - Quote: "the maximum number of players supported per server has shot up from 100 to 500"
   - URL: https://www.pcgamer.com/uk/games/11-years-and-usd750-million-later-star-citizen-now-has-a-new-star-system-and-mmo-scale-server-sizes/
   - Read: full

5. **Worlds Adrift (SpatialOS) closed because the team spent its effort making the tech work instead of making the game. Bossa said the tech itself was not to blame.**
   - Quote: "all our work went into making the game work rather than making it the experience we wanted it to be"; "Creating an MMO like Worlds Adrift is a huge financial commitment"; "no longer commercially viable." Bossa's GM said: "I don't think we would pin the success or failure of the game on that technology."
   - URLs: https://gamedeveloper.com/business/bossa-shutting-down-i-worlds-adrift-i-says-game-is-no-longer-commercially-viable- (read: full); https://www.pcgamesinsider.biz/news/69671/bossa-doesnt-blame-improbable-for-worlds-adrifts-cancellation/ (read: full)

6. **Mavericks: Proving Grounds, a 1,000-player SpatialOS game, ended when the studio went into administration days after a new alpha test.**
   - Quote: "due to insufficient funding, the development of the Mavericks: Proving Grounds game has now ceased."
   - URL: https://pcgamer.com/the-1000-player-battle-royale-game-mavericks-proving-grounds-is-canceled
   - Read: full
   - Related: a report on a third small SpatialOS studio (Spilt Milk, *Lazarus*) said running costs for licences, servers and constant updates created "eine gefährliche finanzielle Situation für das kleine Studio." URL: https://mein-mmo.de/en/another-mmo-using-the-wonder-technology-spatialos-is-being-shut-down-what-is-going-on,379672 (read: full; secondary press)

7. **Dual Universe built single-shard tech but closed its official servers about 3 years after launch, with a thin player base. Only a player-hosted standalone version survives.** The timeline was a 2016 Kickstarter (€565,983), alpha in 2017, beta in 2020, launch on 27 Sep 2022 and server shutdown on 27 Aug 2025.
   - Quote: built on "CSSC (Continuous Single-Shard Cluster) technology… all players interact in a single world." Press analysis blamed problems with the in-game economy, limited things to do and infrequent content updates. Steam rating was 51% positive, with about a dozen concurrent Steam users.
   - URLs: https://en.wikipedia.org/wiki/Dual_Universe (read: full); https://mein-mmo.de/en/scifi-mmo-wanted-to-compete-with-star-citizen-announces-its-end-after-just-3-years-now-players-are-supposed-to-keep-it-alive,1514369 (read: full; the developer statement gives no reason, and the causes come from the press's own analysis)

8. **Chronicles of Elyria raised over $7.7M (about $1.36M of it on Kickstarter in 2016) and then stopped development because the studio ran out of money.**
   - Quote: "Soulbound Studios has officially run out of money." A class action followed in April 2020 and was dismissed in Oct 2022.
   - URL: https://en.wikipedia.org/wiki/Chronicles_of_Elyria
   - Read: full

9. **No Man's Sky: a team of about 6 developers over-promised before launch, then recovered by staying quiet and shipping updates.**
   - Quote: "there were only about six developers on it"; "We've learned the hard way to not encourage guesswork"; "I wish we could have just come out of nowhere and shown the game a couple of weeks before launch." Murray also said: "we shared way too much information… We shared it too early."
   - URLs: https://kotaku.com/the-unexpected-success-of-no-man-s-sky-1833920840 (read: full); https://www.tweaktown.com/news/62569/hello-games-mans-sky-launch-shared-much-info/index.html (read: full; secondary report of a Waypoint interview)

---

## 2. Small-team MMO advice and the cost of adding networking late

1. **A Guild Wars 2 server developer said "massive" is a different kind of problem, not just a bigger one.**
   - Quote: "a difference in quantity can often mean a difference in *kind*"; "It takes half a dozen dedicated programmers just to write the servers for Guild Wars 2"; hosting is "in the tens of thousands of dollars a month range"; "Microseconds of sloppily implemented code turn into milliseconds of delay when scaled across thousands of players."
   - URL: https://www.gamedev.net/tutorials/business/production-and-management/why-you-shouldnt-be-making-an-mmo-r3160
   - Read: full

2. **The LEGO Universe lead left MMOs because of cost, duration and single-bet risk.**
   - Quote: "LEGO Universe, took five years, around 250 people"; "These projects were each never shorter than four-to-five years of calendar time"; "This kind of effort will eat your soul and send you to an early grave."
   - URL: https://kotaku.com/lego-universe-developer-i-will-never-make-an-mmo-again-5803598
   - Read: full

3. **Epic's official Unreal guidance is to build gameplay with multiplayer in mind from the start, because retrofitting means combing through the whole project.**
   - Quote: "you should build all of your gameplay with multiplayer in mind from the start of your project"; "refactoring a codebase that you have already built without networking will require you to comb through your entire project."
   - URL: https://dev.epicgames.com/documentation/en-us/unreal-engine/networking-overview-for-unreal-engine
   - Read: full

4. **Glenn Fiedler: deterministic lockstep sends only inputs, but it needs bit-exact determinism, and the slowest input stalls everyone.**
   - Quote: "bandwidth is proportional to the size of the input, not the number of objects in the simulation"; determinism must be "Exact down to the bit-level"; floating-point differences "make it almost impossible to guarantee determinism for floating point calculations" across compilers and platforms.
   - URL: https://gafferongames.com/post/deterministic_lockstep/
   - Read: full

5. **Factorio, a shipped deterministic-lockstep game, shows what that costs in practice: desyncs, latency set by the slowest peer, and dedicated debug tooling.**
   - Quote: lockstep "is limited by the slowest player"; "If any computer does something ever-so-slightly different, a desynchronization (desync) occurs"; "making a fully deterministic game is not easy." Factorio ships desync reports that contain "the game state from the server and the client."
   - URLs: https://factorio.com/blog/post/fff-76 (read: full); https://factorio.com/blog/post/fff-188 (read: full)

6. **Gabriel Gambetta: use an authoritative server and never trust the client. Latency is physics, and handling it takes client prediction.**
   - Quote: "Always assume the worst – that players *will* try to cheat"; "a lag of half a second isn't just noticeable, it actually makes the game unplayable."
   - URL: https://www.gabrielgambetta.com/client-server-game-architecture.html
   - Read: full

7. **A real retrofit: Teardown added multiplayer after release. They synced destruction as deterministic commands, not as data, and capped join-in-progress.**
   - Quote: "We knew from the start that we couldn't synchronize destruction by sending voxel data over the network"; clients apply commands "in exactly the same way and order on all machines"; physics "still use traditional state synchronization." They also disable join-in-progress after many changes because "it would take forever to join."
   - URL: https://80.lv/articles/teardown-developer-breaks-down-multiplayer-and-voxel-destruction-tech
   - Read: full

8. **Indie example (Digitanks, 2010): multiplayer was estimated at an order of magnitude harder. It was added only after playtest demand, and the design was cut to turn-based to keep it manageable.**
   - Quote: "Multiplayer games are much more difficult to develop and test by an order of magnitude"; 88% of 13 respondents would not buy without online play.
   - URL: https://www.gamedeveloper.com/business/multiplayer-is-hard
   - Read: full. This is a small-sample blog.

---

## 3. Vertical slice, first playable and "find the fun"

1. **Mark Cerny's "Method": pre-production makes a game *design*, not a game. It ends with a publishable-quality First Playable of two levels, and greenlight happens there.**
   - Quote: "you are not making a game… you are making a game design"; First Playable = "two levels", "all local features", "publishable quality"; "greenlight is at first playable"; "Your project will not miraculously get better during Production!"
   - URL: https://www.slideshare.net/holtt/cerny-method
   - Read: partial. The first 100k of 112k characters were read. These are bullet slides, not a transcript.

2. **Valve (GDC 2009): treat designs as hypotheses and playtests as experiments. Get data early and often.**
   - Quote: "Game designs are hypotheses → Playtests are experiments → Evaluate designs off playtest results → Repeat"; "Get data early, get data often"; "We don't know what's best (players do)"; "Do your QA early."
   - URL: https://cdn.fastly.steamstatic.com/apps/valve/2009/GDC2009_ValvesApproachToPlaytesting.pdf
   - Read: full

3. **Valve, Half-Life 2 process (GDC 2006): playtest in 1–2 week increments starting from rough gameplay. Late playtests are worth less.**
   - Quote: "Use 1-2 week increments"; "Longer results in churn and flail"; "Use playtest results to drive production!"; "Late playtesting is less valuable… It's too late to make substantive changes."
   - URL: https://cdn.fastly.steamstatic.com/apps/valve/2006/GDC2006_HL2DesignProcess.pdf
   - Read: full

4. **CMU Experimental Gameplay Project: 50+ games in a semester on hard 7-day limits. Build the core mechanic as a "toy" first, with no goals, and drop dead ends fast.**
   - Quote: "Extra slop time tends to yield diminishing returns"; "recognize dead-end game ideas, cut your losses and move on."
   - URL: https://www.gamedeveloper.com/game-platforms/how-to-prototype-a-game-in-under-7-days
   - Read: full

5. **Breath of the Wild's systemic open world was prototyped first as an 8-bit, NES-style game to test the core rules.**
   - Quote: "created an 8-bit, NES-style prototype"
   - URL: https://gamedeveloper.com/design/forging-i-zelda-i-s-future-by-revisiting-its-past
   - Read: full. This is a GDC 2017 talk report.

6. **Teardown went "tech first": it was a voxel-destruction sandbox for a long time, the team nearly abandoned it, and the game was found later.**
   - Quote: it "really started just as a technology experiment with voxels" but "we didn't know what to do with it"; it was for a long time "just a voxel destruction sandbox."
   - URL: https://www.techradar.com/gaming/consoles-pc/teardown-devs-top-priority-is-always-physics-the-game-can-come-later
   - Read: full. This is a counter-example: tech-first worked here, but only after several prototypes and a near-abandonment.

---

## 4. Diegetic / in-world UI and "always in the body"

1. **Dead Space (GDC 2013, Dino Ignacio): the diegetic UI was meant to remove the player's "wall of safety". Health, inventory, weapon selector and locator all moved into the world, over several iterations.**
   - Quote: the UI "was meant to remove a wall of safety between the player and the game."
   - URL: https://gamedeveloper.com/design/video-designing-i-dead-space-i-s-immersive-user-interface
   - Read: full. This is a summary page for the GDC Vault video. The talk itself was not watched.

2. **The academic framing comes from Fagerholt & Lorentzon (Chalmers/DICE, 2009). Diegetic UI is what characters in the world can perceive. Readability risk shows up in their examples.**
   - Quote: "diegetic elements in games are those elements that are part of the internal world of the game." Heavy Rain is cited as making information harder to see as the character's mental state changes.
   - URL: https://publications.lib.chalmers.se/records/fulltext/111921.pdf
   - Read: partial. Chapters 7–10 (the 2x2 diegetic/non-diegetic/spatial/meta framework and the guidelines) were not reached.

3. **Controlled study (IEEE GEM 2015, n=20): a diegetic ammo counter on the weapon beat HUD versions on both performance and immersion, but only because it sat where players were already looking.**
   - Quote: "The number-in-game ammunition display was clearly the most effective." It meant about 35% fewer empty-trigger shots and about 26% faster reloads than icons-on-HUD, and 70% preferred it.
   - URL: https://www.yorku.ca/mack/ieee_gem2015.html
   - Read: full. Small sample, ammo display only.

4. **Star Citizen's mobiGlas is the in-genre reference: a wrist device that "exists 100% in the game world," with functions that degrade when it is damaged.**
   - Quote: "removing immersion-defeating outside menus from the game world"; "This is called diegetic interface, where what you see is the same as what the character(s) sees."
   - URL: https://robertsspaceindustries.com/comm-link/engineering/14466-Design-Notes-MobiGlas
   - Read: full

5. **Accessibility cost: the Xbox Accessibility Guidelines expect a text minimum and 200% scaling for gameplay text too. An in-world screen tied to a fixed object size has to meet that.**
   - Quote: "PC/VR: Font size should equal or exceed: 18 px at 1080p"; "Players should be able to resize text up to 200 percent… without the loss of content, functionality, or meaning"; "Text that appears during the gameplay experience should also be accessible by default or configurable."
   - URL: https://learn.microsoft.com/da-dk/gaming/accessibility/xbox-accessibility-guidelines/101 (the English text of the archived XAG 101)
   - Read: full

6. **Practitioner view: diegetic UI means more assets and more cognitive load. Dead Space shows only 3–4 items this way, and Risk of Rain 2 kept a conventional list for accessibility.**
   - Quote: it "inevitably means more assets to create"; using it "systematically" can be "a significant cognitive burden for players." The team might "initially set it aside to validate more important gameplay elements and then return to these interfaces later."
   - URL: https://indieklem.substack.com/p/19-the-diegetic-dilemma-benefits
   - Read: full. This is a secondary blog, not a developer source.

---

## 5. Seamless worlds without loading screens

1. **KSP2 developers: 32-bit floats lose absolute precision with distance. They combine a floating origin, a moving inertial frame for the active vessel and hierarchical parent-relative positions.**
   - Quote: "we are limited to 32 bit floating-point numbers"; "the player's active vessel is simulated in a coordinate system that is traveling with a constant velocity"; "Instead of the ground accelerating towards the vessel, we switch back to the vessel accelerating towards the ground."
   - URL: https://kerbalspaceprogram.com/news/dev-diaries-developer-insights-10-collisions
   - Read: full

2. **Star Citizen converted physics and positioning to 64-bit, not the whole engine (AI logic stayed 32-bit). Doubled data size costs cache and bandwidth, which they offset with optimisation.**
   - Quote: "One of the big, fundamental changes was the support for 64-bit positioning"; "it wasn't an entire conversion for the whole engine"; "What we really needed was physics and positioning to be changed."
   - URL: https://gamersnexus.net/gg/2622-star-citizen-sean-tracy-64bit-engine-tech-edge-blending
   - Read: full

3. **Unreal Engine 5's Large World Coordinates: UE4's float limit was about 21 km, and UE5 defaults to 88 million km with doubles. Hot paths such as particles stay float, using a grid cell plus a local offset.**
   - Quote: "32-bit float precision types would restrict the size of the world." Niagara stores "one float for position within the cell and another identifying the cell." Labelled Beta: "use caution when shipping with it."
   - URL: https://dev.epicgames.com/documentation/en-us/unreal-engine/large-world-coordinates-in-unreal-engine-5
   - Read: full

4. **Seamless streaming in an MMO is a server problem, not only a client one.** Star Citizen needed server-side container streaming and authority transfer before a seamless multi-server world was possible (see topic 1, finding 3).
   - URL: https://api.star-citizen.wiki/comm-links/18397
   - Read: partial

5. **God of War (2018) showed what "no cuts, no load screens" costs: the team took it on faith, it felt like wasted time, and it still needed 6–8 hidden tricks.**
   - Quote: "I thought we were wasting a lot of time"; "They had to take it on faith"; "I don't want to do this ever again, but now I play it, and I get it." The cinematography director said: "I thought it was impossible… But it's possible. Just incredibly challenging."
   - URLs: https://gamedeveloper.com/production/barlog-i-god-of-war-i-s-single-shot-camera-trick-was-a-tough-sell-for-devs (read: full); https://www.pushsquare.com/news/2018/03/no_load_screens_no_camera_cuts_in_god_of_war_seemed_impossible_says_dev (read: full; secondary)

6. **Outer Wilds (weak evidence): the developers simplified real orbital physics for the player's sake.**
   - Quote: "The math of it, I guess, isn't that complicated, but the player experience obviously is"; the team "had to go in and do a bunch of stuff to make that easier for people."
   - URL: https://www.vice.com/en/article/how-outer-wilds-developers-mobius-digital-made-space-physics-fun
   - Read: full. Its coordinate and origin technique is NOT verified (see below).

---

## 6. Simulation level of detail, aggregation and economies

1. **S.T.A.L.K.E.R.'s A-Life is explicitly an LOD scheme. NPCs within about 150 m run full "online" behaviour. Offline NPCs play no animations or sounds, and offline combat is a formula plus a random roll.**
   - Quote: offline "the character does not play animations or sounds"; "the opponents took turns making moves, the result calculated based on a formula and the random factor"; the online radius is "usually" about 150 m. The ammo-scavenging behaviour was cut because "all characters received unlimited ammo."
   - URL: https://www.gamedeveloper.com/game-platforms/interview-inside-the-ai-of-i-s-t-a-l-k-e-r-i-
   - Read: full. The interviewee is Dmitriy Iassenev, the A-Life programmer.

2. **Stalker 2's A-Life 2.0 broke at launch because performance optimisation shrank the area where the simulation is visualised.**
   - Quote: "We were fighting with optimization"; the system "requires a much larger area for spawn NPCs, and it requires much more memory resources"; "to make it work we had to optimize some things, and they make A-Life work in many situations not as it should"; "we created some bugs not long ago before release."
   - URL: https://www.windowscentral.com/gaming/stalker-2-devs-explain-why-a-life-is-broken-pledge-to-patch-it
   - Read: full. The CEO quotes come via IGN.

3. **Stellaris 4.0 reworked individual pops into pop groups (effects apply per 100) because per-pop simulation always caused late-game slowdown.** This is aggregation added after launch.
   - Quote: the system "has always had significant performance implications in the late game"; "things that would have previously affected a single Pop affect them in groups of 100."
   - URL: https://www.pcgamesn.com/stellaris/4-0-population-rework
   - Read: full. This is secondary press quoting the game director.

4. **EVE Online's Time Dilation slows game time under load, so the server degrades predictably instead of failing, and the simulation stays consistent.**
   - Quote: "make time run slower"; "there's no reason we can't run at 98% time if we're just slightly overloaded"; "we'll have to put in a hard limit on how far we're willing to dilate."
   - URL: https://www.eveonline.com/news/view/introducing-time-dilation-tidi
   - Read: full

5. **Dwarf Fortress's world history is a zero-player strategy game whose log becomes the story. Tarn Adams's optimisation advice is to schedule, delay or skip work.**
   - Quote: "there's a giant zero-player strategy game going on with somewhat loose turn rules and bad AI"; "Procedurally generating stories by recording a log of a simulation is a valid enough approach"; "all sorts of things can be skipped, delayed, or otherwise scheduled"; "Think about how often you actually need to do something and try to do it only that much."
   - URLs: https://www.gamedeveloper.com/design/q-a-dissecting-the-development-of-i-dwarf-fortress-i-with-creator-tarn-adams (read: full); https://www.gamedeveloper.com/programming/how-tarn-adams-upgraded-and-optimized-dwarf-fortress-for-its-official-steam-release (read: full)

6. **Economies: EVE's economist ran a mostly hands-off policy while watching the money supply. MMO economy writing warns that item faucets matter more than cash faucets.**
   - Quote: "We try to follow the philosophy of laissez-faire"; "I am keeping a special watch on the money supply" (Eyjólfur Guðmundsson, EVE). Ludgate: "the real faucets in many MMORPGs aren't the cash drops: it's everything else"; "Worry more about equipment faucets and [d]rains than cash faucets and drains."
   - URLs: https://www.scientificamerican.com/article/virtual-world-economists-on-real-economies/ (read: full); https://gamedeveloper.com/design/the-f-words-of-mmos-faucets (read: full). EVE still publishes monthly "Sinks and Faucets" and "Money Supply" charts: https://www.eveonline.com/news/view/monthly-economic-report-april-2026 (read: full; the chart values are images and were not extracted).

---

## 7. Development with AI coding agents (2025–2026)

1. **METR's time horizon is the task length (in human time) an agent completes at 50% success. In the original analysis it doubled about every 7 months. Success was near 100% on tasks under about 4 minutes and under 10% on tasks over about 4 hours.**
   - Quote: Claude 3.7 Sonnet had a horizon of "about one hour". On 2024–2025 data the trend looks faster (SWE-bench Verified doubling in under 3 months).
   - URL: https://metr.org/blog/2025-03-19-measuring-ai-ability-to-complete-long-tasks/
   - Read: full. Per-model TH1.1 numbers live in a chart and were not extracted.

2. **METR's RCT (early 2025): 16 experienced developers on their own large repositories were 19% *slower* with AI, while believing they were 20% faster.**
   - Quote: there were 246 real issues, and repos averaged 22k+ stars and 1M+ lines. The developers had forecast a 24% speedup.
   - URL: https://metr.org/blog/2025-07-10-early-2025-ai-experienced-os-dev-study/
   - Read: full

3. **METR's Feb 2026 update (late-2025 tools) points to a likely speedup, but METR itself calls the evidence weak.**
   - Quote: original developers −18% time (CI −38% to +9%); new developers −4% (CI −15% to +9%); 57 developers and 800+ tasks. METR calls its data "very weak evidence" because of selection effects: developers refused to work without AI, and 30–50% withheld some tasks.
   - URL: https://metr.org/blog/2026-02-24-uplift-update/
   - Read: full

4. **Anthropic's long-running-agent harness found that agents try to one-shot the whole app and declare victory early. The fix is a feature list, one feature at a time, a progress file, git commits and end-to-end self-verification.**
   - Quote: the agent "tended to try to do too much at once—essentially to attempt to one-shot the app"; "Claude declares victory on the entire project too early"; "Only mark features as 'passing' after careful testing."
   - URL: https://anthropic.com/engineering/effective-harnesses-for-long-running-agents
   - Read: full

5. **Anthropic's game-maker experiment: a single agent produced a broken game. A planner/generator/evaluator harness produced a playable one at about 20x the cost. Agents praise their own work, so a separate skeptical evaluator matters.**
   - Quote: solo run "My entities appeared on screen but nothing responded to input" (20 min, $9). Full harness: "actually move my entity and play the game" (6 h, $200). "agents tend to respond by confidently praising the work."
   - URL: https://anthropic.com/engineering/harness-design-long-running-apps
   - Read: full

6. **Claude Code's official best practices: give the agent a check it can run, ask for evidence, write a spec first, and review against it with a fresh reviewer.**
   - Quote: "If it has nothing to run that tells it whether the work actually *is* done, 'looks done' is all it has to go on. In practice that makes you the test suite"; "ask Claude for *evidence*: the command it ran and its output"; on reviews, "Don't drop the `skip style` part… A reviewer that's asked to find problems will always find *something*."
   - URL: https://code.claude.com/docs/en/best-practices
   - Read: full (saved locally and searched)

7. **Game-specific anecdotes (low evidence weight, single authors):**
   - A failed agent-built metroidvania: "The agents can't handle more than 2-3 scripts at a time"; "the AI agent took a ton of shortcuts creating the finite state machine." URL: https://forum.godotengine.org/t/post-mortem-of-my-failed-attempt-to-vibe-code-a-metroidvania-game/137567/1.md (read: full)
   - A 48-hour AI prototype that took about 2 months to polish: it "looked like a game" but "wasn't a game"; about 80% of the time went to "boring parts" such as saves, resolution scaling and UI race conditions. URL: https://dev.to/cleowagner/48-hour-ai-game-two-month-polish-759 (read: full)
   - Industry context: 40% of 2,600+ game professionals use generative AI, 48% in programming roles (GDC State of the Industry, reported Nov 2026). URL: https://www.gamingonlinux.com/2026/11/gdc-november-2026-survey-shows-40-percent-of-developers-using-generative-ai/ (read: full; secondary)

---

## 8. Modular / systemic design

1. **Breath of the Wild: "multiplicative gameplay" comes from a small set of rigid physics and chemistry rules that apply to every object.**
   - Quote: "every object and element in the game is somehow joined by the physics and chemistry engines"; the team handled scale by "filling the world with a set of rigid physics rules"; they "coined the term 'multiplicative gameplay'."
   - URLs: https://gamedeveloper.com/design/forging-i-zelda-i-s-future-by-revisiting-its-past (read: full); https://www.engadget.com/2017/03/12/breath-of-the-wild-gdc-talk/ (read: full)

2. **Harvey Smith's systemic design rule is "same things behave the same by default". The cost is that emergence is unreliable for authored story beats, and one-off special cases lose the systemic benefits.**
   - Quote: "Things that are the same should behave the same by default"; emergence "is too unreliable to count on for important narrative events."
   - URL: https://requiem-for-games.blogspot.com/2008/02/systemic-level-design-for-emergent-play.html
   - Read: full. This is a third-party blog reacting to Smith's GDC 2008 talk, not a transcript.

3. **Emergent systems cost testing time. Developers report combinations nobody planned, from an "ice staircase" of frozen corpses to a server crash from giant items hitting windchimes.**
   - Quote: systemic mechanics "exponentially add[s] more time to development" (Dan Hindes, Wildfire); systemic design "requires time to build, time to test and even more time to adjust." On the crash: "We ended up just taking out the windchimes for that one."
   - URL: https://pcgamer.com/when-bugs-become-features-why-dynamic-game-systems-surprise-their-creators
   - Read: full

4. **Teardown shows physical modularity done with a uniform representation: every object is a voxel volume on a regular grid, not prefractured meshes. That uniformity is what later let destruction be networked as deterministic commands (see topic 2, finding 7).**
   - Quote: objects are "represented and modeled as voxel volumes on a regular grid."
   - URL: https://80.lv/articles/teardown-developer-breaks-down-multiplayer-and-voxel-destruction-tech
   - Read: full

5. **Systemic scale needs scale-down tools. Both S.T.A.L.K.E.R. (cutting scavenging) and Stellaris (pop groups) reduced per-entity simulation to keep systemic worlds shippable.** See topic 6, findings 1 and 3.

---

## Not verified / refused

- **Godot "Large world coordinates" docs** (https://docs.godotengine.org/en/4.6/tutorials/physics/large_world_coordinates.html): fetched twice, but the body text (precision table) was not extracted. Not used.
- **Xbox devdocs XAG 101** (https://devdocs.xbox.com/gaming/accessibility/xbox-accessibility-guidelines/101): redirected to the docs.xbox.com home page. The learn.microsoft.com archived copy was used instead.
- **NVIDIA "Interview with the Team Behind Metro Exodus"** (https://developer.nvidia.com/team-behind-metro-exodus): the page held no interview text. No Metro diegetic-UI developer source was verified.
- **Chalmers "Beyond the HUD" thesis**: only the first 100k of 120k characters were read. The 2x2 framework and the design-guideline chapters were not reached.
- **Cerny Method slides**: the last 12k characters were not read.
- **Star Citizen server-meshing Q&A**: the last 20k characters were not read. The date when server meshing was *first* promised was not verified on any page opened. The simulationdaily.com summary gave no dates.
- **Outer Wilds coordinate technique** (player at origin, world moves around the player): not verified. The Vice article does not discuss it, and the GDC poster PDF was not opened.
- **EVE Monthly Economic Report**: faucet/sink figures are in chart images and were not extracted.
- **METR Time Horizon 1.1 per-model numbers**: in an interactive chart, not extracted.
- **OpenAI agentic-coding guidance**: not researched in this pass.
- **Space Engineers / Stormworks**: only player forum threads were found (PCU limits). These were not used as evidence, so no developer source was verified.
- **Dead Space GDC Vault talk** (gdcvault.com/play/1017723): the video was not watched. Only the Game Developer summary page was used.
- **Stalker 2 patch notes (1.1 / 1.2 A-Life fixes)**: search results only, not opened.
