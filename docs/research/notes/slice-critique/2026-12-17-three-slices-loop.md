# Three slices, one loop: crafting -> hauling -> contraband -> combat

Status: notes, copied 2026-12-20 from the Claude project folder, `cascade/slice-critique/research/2026-12-17-three-slices-loop.md`. Research notes behind ПВ-035. Explanation, not norm: working material in Russian (some in English) with sources; the reviews in [docs/research](../../README.md) are what to cite.

---

## Three slices, one loop: crafting -> hauling -> contraband -> combat (полный текст)

Research note for Cascade. Question: how do shipped games and design writing tie crafting, hauling and combat into one economy, use a core-to-frontier law gradient, price risk and quality, and what industry practice says about slices that show systems apart.

- Date read for every source below: 2026-12-17.
- Every claim cites a page that was actually opened. Anything not opened or not confirmed by an opened page is marked **[not verified]**.
- Some pages were served as stored copies; noted where the fetch tool said so.
- Pages that failed to open (not used as evidence): exputer.com Star Citizen illegal cargo guide, swg.fandom.com/wiki/Experimentation, seaofthieves.com Cargo Runs news post, the MUNI horizontal/vertical slice PDF (empty).

---

## 1. Loops that tie crafting, hauling and combat into one economy

### EVE Online
- **Destruction drives manufacturing.** Combat destroys ships; players replace them through the market or contracts; manufacturers supply that demand. "most of the items a player can possess in the game have been produced by other players." Source: James Egan, "A brief overview of EVE Online's trade and industry", Engadget, 2008-10-09. https://www.engadget.com/2008/10/09/a-brief-overview-of-eve-onlines-trade-and-industry/ (stored copy)
- **Hauling is its own player profession.** Red Frog Freight: player-run courier corp, ~600-700 contracts a day, ~200,000 a year; customers set collateral to cover cargo value; contract contents hidden until accepted; pilots pay into an internal insurance fund; freighters face "suicide gank" targeting based on what they carry; recommends a contract alt to shield the freighter pilot; Black Frog added for low/null routes. Outsourced hauling lets miners/manufacturers/traders skip transport. Source: CCP, "Community Spotlight: Red Frog Freight", 2013-06-21. https://eveonline.com/article/community-spotlight-red-frog-freight
- **Developers intervene in the "free" market.** Insurance sets a price floor for minerals; tech 2 invention was added "to break the cartels on popular tech 2 items". Source: Brendan Drain, "EVE Evolved: EVE Online's not-so-free market", Engadget, 2010-07-25. https://www.engadget.com/2010-07-25-eve-evolved-eve-onlines-not-so-free-market.html
- PushX (another hauling corp) was not opened: **[not verified]**.

### Star Citizen
- Trading is described as a career with "moderate to severe risk, but moderate reward"; larger ships are "prime targets for piracy"; cargo can be legal or illegal (e.g. SLAM); pirates take seized ships/cargo to pirate outposts such as Grim HEX, use a tractor beam to move cargo from a damaged ship, and may use a pilot without a crime stat to move goods. Source: Star Citizen Wiki, "Trading". https://starcitizen.tools/Trading
- **CrimeStat** (5 levels since 3.11). Offences include "possession or trafficking of illegal goods". Consequences: marked as enemy in UI, denied landing, bounty missions for bounty hunters, prison. Offences are registered through Comm-Arrays, so none is recorded where they are down. It decays over time, can be paid as a fine at low levels, cleared at Security Post Kareah. Source: https://www.starcitizen.tools/Crimestat
- **Law system (Alpha 3.6):** 19 laws, NPC security can fine, arrest or kill; a wanted player can leave, pay, or hack their record; other players take bounty missions. Chris Roberts: "Different locations and factions can have different rules". Source: PC Gamer, "Star Citizen is no longer a lawless frontier thanks to the new update" (no date shown). https://www.pcgamer.com/star-citizen-is-no-longer-a-lawless-frontier-thanks-to-the-new-update
- **Smuggling as a career is still unreleased** per the fandom wiki (shielded storage for illegal commodities is the planned idea). Source: https://starcitizen.fandom.com/wiki/Smuggling. Concrete cargo-scan mechanics in live Star Citizen were not confirmed by any opened page: **[not verified]**.
- **Pyro:** "a lawless and dangerous system filled with rich opportunities and risky ventures"; first jump point Stanton-Pyro, ~2-minute tunnel; Alpha 4.0 released 2024-12-19. Source: https://starcitizen.tools/4.0. Pyro wiki: "mostly anarchic", "No central governing authority", gangs hold sectors, hazardous star; stations held by gangs (Ruin Station etc.). Source: https://starcitizen.tools/Pyro_system (stored copy). Whether CrimeStat applies in Pyro: **[not verified]**.

### Elite Dangerous
- Legality is set by the ruling minor faction / government type; illegal cargo lights an "Illicit Cargo" indicator; commodity markets refuse prohibited goods; **black markets accept anything**; carrying prohibited goods through a system can bring a fine; **Anarchy systems allow all items**. Source: Elite Dangerous Wiki, "Illegal Goods". https://elite-dangerous.fandom.com/wiki/Illegal_Goods (stored copy)
- Frontier's pre-launch description: buy where supply is plentiful, sell where demand is high; markets affect neighbours; government type decides legality, from anarchies where "anything goes" to strict theocracies; the main transport risk is pirates who spot you "travelling from A to B". Source: Phil Savage, PC Gamer, 2014-04-29. https://www.pcgamer.com/uk/elite-dangerouss-trading-systems-detailed-by-frontier

### Escape from Tarkov (loot risk)
- Stash = safe; what you carry into a raid can be lost; insurance restores some gear; items gain meaning from history ("An item can tell a story of triumph or despair"); concern that once players have enough gear, the reason to explore weakens. Source: Omri Petitte, PC Gamer, 2017-08-18. https://pcgamer.com/escape-from-tarkov-is-a-compelling-game-about-gear-and-how-we-store-it

### Starsector
- Pirates "prey on trade convoys to and from colonies"; raids cause Shipping Disruption; trade with pirate/Pather bases possible with reputation "or their Transponder is off"; Hegemony inspection fleets can be destroyed with transponder off. Source: Starsector Wiki, "Colony threats". https://starsector.wiki.gg/wiki/Colony_threats (stored copy)

### Mount & Blade II: Bannerlord
- Prices move with town supply and demand; goods consumed change town stats; wars raise prices of weapons and horses, so merchants profit by reading events. Source: PCGamesN, "Bannerlord economy/trade system" (pre-release dev-blog summary, no date shown). https://www.pcgamesn.com/mount-blade-ii-bannerlord/economy-trade-system. Caravan/bandit risk: not covered by that page **[not verified]**.

### Sea of Thieves
- Merchant Alliance Cargo Runs: pick up goods, deliver to a named recipient in a time limit; "you'll lose part of your payment if you arrive with dried-up plants, soggy cloth or broken bottles"; live animals need care; Trade Routes buy surplus at one outpost and sell where demand is higher. Source: Sea of Thieves Pirate Academy, "The Merchant Alliance". https://seaofthieves.com/pirate-academy/guide/the-merchant-alliance. PvP theft of cargo is not described on that page **[not verified]** here.

### X4: Foundations
- Search returned only forum/mod threads on illegal wares and police scans; no authoritative page opened: **[not verified]**.

### Star Wars Galaxies (crafting <-> combat interdependence)
- Built around "weak-tie interdependence"; early on "fighter types were not able to kill much because there were no good weapons" — combat depended on crafters. Source: Raph Koster, "Designing a Living Society in SWG, part one", 2015-04-21 (upd. 2018-08-06). https://www.raphkoster.com/?p=25717

---

## 2. Security/law gradient as a design device; onboarding

- **EVE's gradient is explicit and numeric.** Highsec 0.5-0.9: CONCORD responds, "nearly instant in 0.9" up to ~24 s in 0.5; killing costs security status. Lowsec: CONCORD does not react, sentry guns still fire. Nullsec: no NPC response; bombs and bubbles allowed. Rewards scale inversely: "Greater LP rewards for the same mission are given by agents in lower-security systems"; richer ore and anomalies lower down. New players start in Exordium, a separate 1.0 region where "PvP is entirely disabled". Source: EVE University wiki, "Hisec". https://wiki.eveuniversity.org/Hisec
- **The client communicates it by one number and a colour ramp** (blue at 1.0 through green, yellow, orange, red; purple below 0.1); classes high/low/null by rounded value. Source: CCP developer docs, "System security". https://developers.eveonline.com/docs/guides/system-security/
- **Middle zones can fail.** Drain: lowsec "hasn't been generally seen as worth the risk since around 2005"; safe highsec income and stable nullsec alliances squeezed it. His proposal: make lowsec high-variance (gambling-style jackpots, smuggling missions, underground info agents) rather than a better steady wage — "Lowsec will never be safe". Source: Brendan Drain, Engadget, 2012-05-13. https://www.engadget.com/2012-05-13-eve-evolved-risk-vs-reward-in-lowsec.html
- **Loss in the first days is the big onboarding cliff.** ~600,000 new players tried EVE in a year, ~10% played past seven days; losing a first ship is often the most discouraging hurdle because players don't understand why; CCP planned moderator outreach ("grief counselling") and possible reimbursement to reach the "magic moment" when a player understands the loss and "comes back stronger". Source: Steven Messner, PC Gamer, 2019-09-05. https://pcgamer.com/eve-online-to-implement-grief-counselling-when-new-players-lose-their-first-ship
- **But zero failure is also bad.** "If your first priority is making sure that nobody can fail, you also make sure nobody can succeed." Source: Eliot Lefebvre, Massively OP, 2025-03-06. https://massivelyop.com/2025/03/06/vague-patch-notes-the-mmo-starter-experiences-that-fear-new-players/
- Star Citizen: law per location/faction (3.6, above); Pyro as the lawless second system joined by a jump point (4.0, above). Elite: legality per government, Anarchy = everything legal (above).

---

## 3. Risk-driven pricing and player-made quality variance

### Contraband / risk pricing
- **Elite shows that smuggling dies if it doesn't pay.** A player complaint on Frontier's forum: smuggled goods "STILL pay less than if you just traded them where they are legal"; suggests a ~150% bonus; also says silent running is an "instant win at smuggling" button, killing the tension. Source: Frontier forums thread 383338 (no date shown; player opinion, not developer data). https://forums.frontier.co.uk/threads/while-youre-improving-core-gameplay-increase-smuggled-not-stolen-goods-prices-at-black-markets.383338
- EVE lowsec (Drain, above): when risk rises faster than reward, players simply avoid the zone.
- EVE Red Frog (above): collateral is how players price transport risk into a contract; hidden contents reduce targeting, yet gankers still pick targets by cargo.

### Quality variance
- **EVE keeps manufactured goods fungible.** A CCP forum answer (player, 2025-08-27): packaged items of one type share an ID and sell on the market; modified items "can not be sold on the regular market"; varied quality per material mix would be clutter and hard to balance; the one exception is mutaplasmids on a limited set of modules, chance-based. Source: https://forums.eveonline.com/t/i-have-a-question-when-manufacturing-why-is-this-not-a-thing/496479. EVE University's Manufacturing page describes ME/TE only as material/time effects, not item stats. https://wiki.eveuniversity.org/Manufacturing
- **SWG: quality from resources + random rolls created famous crafters and also inequality.** "High quality materials were critical, and having a supply chain of them was too"; crafters with the best materials could "build up very real fame on the server"; players hoarded rare resources; vertical integration produced "a Pareto-distributed economy where the richest were insanely rich"; depleted resources made recipes uncraftable. Source: Koster 2015, above.
- **Albion Online: five quality tiers as flat item-power bonus** (Normal +0, Good +20, Outstanding +40, Excellent +60, Masterpiece +100); quality doesn't raise repair cost; full-loot zones make loss normal, "several cheap sets beat one expensive set"; markets separate per city. Source: GuildOrder Albion wiki, "Gear tier system". https://guildorder.com/games/albion/wiki/gear-tier-system. Exact roll chances: **[not verified]**.
- **Star Citizen crafting (Alpha 4.7):** resources carry quality 0-1000, "instrumental in determining the traits of any crafted item"; mixing gives an average; blueprints mostly from missions; Item Fabricator can be bought, moved by tractor beam, mounted on ship cargo grids; dismantling player-crafted items returns materials at original quality. Source: CIG Crafting Gameplay Guide (via star-citizen.wiki mirror), 2026-03-26. https://api.star-citizen.wiki/comm-links/19652
- **RimWorld: skill-weighted rolls from Awful to Legendary**; at skill 0 ~65% Awful; market value x0.5 to x5; Legendary only via inspiration in base game. Source: RimWorld Wiki, "Masterwork"/Quality. https://rimworldwiki.com/wiki/Masterwork (stored copy)

---

## 4. Vertical slices that combine systems

- **Connected-systems playable.** For systemic games, "building 2-3 minutes of polished gameplay is largely impossible"; build every system at lowest fidelity and connect them; "minimum functionality, maximum connectivity"; every system needs at least one input and one output affecting another; keep 5-7 high-level systems; first connected build "will be, largely, a mess" and events happen "too much, or too little" — tune with feedback loops. Example: Scarface combined combat, vehicles and traffic in one sandbox. Source: Borut Pfeifer, "Building Simulations Part 4", Game Developer, 2013-08-30. https://www.gamedeveloper.com/production/building-simulations-part-4-the-connected-systems-playable (stored copy)
- **Slice = a small piece of everything that is core.** "a slice of the game experience that shows you a small piece of everything that is core: art, gameplay, systems"; prototype each core system first, then the slice is "the gameplay validation"; needs clear pillars and a timebox. Source: Harry Florencio, Game Developer, 2022-02-04. https://www.gamedeveloper.com/game-platforms/what-you-should-take-out-of-pre-production (stored copy)
- Unity Learn: a vertical slice "captures the core of your game across all the parts of development"; "The result probably won't look like much – that's okay." https://learn.unity.com/tutorial/your-first-milestone-vertical-slice (stored copy)
- A named GDC talk stating "the core loop must be in the slice" was not found/opened: **[not verified]**. The phrase is our paraphrase of the two sources above.

---

## Implications for the three slices (our inference, not from sources)

1. **Connect before polishing.** Our three slices are separate demos of systems. Per Pfeifer and Florencio, the next milestone should be one low-fidelity run where each slice has an output the next consumes: workbench output item -> cargo manifest entry -> scan/interception trigger -> combat/boarding outcome -> price at sale. Expect the first connected build to feel off; tune it rather than conclude the loop is wrong.
2. **Make each link concrete in data.** Minimal links: crafted item carries `quality` and `legality-by-zone`; cargo carries `declared` vs `actual`; interception chance reads zone security + cargo heat; boarding outcome removes or keeps the item; sale price = base x quality x zone risk premium.
3. **Gradient as one readable number + colour, like EVE.** Show zone law level on map, HUD and quantum-route planner. Core = fast response, scans; frontier = no response. Start new players in a fully safe core zone (EVE Exordium-like), with the first loss explained (CCP's "magic moment").
4. **Price the risk generously or smuggling dies** (Elite complaint, EVE lowsec). Contraband sale in core should clearly beat legal trade; avoid a single "instant win" stealth tool. Consider high-variance rewards in the middle band (Drain's proposal) rather than a slightly better wage.
5. **Quality variance: keep core goods fungible, frontier goods unique.** EVE shows fungible stacks keep the market simple; SWG/RimWorld show variance creates fame and stories but also hoarding and inequality. Our split (core Lego-standard, frontier junk-or-masterpiece) matches this: fungible items trade on a market, unique items trade via contracts/black market. Cap the masterpiece advantage (Albion-style flat bonus rather than multipliers) so loss stays tolerable.
6. **Loss must hurt but not end play** (Tarkov stash, Albion "several cheap sets"): keep a safe stash in core; only carried cargo is at risk; optional insurance for legal goods only, never for contraband.
7. **Crime record as the core's answer to frontier crafting:** a CrimeStat-like level gained on scan/boarding with contraband, bounty missions for lawful players/NPCs, cleared by fine or a risky remote site (Kareah pattern). Heavy bounties on illegal core production fit the same channel.
