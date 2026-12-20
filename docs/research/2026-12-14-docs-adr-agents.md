# ПВ-001. Documents, ADRs, owners, agents, executable rules (Документы, ADR, владельцы, агенты, исполняемые правила)

Status: draft, 2026-12-14; copied into the repository 2026-12-20. Source: the Claude project folder, `cascade/review/notes/2026-12-14-practices.md`. The text below is the full Russian text, unchanged except that nothing was changed. Explanation, not norm: rules live in [../rules/](../rules/README.md), decisions in [../decisions/](../decisions/README.md); «what we take» is a proposal until Alex's word or an ADR ([README](README.md), rule 6).

| Field | Value |
| --- | --- |
| ID | ПВ-001 |
| Created | 2026-12-14 |
| Domain | process |
| Also | — |
| Tags | process-and-agents |
| In one line | How good projects keep documents, ADRs, code owners and rules that agents can execute (the basis of the 14 December review); text in English |

---

## Practices research: docs, ADRs, ownership, stacked PRs, AI agents, executable rules, game design docs (полный текст)

Researched 2026-12-14. "Read" = page opened with WebFetch (the fetch tool returns a model summary plus quotes, so quotes are as the tool returned them). "Snippet only" = seen in search results, page not opened. Nothing below is from memory.

Context: solo-led game project; Claude and Codex agents write most docs and code in one GitHub repo. Observed problems: conflicting claims about which source of truth wins (external wiki/docs tool vs repo); ADRs with stale status lines and number collisions across parallel branches; rules with checks described but not in CI; agents stacking long draft-PR chains on an unmerged base; normative text copied into 4-5 files and drifting; agents editing files owned by someone else; agent-written ADRs treated as accepted on unmerged branches.

---

## 1. Single source of truth, docs-as-code, no duplication

### Sources
1. **GitLab Handbook, "Handbook Usage"**, https://handbook.gitlab.com/handbook/about/handbook-usage (no date shown). Read (second half of page; first half was nav only).
   - "When communicating something always include a link to the relevant (and up-to-date) part of the handbook instead of including the text"
   - "Only communicate a (proposed) change through a change to the handbook"
   - "Having a 'handbook first' mentality ensures there is no duplication; the handbook is always up to date"; warns against "a conflicting or duplicative source of truth".
   - Has a section heading "Single Source of Truth" under Information architecture.
2. **GitLab Handbook, "The importance of a handbook-first approach to communication"**, https://handbook.gitlab.com/handbook/company/culture/all-remote/handbook-first/ (no date). Read (second half).
   - "GitLab is intentional about documenting in a manner that creates a single source of truth."
   - "Document the solution first, then announce via Slack or email."
   - Risk: "content frequently falls out of date, which triggers a company-wide belief that the information cannot be trusted".
   - "code owners and DRIs (directly responsible individual) are ultimately responsible for reviewing each proposal".
3. **Google Style Guides, "Documentation Best Practices" (docguide)**, https://google.github.io/styleguide/docguide/best_practices (no date). Read.
   - "A small set of fresh and accurate docs is better than a large assembly of 'documentation' in various states of disrepair." ("alive but frequently trimmed, like a bonsai tree")
   - "Change your documentation in the same CL as the code change." Reviewers should insist on it.
   - "Dead docs are bad." "Default to delete or leave behind if migrating."
   - Duplication: "Do not write your own guide to a common Google technology or process. Link to it instead."
4. **Write the Docs, "Docs as Code"**, https://www.writethedocs.org/guide/docs-as-code/ (no date). Read.
   - Docs use the dev toolchain: issue tracker, Git, plain-text markup, code review, automated tests.
   - "You can block merging of new features if they don't include documentation."
5. **Diátaxis, "Start here"**, https://www.diataxis.fr/start-here/ (no date). Read.
   - Four types: tutorials, how-to, reference, explanation. "Crossing or blurring the boundaries described in the map is at the heart of a vast number of problems in documentation." Tutorials should give minimal explanation and link out to a separate explanation page. Reference should be "accurate, complete, reliable information, free of distraction and interpretation".

### Takeaways
- Good: one canonical home per rule (in the repo, versioned, reviewed); every other place, external wiki and agent files included, links to it. Change the canonical page first, then announce. Doc and code change land in the same PR.
- Bad: the same normative rule pasted into README, AGENTS.md, CLAUDE.md, wiki and a design doc; two places each claim to win. GitLab names the outcome: people stop trusting the docs.
- Applied to this repo: declare in one place (for example the repo root README or a SOURCE-OF-TRUTH note) that the repo wins and the external tool mirrors or links; mix of reference (normative rules) and explanation (rationale) per Diátaxis helps keep rules in one reference page and context elsewhere.

---

## 2. ADR lifecycle, status, superseding, numbering in parallel work

### Sources
1. **Michael Nygard, "Documenting Architecture Decisions"**, Cognitect, 2011-11-15, https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions. Read.
   - "ADRs will be numbered sequentially and monotonically. Numbers will not be reused."
   - "If a decision is reversed, we will keep the old one around, but mark it as superseded."
   - Status: proposed (stakeholders not yet agreed) -> accepted; later "deprecated" or "superseded" with a reference to the replacement.
2. **Martin Fowler, "Architecture Decision Record" (bliki)**, 2026-03-24, https://www.martinfowler.com/bliki/ArchitectureDecisionRecord.html. Read.
   - "Once an ADR is accepted, it should never be reopened or changed - instead it should be superseded."
   - Statuses: proposed, accepted, superseded. Keep ADRs in the repo of the code they apply to (e.g. doc/adr), one file each.
3. **AWS Prescriptive Guidance, "ADR process"**, https://docs.aws.amazon.com/prescriptive-guidance/latest/architectural-decision-records/adr-process.html (no date). Read.
   - Lifecycle Proposed -> (rework stays Proposed) -> Accepted or Rejected (with reason) -> Superseded.
   - "When the team accepts an ADR, it becomes immutable." "Changes to an existing ADR requires creating a new ADR ... and approving the ADR."
   - Each ADR has an owner who drives review and updates the status.
4. **Microsoft Azure Well-Architected, "Architecture decision record"**, updated 2026-04-13, https://learn.microsoft.com/en-us/azure/well-architected/architect-role/architecture-decision-record. Read.
   - "The ADR serves as an append-only log. Don't go back and edit accepted records. If a decision changes, write a new record that supersedes the original and link the two together."
5. **GDS Way (UK Government Digital Service), "Documenting architecture decisions"**, last reviewed 2026-03-05, https://gds-way.digital.cabinet-office.gov.uk/standards/architecture-decisions.html. Read.
   - Proposed: no explicit status needed, "the pull request's status reflects the decision until it's accepted". Accepted: an ADR on main is assumed accepted. Superseded: add "Status: superseded" under the heading and link the new ADR. Propose ADRs via PRs (draft PRs fine); track unimplemented ADRs in the issue tracker.
6. **MADR (Markdown Any Decision Records)**, https://adr.github.io/madr (4.0.0 released 2024-09-17). Read.
   - Status field (optional): proposed | rejected | accepted | deprecated | superseded by ADR-0123. File name NNNN-title-with-dashes.md, "NNNN is a consecutive number"; with category subfolders, numbers are unique only within a category.
7. **MADR issue #28 "Numbering sequence can break when different PRs create ADRs at the same time"**, https://github.com/adr/madr/issues/28 (no dates on comments). Read.
   - Options discussed: lock file with last number; CI check that fails a PR when two ADRs share a number (added to madrlint); placeholder name renamed to PR number on acceptance (Rust RFC style); date prefixes (YYYYMMDD) as in Rails migrations, which can still collide on the same day; no single agreed answer.
8. **log4brains ADR "Use the ADR slug as its unique ID"**, 2020-10-16, https://thomvaill.github.io/log4brains/adr/adr/20201016-use-the-adr-slug-as-its-unique-id/. Read.
   - Problem: numbered files "cause an issue during a git merge when two developers have created a new ADR on their respective branch." Decision: "we won't use ADR numbers anymore"; filenames are date-prefixed slugs.
9. **Rust RFC Book, introduction**, https://rust-lang.github.io/rfcs/introduction.html. Read.
   - Name the file 0000-my-feature.md; "Don't assign an RFC number yet; This is going to be the PR number." Rename once the PR exists. "Only very minor changes should be submitted as amendments"; bigger changes are new RFCs with a note on the original.
10. **adr-tools README (npryce)**, https://raw.githubusercontent.com/npryce/adr-tools/master/README.md. Read.
    - `adr new -s 9 <title>` creates a new ADR flagged as superseding ADR 9 and changes ADR 9's status to show it is superseded.
11. **Spotify Engineering, "When Should I Write an Architecture Decision Record"**, Josef Blake, 2020-04-14, https://engineering.atspotify.com/2020/4/when-should-i-write-an-architecture-decision-record. Read.
    - Write one "Almost always!"; backfill undocumented decisions; big changes go RFC first then ADR; "ADRs can be lightweight." No status guidance.
- joelparkerhenderson/architecture-decision-record: snippet only (search listing), not opened.
- Several public GitHub issues show the same collision problem in agent-heavy repos (e.g. "ADR numbers collide between concurrent branches — allocate at merge, not at write"): snippet only, not used as authority.

### Takeaways
- Good: ADR status changes only by merge. Proposed = open PR; Accepted = on main (GDS). Accepted ADRs are append-only; change = new ADR that supersedes, plus a one-line pointer in the old one (Nygard, Fowler, AWS, Microsoft). IDs that cannot collide: PR number (Rust RFC), date+slug (log4brains), or a placeholder renumbered at merge; plus a CI check that fails on duplicate IDs and on status values outside the allowed set (MADR #28).
- Bad: each branch takes "the next number" at write time; ADR files on unmerged branches say "Accepted"; editing an accepted ADR in place so its status line goes stale; status lines that no tool checks.

---

## 3. Ownership: CODEOWNERS, docs owners, branch protection

### Sources
1. **GitHub Docs, "About code owners"**, https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners. Read.
   - CODEOWNERS in .github/, root or docs/; "the last matching pattern takes the most precedence"; owners need explicit write access; owners auto-requested for review (not on draft PRs).
   - Enforcement needs branch protection "Require review from Code Owners". Protect the CODEOWNERS file itself by giving it an owner. File used is the one on the PR's base branch. Available on public repos on Free, private repos on paid plans.
2. **GitHub Docs, "About protected branches"**, https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches. Read.
   - Required status checks; required code owner review; required conversation resolution; "Do not allow bypassing" applies rules to admins too; option to dismiss stale approvals when the merge base changes.
3. **GitLab Docs, "Metadata" (documentation front matter)**, https://docs.gitlab.com/development/documentation/metadata. Read.
   - Every doc page has stage, group, info front matter; a rake task generates CODEOWNERS from the group field; unknown group = unassigned page.
4. **PostHog Handbook, docs ownership**, https://posthog.com/handbook/content-and-docs/docs (no date). Read.
   - "We aim to have a named individual for most areas of the docs." "Product teams are responsible for ensuring their docs are up-to-date." Anyone may still submit improvements.
5. **Claude Code docs, best practices** (enforcement section, see topic 5): a PreToolUse hook or `Edit(./path/**)` deny rule blocks agent edits to protected paths. Read.

### Takeaways
- Good: an owner field on each normative doc (front matter) that generates or matches CODEOWNERS; branch protection with code-owner review, required checks and no bypass; in agent tooling, deny rules or hooks on paths the agent must not touch.
- Bad: ownership written only in prose ("only X edits this file") with no CODEOWNERS, no required review, and no agent-side deny rule, so nothing stops an agent. Note for a solo owner: GitHub Docs, "Approving a pull request with required reviews" (https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/reviewing-changes-in-pull-requests/approving-a-pull-request-with-required-reviews, read) states "Pull request authors cannot approve their own pull requests." So if the solo owner opens the PRs, required code-owner review blocks them; it fits best when agents open PRs (from a bot/agent identity) and the owner reviews. Otherwise enforce ownership with a CI path check instead (my inference).

---

## 4. Stacked PRs / stacked diffs

### Sources
1. **GitHub Docs, "About stacked PRs"**, https://docs.github.com/en/pull-requests/get-started/about-stacked-prs (public preview 2026, judged from page URL params). Read.
   - Bottom PR targets main, each PR above targets the one below. "pull requests must merge from the bottom up." When the bottom merges, remaining branches are rebased automatically. Merge requirements come from the bottom PR's base branch; branch protection (incl. CODEOWNERS) applies to every PR in the stack. Suggested for "sequences of dependent tasks, such as those generated by AI agents".
2. **GitHub Docs (Copilot), "Stack AI-generated code in pull requests"**, https://docs.github.com/en/copilot/tutorials/stack-ai-generated-code-in-pull-requests. Read.
   - Keep each layer small, one purpose; if it needs a long description "it is probably too big". Review bottom-up. Risk: errors in the bottom layer carry into every layer above; make fixes on the layer they belong to and rebase upward. Use auto-merge/merge queue to land each layer once approved.
3. **Thoughtworks Technology Radar, "Stacked pull requests"**, Vol. 35, 2026-11-04, https://www.thoughtworks.com/de-de/radar/techniques/stacked-pull-requests. Read.
   - Ring: Caution. "often a workaround for poor upfront decomposition." "Stacking doesn't create decomposition problems; it exposes ones that were already there." Habitual stacking can become one enormous change; prefer planning work into tiny self-contained units.
4. **The Pragmatic Engineer, "Stacked Diffs"**, Gergely Orosz, 2023-10-17, https://newsletter.pragmaticengineer.com/p/stacked-diffs. Read.
   - Origin: Google "chaining", Meta's Phabricator popularised "stacked diffs". Benefit: authors stay unblocked, small reviewable diffs. Costs: frequent rebasing, "relatively complicated", needs strong git skills; at Google, children of a changed parent become orphans that cannot merge.
5. **Graphite, "Best practices for reviewing stacks"**, https://graphite.com/docs/best-practices-for-reviewing-stacks. Read.
   - Review bottom-up; review as soon as tagged (waiting for downstack merges "serializes reviews"); flag PRs over ~250 lines / 25 files; enable merge-when-ready.

### Takeaways
- Good: short stacks (2-4) of small single-purpose PRs, the bottom one reviewed and merged first, with tooling that restacks automatically; the base is something that is going to merge soon.
- Bad: an agent keeps adding draft PRs on top of an unreviewed, unmerged base; a change to the base invalidates everything above (orphans, rebase churn); stack used instead of planning (Thoughtworks). Practical guard: a cap on open stacked PRs per agent and a rule that a new layer needs the base to be ready for review.

---

## 5. Working with AI coding agents: instruction files, attribution

### Sources
1. **AGENTS.md (agents.md)**, https://agents.md/. Read.
   - "README for agents": build/test commands, conventions. Root file plus nested ones in subprojects; nearest file wins; explicit user prompt overrides. Migrate other agent files by renaming to AGENTS.md and symlinking the old name. No length limit given; treat as living doc.
2. **OpenAI Codex docs, "Custom instructions with AGENTS.md"**, https://learn.chatgpt.com/docs/agent-configuration/agents-md (redirected from developers.openai.com/codex/guides/agents-md). Read.
   - Discovery: global (~/.codex, AGENTS.override.md first), then root-to-cwd, one file per directory; later (closer) files override. Combined size capped by project_doc_max_bytes, default 32 KiB; split into nested files to avoid truncation. "Keep rules concise".
3. **Claude Code docs, "How Claude remembers your project" (memory)**, https://code.claude.com/docs/en/memory. Read.
   - "target under 200 lines per CLAUDE.md file. Longer files consume more context and reduce adherence." Use path-scoped `.claude/rules/`; imports (`@path`) organise but do not reduce context cost.
   - "if two instructions contradict each other, Claude may pick one arbitrarily." Periodically remove outdated or conflicting instructions; `/doctor prompt-audit` checks for conflicts.
   - "Claude treats CLAUDE.md files and auto memory as context. They aren't enforced configuration." To block an action use a PreToolUse hook.
   - Reads AGENTS.md when no CLAUDE.md exists; a CLAUDE.md can import AGENTS.md so both tools share one file.
4. **Claude Code docs, "Best practices"**, https://code.claude.com/docs/en/best-practices. Read.
   - "Keep CLAUDE.md short": commands to confirm work, things Claude can't see from code.
   - "If something has to happen every time, make it a hook, a deny rule, or a managed setting. CLAUDE.md is for guidelines, and Claude is allowed to decide a guideline doesn't apply."
   - "If you keep adding emphasis to a CLAUDE.md line and Claude still misses it, that's a sign the line belongs in a hook." Keep the enforced set small.
   - Give Claude a check to run (tests, typecheck, Stop hook, CI) and ask for evidence.
5. **Anthropic, "Using CLAUDE.md files"**, 2025-11-25, https://claude.com/blog/using-claude-md-files. Read.
   - "keep it concise"; each addition "should solve a real problem you have encountered"; break information into separate files and reference them.
6. **GitHub Docs, "About customizing Copilot responses" (custom instructions)**, https://docs.github.com/en/copilot/concepts/prompting-and-context/custom-instructions. Read.
   - Files: .github/copilot-instructions.md, .github/instructions/*.instructions.md (path-specific), AGENTS.md / CLAUDE.md / GEMINI.md. "avoid providing conflicting sets of instructions." Keep instructions short, self-contained, broadly applicable; use path-specific files.
7. **GitHub Docs, "Creating a commit with multiple authors"**, https://docs.github.com/en/pull-requests/committing-changes-to-your-project/creating-and-editing-commits/creating-a-commit-with-multiple-authors. Read.
   - Trailer `Co-authored-by: NAME <EMAIL>` after a blank line; use the co-author's GitHub-linked email (or no-reply) for it to count.
8. **GitHub Changelog, "Trace any Copilot coding agent commit to its session logs"**, 2026-03-20, https://github.blog/changelog/2026-03-20-trace-any-copilot-coding-agent-commit-to-its-session-logs. Read.
   - Agent commits are "authored by Copilot, with the human who gave Copilot the task marked as the co-author"; new `Agent-Logs-Url` trailer links each commit to its session.
9. **Microsoft Code-With Engineering Playbook, "Copilots"**, https://microsoft.github.io/code-with-engineering-playbook/developer-experience/copilots. Read.
   - "maintain transparency about authorship for accountability, code review, and auditing purposes"; agent opens a PR for human review; team convention for attribution.
10. **SSW Rules, "Attribute AI-assisted commits with co-authors"**, updated 2026-12-03, https://www.ssw.com.au/rules/attribute-ai-assisted-commits-with-co-authors. Read.
    - Example Claude trailer `Co-Authored-By: Claude <model> <noreply@anthropic.com>`; add yourself as co-author to show you reviewed it.

### Takeaways
- Good: one short instruction file (AGENTS.md as the shared source, CLAUDE.md importing it), well under 200 lines / 32 KiB, that links to canonical docs instead of restating rules; path-scoped rules for areas; hard rules as hooks/deny rules/CI, not prose; consistent attribution trailers (Co-authored-by, plus a session/log link where available) so agent work is traceable; a human merge is the acceptance point.
- Bad: separate CLAUDE.md, AGENTS.md, copilot-instructions and wiki pages each carrying their own copy of rules (vendors say conflicts make the agent pick arbitrarily); writing "IMPORTANT" louder instead of adding a check; treating agent-authored text as decided without a human merge.

---

## 6. Executable specifications, rule IDs traced to tests, docs linting in CI

### Sources
1. **InfoQ, "Interview and Book Review: Specification by Example"** (Gojko Adzic), Shane Hastie, 2011-10-24, https://www.infoq.com/articles/specification-by-example-book. Read.
   - "Living documentation is the end-product of Specification by Example." Patterns: derive scope from goals, illustrate with examples, refine, "Automating validation without changing specifications", "Validating frequently", evolve the documentation system. Docs stay trustworthy because they are executed.
2. **Thoughtworks Radar, "Architectural fitness function"**, last updated 2018-05-15, https://thoughtworks.com/radar/techniques/architectural-fitness-function. Read.
   - Definition from Building Evolutionary Architectures: a fitness function "provides an objective integrity assessment of some architectural characteristics". Ring: Trial.
3. **Thoughtworks, "Fitness function-driven development"**, Paula Paul and Rosemary Wang, 2019-01-11, https://www.thoughtworks.com/insights/articles/fitness-function-driven-development. Read.
   - Fitness functions run in delivery pipelines as automated gatekeepers; "Architecture ... can be expressed in code"; examples: no plaintext secrets, coverage threshold.
4. **Wikipedia, "Requirements traceability"**, https://en.wikipedia.org/wiki/Requirements_traceability. Read.
   - "the ability to describe and follow the life of a requirement in both a forwards and backwards direction"; verification links from requirement to test, often in a traceability matrix; a requirement with no test is an incomplete trace.
5. **GitLab Docs, "Documentation testing"**, https://docs.gitlab.com/ee/development/documentation/testing.html. Read.
   - CI job `docs-lint markdown` runs Vale + markdownlint + custom checks and fails the MR on errors (custom checks include required ownership front matter). Link checks, Mermaid checks, generated-docs-in-sync checks. Same tool versions locally and in CI; optional pre-push hook.
6. **Vale README**, https://raw.githubusercontent.com/vale-cli/vale/v3/README.md. Read.
   - Offline prose linter with YAML rules (existence, substitution), markup-aware, runs in CI.
7. **lychee README**, https://github.com/lycheeverse/lychee. Read.
   - Fast link checker for Markdown/HTML/local files; GitHub Action lycheeverse/lychee-action.
- markdownlint itself: covered via GitLab docs (item 5); its own page not opened.

### Takeaways
- Good: every normative rule has a stable ID (e.g. RULE-GAMEPLAY-012) and at least one test or CI check that names that ID; a CI job lists rules without a check and fails (or reports) on them; docs lint (markdownlint, Vale with project vocabulary, lychee for links, custom scripts for ADR status/ID uniqueness and owner front matter) runs as a required status check.
- Bad: a rule doc that says "CI checks X" with no job behind it; checks that only report and never block; rules identified only by prose so no tool can trace them.

---

## 7. Game dev: design docs, one-page designs, vertical slice, greybox

### Sources
1. **GDC Vault, "One-Page Designs"**, Stone Librande (EA/Maxis), GDC 2010, https://www.gdcvault.com/play/1012356. Read (abstract).
   - One-page design docs "based on the idea that most people only read the first page anyway"; examples from Diablo III, The Simpsons, Spore.
2. **Game Developer, "The goal of design is to efficiently communicate ideas"**, Danielle Riendeau, 2026-07-16, https://www.gamedeveloper.com/design/-the-goal-of-design-is-to-efficiently-communicate-ideas-. Read.
   - Revisits the talk: alternatives to "design bibles" and disconnected wikis; fitting a design on one page forces the designer to understand it; visual, cross-discipline; hang it on the wall.
3. **MCV/Develop, "Death of the game design document"**, James Sweatman (Jagex), 2014-07-18, https://www.mcvuk.com/development-news/death-of-the-game-design-document/. Read.
   - Big GDDs go out of date "in at least one major place", rarely read, rigid. Use minimal living docs, player stories ("As a player I can do x with y in order to feel z"), prototype first, record outcomes of prototyping as the design reference. Still needed for outsourced/multi-studio work.
4. **Game Developer, "Writing a GDD your team can actually use"**, Abby Kelling, 2014-10-06, https://gamedeveloper.com/design/writing-a-gdd-your-team-can-actually-use. Read.
   - "GDDs are living and breathing beasts"; "The GDD doesn't have to be the documentation's home, it can just be the hub"; one editor owns it; "Design docs are a reference source, not a task management tool."
5. **Game Developer, "Agile Game Development part 3: Working game vs GDD"**, Janusz Tarczykowski, 2020-10-15, https://gamedeveloper.com/programming/agile-game-development-part-3-working-game-vs-gdd. Read.
   - Short role-specific docs revised every few weeks; "don't treat this document as a bible."
6. **Game Developer, "What you should take out of Pre-Production"**, Harry Florencio, 2022-02-04, https://www.gamedeveloper.com/game-platforms/what-you-should-take-out-of-pre-production. Read.
   - Pre-production yields validated gameplay (prototypes), defined pipelines with acceptance criteria, current docs. Vertical slice = "a slice of the game experience that shows you a small piece of everything that is core"; timebox it or teams "can iterate on it forever"; a feature is done only when documented (Definition of Done).
7. **Ron Gilbert, "Vertical Slice"**, Grumpy Gamer, 2011-07-08, https://grumpygamer.com/vertical_slice. Read.
   - Counterpoint: vertical slices for publishers are "one of the dumbest things the game industry has ever come up with"; prefers targeted prototypes for risky gameplay or tech.
8. **Epic Games docs, "Greyboxing in Unreal Editor for Fortnite"**, https://dev.epicgames.com/documentation/en-us/fortnite/greyboxing-in-unreal-editor-for-fortnite. Read.
   - Greybox = "a playable rough draft of a level to get a sense of its gameplay before polishing its look"; playtest the blockout before props and art.
9. **Robert Yang, "How to Graybox / Blockout a 3D Video Game Level"**, 2017-09-15, https://www.blog.radiator.debacle.us/2017/09/how-to-graybox-blockout-3d-video-game.html. Read.
   - Know the intended play first; "stay fast and loose"; test in engine ASAP; document fixed dimensions because "No one can read your mind"; expect to discard layouts.

### Takeaways
- Good: short living design pages (one page per feature/system) linked from a hub; a timeboxed vertical slice or targeted prototypes with explicit "done" criteria; greybox and playtest before art; design decisions recorded from prototype results.
- Bad: a growing GDD "bible" plus copies in other tools; specs written far ahead of a playable build; slice scope that grows without a timebox.

---

## Mapping to the observed problems (my synthesis, not a source claim)
| Problem | Practice that addresses it | Sources |
|---|---|---|
| Wiki vs repo disagree on which wins | One declared SSoT; others link; change SSoT first | GitLab handbook; Google docguide; Write the Docs |
| ADR stale status, number collisions | Status from merge state; append-only + supersede; PR-number or date+slug IDs; CI duplicate-ID check | GDS; Fowler; AWS; MADR #28; log4brains; Rust RFC |
| Checks described but not in CI | Rule IDs traced to tests; fitness functions in pipeline; required status checks | Adzic; Thoughtworks; GitLab docs testing; GitHub protected branches |
| Long draft-PR stacks on unmerged base | Small stacks, bottom-up merge, decompose first | GitHub stacked PRs; Copilot stacking tutorial; Thoughtworks Radar; Pragmatic Engineer |
| Normative text in 4-5 files | Link don't copy; one short agent file importing shared AGENTS.md | Google docguide; Claude Code memory; Copilot custom instructions; Codex |
| Agents edit others' files | CODEOWNERS + required review; agent deny rules/hooks | GitHub CODEOWNERS; Claude Code best practices |
| Agent ADRs accepted on unmerged branches | Accepted = merged to main by a human; attribution trailers | GDS; Copilot changelog; MS playbook |
