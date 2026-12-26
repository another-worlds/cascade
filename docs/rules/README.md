# Game rules (Правила мира)

Status: BODY and WORLD **accepted** by Alex, 2026-12-14. The drafts DEPTH and
PLAY were never accepted and are closed, 2026-12-22
([ADR 0055](../decisions/0055-closed-documents-live-in-git.md)). Decision:
[ADR 0020](../decisions/0020-game-rules-in-the-repository.md).
Full Russian text with the reasoning: the Claude page «Cascade: правила мира и
примеры к ним», https://claude.ai/artifact/96muu6Qk4TvCvDJtECHzag. If the
page and these files differ, these files win for agents; tell Alex.

These rules say how the player is tied to the world. Every agent follows
them in every task that changes what the player sees or does. They forbid; what
the game is for is in [the vision](../vision.md): depth, and the question each
pillar asks, live there.

The key words MUST, MUST NOT, SHOULD and MAY in the rule files are to be
read as in BCP 14 ([RFC 2119](https://www.rfc-editor.org/rfc/rfc2119),
[RFC 8174](https://www.rfc-editor.org/rfc/rfc8174.html)) when, and only when,
they appear in capitals.

## Normative text and examples are kept apart

- **Rules** (this folder) are binding. Each has a number, the rule, how to
  check it, and the exceptions it allows.
- **Examples** ([examples/](examples/README.md)) only illustrate. Each is
  marked "Example, not a spec" and names its rule. Do not copy an example
  literally; build your own solution from the rule. If an example and a rule
  disagree, the rule wins. If it is unclear which rule applies, ask Alex
  instead of choosing.

This split follows ISO/IEC Directives Part 2 (examples and notes carry no
requirements) and ГОСТ 1.5-2001; see
[the research note](../research/2026-12-14-rules-in-the-docs.md).

## The groups

| Group | Principle | File | Status |
| --- | --- | --- | --- |
| BODY (тело) | The player reaches the world only through the body of their character | [body.md](body.md) | accepted |
| WORLD (мир) | The world is one and does not stop | [world.md](world.md) | accepted |

| Rule | Name | One line |
| --- | --- | --- |
| BODY-1 | Eyes (Глаза) | The camera is always in the eyes of the character's body |
| BODY-2 | Action (Действие) | Every change to the world is done by a body or a tool in the world, under physics |
| BODY-3 | Interface (Интерфейс) | Every interface has a carrier in the world or on the body |
| WORLD-1 | No loading screens (Без загрузочных экранов) | Loading never blocks the frame; travel hides it |
| WORLD-2 | Continuous movement (Непрерывное движение) | Accelerate as much as you like; never teleport |
| WORLD-3 | The world does not pause (Мир не встаёт на паузу) | No interface stops the world |
| WORLD-4 | One world at real scale (Один мир в реальном масштабе) | Every scene is a place in one world, one coordinate system, real metrics |

## Exceptions (Исключения)

Only these break a rule, and only the rules that name them. A new exception
needs Alex's decision and a new ADR.

- **EX-1. System menu (Системное меню).** Settings, keys, accessibility,
  quitting. A layer outside the fiction. It does not move the camera and
  does not stop the world.
- **EX-2. First launch and entry (Первый запуск и вход).** Loading the client
  and making the character.
- **EX-3. Reconnect after a failure (Переподключение после сбоя).** When the
  link to the server is lost.
- **EX-4. Death (Смерть).** Shown as losing consciousness and waking in a new
  body (regeneration). It is a new body, not a move of the old one, so
  WORLD-2 holds.

Accessibility settings (field of view, no head bob or shake, a centre dot)
break no rule: they change the drawing, not where the eyes are. They SHOULD
be there from the first playable build.

## Numbering

A number is the group code and its place in the group: BODY-1, WORLD-2.
The same numbers are used in tests, error messages and code comments.

- A number never changes and is never reused. A new rule takes the next
  free number in its group.
- A retired rule stays in its file, marked **retired**, with the ADR that
  retired it.
- A new group comes with its own principle, code and ADR. The codes DEPTH and
  PLAY are not used again.

## How a rule is checked

Every rule has a "Check" line. Where a check can run in CI it becomes a test
whose failure message names the rule, for example
`WORLD-2: jump of 340 m at frame 812, see docs/rules/world.md`. The bad
examples become negative tests the check must catch. What cannot be checked
by a machine is listed under Code Review Rules in `AGENTS.md`.

The [route bot](../../apps/greybox/route.mjs) plays «Первый день» by input
and checks BODY-1, WORLD-1, WORLD-2 and WORLD-4 on every step, each with a
negative test ([ADR 0029](../decisions/0029-the-route-bot.md)).
