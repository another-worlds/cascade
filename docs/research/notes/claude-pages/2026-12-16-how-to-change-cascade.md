# Как вносить изменения в Cascade

Status: notes, copied 2026-12-20 from the Claude page https://claude.ai/artifact/Fk5pCA926qrFZqHpR53mEs. How to change Cascade (как вносить изменения в Cascade), the source page of CONTRIBUTING.md. The rule in force is CONTRIBUTING.md. Explanation, not norm: working material in Russian (some in English) with sources; the reviews in [docs/research](../../README.md) are what to cite.

---

## Как вносить изменения в Cascade (полный текст)

Dec 15, 2026 · @Alex

## Суть

Любое изменение попадает в main одним путём, от человека и от агента: короткая ветка → маленький PR про одно → зелёный CI → обзор хозяина зоны → слияние сжатием (squash, весь PR ложится в main одной записью). Прямых пушей в main нет ни у кого. Срезы идут по-другому: они живут в своих ветках и кодом в main не попадают, об этом раздел «Срезы и видение».

Правило живёт в одном файле, `CONTRIBUTING.md`; `AGENTS.md` и `CLAUDE.md` ссылаются на него и не повторяют. Так одно правило не расходится в трёх копиях.

Собрано по записям проекта за 12–15 декабря и по практике индустрии. Нынешний `AGENTS.md` здесь не прочитан: доступа к репозиторию у этого сеанса нет. Локальная сессия сверит текст с ним, когда будет вносить.

## Ветки и PR

main — единственная долгая ветка; всё остальное живёт день-два и удаляется после слияния.

1. Ветка от свежего main, имя «кто/что»: `misha/jump-tuning`, `claude/2026-12-16-hangar-door`.
2. Один PR — одна законченная правка в одной зоне. Ориентир 100–300 строк; больше — режем на шаги, и каждый следующий шаг начинается от main после слияния предыдущего, без стопок неслитых PR.
3. Начал работу — сразу открыть черновой PR (draft). Так все видят, кто где работает, и двое не берутся за одно.
4. Перед слиянием ветка обновлена от main, CI зелёный.
5. Слияние только сжатием (squash); ветка удаляется сама.

## Кто проверяет и кто сливает

CI проверяет всех; человек смотрит то, что меняет чужую зону или общие файлы.

| Чей PR | Кто смотрит | Кто сливает |
| --- | --- | --- |
| Агент Claude (локальная сессия) | CI; Codex делает обзор как совет | Сам, при зелёном CI и в пределах своего задания. Чужая зона или общие файлы — ждёт твоего одобрения |
| Миша | CI; Алекс одобряет (обзор Codex или Claude в помощь) | Миша, после одобрения и зелёного CI |
| Алекс | CI; обзор Codex по желанию | Сам, при зелёном CI |

Одобрение агента — совет, не допуск: одобряет только человек. Так делает и GitHub со своим агентом: его PR сливает человек, а тот, кто поручил работу агенту, не может сам её одобрить.

## Срезы и видение

Срез — это проверка идеи, а не часть грейбокса. Договорённость Алекса и Миши от 15 декабря: у каждого среза своя ветка, в main и в грейбокс его код не сливают, а общим становится только то, о чём вы оба договорились в видении.

1. Срез делают в своей ветке `slice/имя`; грейбокс от него не зависит.
2. Каждый срез записан в реестре срезов (один документ): какой вопрос он проверяет, где лежит, чем кончился.
3. Решение из среза попадает в документ видения отдельным PR, и сливают его, только когда одобрили оба.
4. Дальше решение идёт в план, а код пишется заново в спринте обычным путём: маленькие PR по зонам.

Открыто: замораживать ли ветку среза тегом в конце, и делать ли «одобрили оба» жёстким в GitHub. Сейчас обход для админа пропускает и одобрение Миши, так что пока это договорённость.

## Зоны: как не мешать друг другу

Идея Миши верная: делить проект на блоки по смыслу и править их маленькими PR. Зона — это папка с хозяином, а хозяин записан в `.github/CODEOWNERS`. Это файл, по которому GitHub сам зовёт хозяина на обзор, если PR трогает его файлы.

| Зона | Папки (сверить с репозиторием) | Хозяин |
| --- | --- | --- |
| Ядро: тело, движение, мир, правила | `crates/cascade-core` | Алекс |
| Сборка для браузера и грейбокс | `crates/cascade-web`, `apps/greybox` | Алекс |
| Зона Миши | папка, с которой Миша начнёт (например, движение персонажа) | Миша |
| Общие файлы | `CONTRIBUTING.md`, `AGENTS.md`, `CLAUDE.md`, `docs/vision.md`, `docs/rules/`, `.github/`, `Cargo.toml` | Алекс |

Большую нарезку заранее не делаем. Если движение, настройки и мир сейчас лежат в одном файле, вынести нужный блок в свой модуль — это первая маленькая задача, когда за него берётся второй человек. Следующий блок выносим, когда двое второй раз столкнутся в одном файле.

Общие файлы правим только отдельным PR про них и с одобрением Алекса: от них зависит работа всех.

## Коммиты

Важен только заголовок PR: при сжатии он становится единственной записью в истории main. Коммиты внутри ветки — как удобно.

- Формат заголовка по Conventional Commits (общепринятое соглашение «тип(зона): что сделано»): `feat(movement): прыжок с разбега`, `fix(world): падение сквозь пол ангара`.
- Типы: `feat` — новое для игрока, `fix` — исправление, `docs` — документы, `refactor` — перестройка без изменения поведения, `test`, `chore` — обслуживание.
- Агенты работают под аккаунтом Алекса, поэтому в коммит добавляют строку `Co-Authored-By:` с именем агента. Так в истории видно, что сделал агент, а что человек.

## Что включить в GitHub (делает Алекс)

main сейчас не защищён, поэтому правило держится только на договорённости. Пять настроек делают его настоящим.

1. **Settings → Rules → Rulesets → New branch ruleset** на ветку по умолчанию (main):
   - Require a pull request before merging, 1 одобрение, Require review from Code Owners (хозяин зоны должен одобрить), Dismiss stale approvals (новый коммит снимает старое одобрение).
   - Require status checks to pass: все задания CI из `ci.yml`.
   - Block force pushes и Restrict deletions (включены по умолчанию).
2. **Bypass list** того же набора: роль Repository admin, режим For pull requests only. Алекс и агенты под его аккаунтом сливают свои PR без чужого одобрения, но только через PR, без прямых пушей. Цена: обход снимает и требование зелёного CI, так что «агент сливает только зелёное» остаётся записанным правилом. Сделать его жёстким можно отдельным аккаунтом для агентов; пока решено работать под одним.
3. **Settings → General → Pull Requests**: оставить только Allow squash merging и включить Automatically delete head branches.
4. **Collaborators**: у Миши роль Write, не Admin, иначе обход достанется и ему.
5. Файл `.github/CODEOWNERS` и `CONTRIBUTING.md` вносит локальная сессия одним PR.

## Источники

- [GitHub flow](https://docs.github.com/en/get-started/using-github/github-flow): короткая ветка, PR, обзор, слияние, удаление ветки.
- [DORA: trunk-based development](https://dora.dev/capabilities/trunk-based-development/): не больше трёх активных веток, слияние в main хотя бы раз в день, маленькие порции.
- [Google: small CLs](https://google.github.io/eng-practices/review/developer/small-cls.html): одна самостоятельная правка; 100 строк обычно нормально, 1000 обычно слишком много.
- [GitHub: about code owners](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners): файл CODEOWNERS и обязательный обзор хозяина.
- [GitHub: available rules for rulesets](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets) и [creating rulesets](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/creating-rulesets-for-a-repository): названия настроек и режим обхода For pull requests only.
- [GitHub: approving with required reviews](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/reviewing-changes-in-pull-requests/approving-a-pull-request-with-required-reviews): автор не может одобрить свой PR.
- [GitHub: risks and mitigations for Copilot cloud agent](https://docs.github.com/en/copilot/concepts/agents/cloud-agent/risks-and-mitigations): PR агента сливает человек; тот, кто поручил работу, не одобряет её сам.
- [Conventional Commits 1.0.0](https://raw.githubusercontent.com/conventional-commits/conventionalcommits.org/refs/heads/master/content/v1.0.0/index.md): формат «тип(зона): описание».
