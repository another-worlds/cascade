# Depth in layers (Глубина слоями)

Status: research, 2026-12-14. Full Russian text: the Claude page «Cascade:
глубина слоями», https://claude.ai/artifact/Pi13kDEHwNq2rXFXvYELoD. Led to
the draft rules DEPTH-1 to DEPTH-3 ([../rules/depth.md](https://github.com/another-worlds/cascade/blob/3f82f922fd6d6a29d6959545976e9f37362992e8/docs/rules/depth.md))
and the scheme in [../design/module-depth.md](https://github.com/another-worlds/cascade/blob/3f82f922fd6d6a29d6959545976e9f37362992e8/docs/design/module-depth.md).

## Findings

- **The industry rarely locks depth by player level.** It splits a device
  into layers: a simple default layer covers what is needed, depth lies next
  to it and is opened by choice.
- **Progressive disclosure** (Nielsen Norman Group): main functions first,
  special ones on request; the practical limit is two levels.
- **Low floor, high ceiling, wide walls** (Scratch, Resnick et al. 2009);
  **easy to learn, hard to master** (Bushnell's law).
- **Teach by the world and by trying.** Factorio FFF #241: rigid tutorials
  teach the tutorial; give key systems early with minimal complexity.
  Miyamoto's World 1-1. Andersen et al., CHI 2012 (45 000+ players): a
  tutorial helped only in the most complex game.
- **Hints must fade:** the expertise reversal effect (Kalyuga).
- **Automation by default, manual control beneath:** Star Citizen 4.5
  engineering (solo pilots live on panels and modes; on big ships the
  engineer is a role), Forza assists, conversational CNC (Hurco: 36 % use
  dialogue only, 52 % mix, a maker's survey), Airbus control laws.
- **What goes wrong:** EVE loses most newcomers in the first two hours;
  Stormworks has no tutorial for a powerful editor; hidden state in Star
  Citizen 4.5 confuses even veterans.

## Claude's assessment for Cascade

- **Where the simple layer ends: the full loop of the base profession.** A
  newcomer with no outside videos finishes the first job from order to pay in
  the simple layer. If earning needs the deep layer, the line is wrong.
- Every deep parameter has sensible automation; no more than two visible
  layers per device; state is readable in the simple layer; depth starts
  where the player wants more.

| "Machine levels" option | Assessment |
| --- | --- |
| The same machine hides functions by player or account level | Bad: a thing acts differently in different hands; experts cannot help newcomers; artificial grind |
| Different classes of device in the world (home printer, industrial fabricator) | Good: the world explains the limit, the same for all |
| Modes on one machine (auto, manual, engineering) chosen by the player, with consequences in the world | Best: depth is open at once but closed by automation by default |

World-based limits instead of "you are not ready": a warranty seal, default
safety guards, a licence or permit earned in the world, a warning from the
device itself.

## Not verified

Retention data by layers beyond Andersen and EVE; the CNC numbers are the
maker's own survey; Star Citizen 4.5 is an alpha; Elite Dangerous only from a
community wiki; no industry norm for a playtest time limit.

## Sources

- https://www.nngroup.com/alertbox/progressive-disclosure.html
- https://web.media.mit.edu/~mres/papers/Scratch-CACM-final.pdf
- https://en.wikipedia.org/wiki/Bushnell%27s_Law
- https://www.factorio.com/blog/post/fff-241
- https://gamedeveloper.com/design/how-miyamoto-built-i-super-mario-bros-i-legendary-world-1-1
- https://grail.cs.washington.edu/projects/game-abtesting/chi2012/
- https://www.uky.edu/~gmswan3/EDC608/Kalyuga2007_Article_ExpertiseReversalEffectAndItsI.pdf
- https://theimpound.com/blogs/star-citizen-news/engineering-gameplay-guide
- https://massivelyop.com/2025/12/18/star-citizen-heralds-the-dawn-of-engineering-with-the-launch-of-alpha-4-5/
- https://scopique.github.io/scopique_blog/posts/2025/12/17/star-citizen-what-the-hell-is-going-on-with-engineering/
- https://support.forza.net/hc/en-us/articles/360005363194-Difficulty-Assists-and-Drivatars
- https://blog.hurco.com/is-conversational-programming-dead-in-todays-machine-shop
- https://skybrary.aero/articles/flight-control-laws
- https://www.destructoid.com/eve-online-has-no-problem-getting-new-players-but-retaining-them-is-a-hell-of-an-issue/
- https://chalgyr.com/2021/06/review-pc-stormworks-buildandrescue.html
- https://wiki.alioth.net/index.php/Elite_4/Engineers
- https://en.wikipedia.org/wiki/Level_of_repair_analysis
