# Передача Cascade новой локальной сессии (15 декабря 2026)

Status: notes, copied 2026-12-20 from the Claude project folder, `cascade/handoff/README.md`. Handing the project to a new Claude session on 15 December. Explanation, not norm: working material in Russian (some in English) with sources; the reviews in [docs/research](../../README.md) are what to cite.

---

## Передача Cascade новой локальной сессии (15 декабря 2026) (полный текст)

- [2026-12-15-opening-prompt.md](2026-12-15-opening-prompt.md): стартовый промпт, вставить первым сообщением.
- Задание сессии в репозитории: `docs/tasks/2026-12-15-claude-takeover.md` (PR #17, ветка `claude/2026-12-15-takeover`, не слит). Там же таблица «Что забрать у Codex».
- [research/2026-12-15-handoff-practices.md](../../2026-12-15-handoff-practices.md): практика передачи проекта агенту, с источниками (англ.).
- Основа разбора Codex: `../review/2026-12-14-findings.md`, `../review/2026-12-14-solutions.md`, `../review/notes/2026-12-14-codex-code.md`.
- Пробный откат `8d98c8c` на `c49f9f0` (15 декабря): конфликты в ci.yml, AGENTS.md, build.sh, cascade-web/src/lib.rs, docs/README.md, decisions/README.md, design/README.md, vision.md. Ангар Т-3 от кода Codex не зависит; его шаги CI сидят в задании Codex `day-one-route`.
