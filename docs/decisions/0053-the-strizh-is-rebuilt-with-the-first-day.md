# 0053. «Стриж» is rebuilt from scratch with the first day (Стриж сносится вместе с Первым днём)

Status: accepted, 2026-12-21, on Alex's word; merged to `main` only with the
verbal OK of Alex and Misha (CONTRIBUTING.md). Author: Claude. The decision is
Alex's own; the scope and the wording are Claude's. Alex has not read this
file. Supersedes [ADR 0032](0032-the-players-ship.md) (the player's ship
«Стриж» СТ-20 of the Drake Cutter's class).

## Context

Codex's research ПВ-040 (PR #119, how to make 3D models with Blender) and
brief 04 of the MVP set (PR #118) rebuild all geometry of «Первый день» from
scratch, the ship included: «Всю старую геометрию Первого дня, в том числе
город, ST400, „Стриж“ и погрузчик, создаём заново». Brief 04 puts a new
universal ship in place of «Стриж». On 20 December Alex had said
«отдельный корабль пока что не надо делать» and chose «все три» (a starting
ship, an extended one, a ship rented from an NPC). Claude's review of
Codex's research ([2026-12-21-codex-research-review.md](../tasks/2026-12-21-codex-research-review.md))
asked him which holds.

The question, 21 December: «Сносим вместе с Первым днём и „Стриж“?», with
two answers: «Сносим и „Стриж“: Кодекс с нуля проектирует новое судно и две
модели для аренды» or «„Стриж“ остаётся». Alex's answer: «Сносим и „Стриж“».

## Decision

1. **«Стриж» СТ-20 is not carried into the MVP.** Its size (20 × 13 × 6 m),
   its layout and its 4 SCU hold from ADR 0032 are no longer a
   specification. The player's starting ship is designed anew from the MVP
   briefs, with the rest of the first day's geometry. [Alex]
2. **«Все три» stays, with a new first rung.** A starting ship of our own,
   equipment that extends it, and a cargo ship and a mining ship rented from
   an NPC; the two rented ships are new models too. Alex's «отдельный
   корабль пока что не надо делать» now reads: the player does not buy a
   second hull in the MVP. [Alex's choice of 21 December; Claude's reading]
3. **The new ship's numbers are proposals.** The sizes in brief 04 of
   PR #118 (18 × 10 × 7 m, a 6 SCU cassette, a second 6 SCU or a mining
   unit) are Codex's trial values, not a norm, until Alex sees the new ship.
   Star Citizen stays the reference for the class and the cargo format
   (SCU boxes, grid and locks, ПВ-039). [Claude]
4. **ADR 0032 stays as a record**, as ADR 0019 asks; its status points here.
   The old ship's name may come back for the new ship; that is a small
   choice and is decided with the ship.

## Consequences

- Briefs 02, 04, 05 and 10 (cargo, hauling, mining, interception) can size
  the hold, the ramp and the mining unit for the new ship without asking.
- ПВ-031 (cargo ship and hangar) and the «Подъёмник» shape are inspiration,
  not a specification.
- Code that still uses «Стриж» stays until the new ship replaces it; this
  decision deletes nothing.
