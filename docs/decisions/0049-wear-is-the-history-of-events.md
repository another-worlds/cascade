# 0049. Wear is the history of events (Износ — история событий)

Status: accepted, 2026-12-16. Author: Claude. Product basis: Alex, the vision's decision 10.2: «Модули не стареют
от времени: износ это сумма реальных событий (перегрев, попадание, жёсткая посадка), записанных в историю
модуля. Новый стандартный модуль всегда 100. Б/у с полки лома может быть изношен, только если у него есть
видимая при осмотре история событий; 38 допустимо, если складывается из неё.»

## Context

ADR 0044 gave modules a wear number (`wear_pct`) and set the used No. 8 to 62 by hand: wear with no cause.

## Decision

1. A part keeps a **history** of events: what happened, where, and the wear it left (`WearEvent`). Its wear is
   the sum of the history, at most 100; its health is 100 minus that, or 0 when it gives no output. Nothing
   wears with time: the world's clock does not touch it.
2. `Hall::record` writes an event; it is the only way a part wears. Events in flight (overheat, a hit, a hard
   landing) will call it when they exist; none is made up now.
3. A new standard module has no history: 100. The used No. 8 of the scrap shelf has three events — an overheat
   of the bus (22), a hard landing (25), a shard in the case (15) — 62 in all, health 38.
4. **Seen on inspection:** the line of the eyes names the events and the wear; the tester reads them with their
   share.

## Evidence

Hall test: a new module wears 0 and is 100; No. 8 has three events and 62; a long time changes neither; an event
adds its share; wear stops at 100.
