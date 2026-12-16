# 0047. «Стриж» flies without a check when all is well (Вылет без проверки, когда всё в норме)

Status: accepted, 2026-12-16. Author: Claude. Product basis: Alex, the vision's decision 10.1: «Проверка перед
вылетом не обязательна, если всё стоит нормально (стандартные модули, верная установка, здоровье зелёное).
Кнопка «Проверка» по желанию; обязательна только когда что-то не так.»

## Context

ADR 0042 let the pilot sit only after a passed check (`ship_ready`), so even a new module fitted right needed a
press of «Проверка».

## Decision

1. The hall's core says when **all is well**: the ship has no problem (a module in its bed, fixed and plugged,
   the hatch closed, the bus on) and the module's health is green, 50 or more (`Hall::all_well`). The ship is
   **cleared** when all is well or a check has passed since the last change (`Hall::cleared`).
2. The pilot sits when the ship is cleared. Otherwise the refusal names the problems, or, with none, asks for the
   check (a module that is not green, such as the used one of the scrap shelf at 38).
3. The page follows the clearance: the dispatcher's window, the MFD, the seat. With no check made and all well,
   the ship's screen shows the five lines as they stand and «ГОТОВ К ВЫЛЕТУ»; «Проверка» still runs them.
4. Non-standard modules come with the install profiles (vision 10.3); they will not be «all well» without a
   check.

## Evidence

Hall tests: a new module fitted right is cleared before any check; the used module at 38 is not, and is after a
passed check. Day test: the field swap ends cleared without a check and the pilot sits. The route bot flies the
day without pressing «Проверка».
