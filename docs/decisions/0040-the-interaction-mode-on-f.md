# 0040. The interaction mode on F, and a pointer lock that is not given up (Режим взаимодействия на F)

Status: accepted, 2026-12-15. Author: Claude. Product basis: Alex, 15
December, passed on by the vision session: «при активации визора мышка… уходит
из захвата камеры, и она становится поверх камеры. Давай тогда сделаем кнопку,
которая вот как Star Citizen на F. Я перехожу из режима движения камеры в режим
управления условно глазами… могу двигать там направо-налево, сохраняя метку
прицела где-то». And: «убираем из визора дебаг».

## Context

The mouse turns the head through the pointer lock. When the browser refused a
lock once (Chrome refuses a request made within a second after the player left
the lock with Esc, for example on a quick «Продолжить»), the page fell back to
dragging for good: the cursor stayed over the view and the head turned only
while a button was held. There was no way to point at a thing without turning
the head to it. The wrist also carried a debugging tab (PR #38).

## Decision

1. **Hold F: the interaction mode**, as in Star Citizen since Alpha 3.0
   (hold F for a contextual cursor, interaction points highlighted, movement
   at walking speed; the cursor moves with little head movement):
   - a pointer on the visor that the mouse moves over the frame, while the
     head turns by an eighth of the movement, and fully once the pointer is
     at the edge;
   - the crosshair stays in the centre; what is under the pointer gets the
     one label by gaze (ADR 0034), found again on the next frame after a move;
   - the interaction points within twice the reach are marked, up to 16;
   - the left button uses what is under the pointer, like E; the body walks.
   A tap of F (under a fifth of a second) stays the second action: sit,
   stand, fit. In the seat F acts at once, as before. The pointer lock is
   never released for the mode.
2. **A refused pointer lock is asked for again**: a click on the view asks
   once more, and only three refusals in a row give dragging (a browser or a
   frame that has no pointer lock at all).
3. **Debugging is off the body**: the wrist loses its «Отладка» tab; the
   steps of the day join the debug menu of `?debug` (ADR 0038), and `?step=`
   reports to the console, not to the visor. F8, the bug report, stays.

## Evidence

In headless Chromium with the pointer lock stubbed (no window, nothing on the
desktop): holding F turns the mode on and marks three points at the terminal
of Б-12; the pointer moved left turns the head by 4°; at each mark the label
under the pointer is that thing's («Терминал бокса», «Дверь бокса Б-12»); past
the edge the head turns; release ends the mode, a tap does not open it. With a
lock that is always refused, the page asks 1, 2, 3 times and then drags (it
used to drag after the first refusal). In the menu of `?debug`, «Бокс Б-12» of
the steps starts the day again with `?debug&lite&step=booth`, the route bot
walks there with no warp, and the menu is back.

## Sources

- Star Citizen Alpha 3.0.0, the interaction system (hold F, a contextual
  cursor, highlighted interaction points, walking speed, parallax cursor):
  https://robertsspaceindustries.com/en/comm-link/transmission/16349-Star-Citizen-Alpha-300
  and https://starcitizen.tools/Star_Citizen_Alpha_3.0.0
- Star Citizen key bindings, 4.x (F interaction, F11 cursor input):
  https://starcitizenhelp.com/game-guides/keybinds
- MDN, Pointer Lock API (requests can be refused; `pointerlockerror`):
  https://developer.mozilla.org/en-US/docs/Web/API/Pointer_Lock_API
