# 0045. The port dispatcher on the radio (Радио диспетчера порта)

Status: accepted, 2026-12-16. Author: Claude. Product basis: the review of the
«Стриж» loop, https://claude.ai/artifact/7n9HxF3YQ2yApAv54Ve2NP, item 5 («Радио
диспетчера порта: окно вылета, текст на визоре гаснет сам»), and its default
(«по радио диспетчер»): the ship's own radio lost its meaning, so the radio is
the port dispatcher's.

**History** since 2026-12-22: Alex is tearing down the scene this describes. It explains the code while the code is here; do not build from it ([index](README.md)).

## Context

The tactile slice has a radio: a line of text and static, and the text fades by
itself. The day had no voice that lets «Стриж» go: once the hall cleared the
ship, the pilot sat down and flew.

## Decision

1. **A radio line on the visor** (BODY-3): «РАДИО · <кто>» over the words, a
   row of static marks, a squelch in the ear; it fades out over its last 1.2 s
   by itself, and a new radio line takes the place of an older one.
2. **The departure window.** When the hall clears «Стриж» (ADR 0042, 0044), the
   dispatcher of the spaceport gives it a window to leave Hangar Т-3: three
   minutes open, a minute shut, and so on. The radio says when it opens, 30 s
   before it closes and when it closes. Seated outside a window, «Стриж» waits
   on the floor of the hall (the flight phase `wait`) until the next one opens;
   in a window the dispatcher sees it off through corridor 4. On the way back
   he clears it into Т-3; over ST-400 its own dispatcher clears the pad.
3. **The MFD «СВЯЗЬ»** shows the port while «Стриж» is at home: the gate of Т-3,
   the window and the time left, or the wait; in flight, ST-400 as before.
4. The window lives in the page, from the clearance the core keeps; it changes
   nothing the core counts (money, mass, places). If it ever does (a fine for a
   missed window, traffic), it moves to the core.

## Evidence

The route bot hears «вылет разрешён» before it takes off. In headless Chromium
at the step ««Стриж» готов»: the clearance comes on the radio with a window of
180 s; with the window shut, the seated pilot waits (`wait`), the radio says
how long, the MFD shows «ждите: 0:44»; 52 s later the window opens and «Стриж»
lifts. Pictures are in the pull request.
