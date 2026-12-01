---

description: "Task list for Terminal Flashcard Review Session"
---

# Tasks: Terminal Flashcard Review Session

**Input**: Design documents from `/specs/001-flashcard-review/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/

**Tests**: REQUIRED. The project constitution (Principle IV) mandates tests for all
core logic and every behavior change, so test tasks are included and must be
written to fail before the implementation task they cover.

**Organization**: Tasks are grouped by user story so each story is independently
implementable and testable.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1, US2, US3)
- Include exact file paths in descriptions

## Path Conventions

Single project at repository root: `src/`, `tests/`, `specs/` per
[plan.md](./plan.md).

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project initialization and toolchain

- [X] T001 Initialize the pnpm project in `package.json`: name `study-cards-cli`, `"type": "module"`, `"bin": { "study-cards": "dist/cli.js" }`, `"files": ["dist"]`, `"engines": { "node": ">=22.12.0" }`, a pinned `"packageManager"`, and scripts `dev`, `build`, `start`, `test`, `lint`, `format`, `typecheck`
- [X] T002 [P] Configure TypeScript in `tsconfig.json`: `strict: true`, `module`/`moduleResolution: nodenext`, `target: ES2023`, `rootDir: src`, `outDir: dist`, `declaration: false`
- [X] T003 [P] Configure Vitest in `vitest.config.ts`: `environment: 'node'`, include `tests/**/*.test.ts`
- [X] T004 [P] Configure ESLint in `eslint.config.js` (flat config, typescript-eslint recommended + eslint-config-prettier) and Prettier in `.prettierrc.json` (`singleQuote`, `printWidth: 100`, `trailingComma: all`, `endOfLine: lf`)
- [X] T005 [P] Add `.gitignore` covering `node_modules/`, `dist/`, `coverage/`
- [X] T006 Install dev dependencies with `pnpm add -D typescript vitest @types/node eslint @eslint/js typescript-eslint eslint-config-prettier prettier` and commit `pnpm-lock.yaml` (depends on T001)
- [X] T007 Create the CI workflow in `.github/workflows/ci.yml`: Node 22, `pnpm install --frozen-lockfile`, `pnpm lint`, `pnpm typecheck`, `pnpm test` on push and pull request, failing the job on any error (constitution §Development Workflow & Quality Gates; depends on T001 and T006)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Pure domain pieces every user story depends on. No I/O may appear in
`src/core/**` (constitution Principle IV).

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [X] T008 Create domain types in `src/core/types.ts` exactly as defined in data-model.md: `Card.question`, `Card.answer`, `Card.line`, `Card.index`; `Deck.path`, `Deck.title`, `Deck.cards`; `DeckError.code`, `DeckError.line`, `DeckError.message`; `ParseResult` union; `AnswerResult.verdict`, `.submitted`, `.expected`, `.cardIndex`
- [X] T009 Implement `normalize()` and `isCorrect()` in `src/core/evaluator.ts` following the comparison rules in `contracts/deck-format.md` (NFD, strip `\p{M}`, lowercase, collapse whitespace, trim; empty submission never matches)
- [X] T010 [P] Write unit tests for the evaluator in `tests/unit/evaluator.test.ts`: case differences, accented vs unaccented, whitespace runs and line breaks, and empty and whitespace-only submissions. Assert only what FR-011 defines; do not assert punctuation behavior until FR-011 states it (see A1 in the analysis report)
- [X] T011 Implement `parseDeck()` in `src/core/deck-parser.ts` per `contracts/deck-format.md`: BOM strip, CRLF/CR normalization, fenced-code tracking, level-2 ATX heading boundaries with trailing-hash stripping, optional level-1 title, and collection of all `DeckError`s with 1-based `line` values
- [X] T012 [P] Write table-driven unit tests for the parser in `tests/unit/deck-parser.test.ts`: minimal deck, multi-paragraph answers, `##` inside a fenced block, CRLF input, BOM input, empty question, empty answer, and cardless deck

**Checkpoint**: Core domain is complete, pure, and covered by unit tests

---

## Phase 3: User Story 1 - Review a deck from start to finish (Priority: P1) 🎯 MVP

**Goal**: Load a deck, ask one question at a time, give immediate right/wrong
feedback with the expected answer, and print a round summary.

**Independent Test**: With a three-card deck, run the built CLI, answer two cards
correctly and one incorrectly, and confirm three prompts with positions, three
immediate verdicts, and a summary of `3 questions, 2 correct, 1 incorrect`.

### Tests for User Story 1 ⚠️

> Write these tests FIRST and confirm they fail before implementing

- [X] T013 [P] [US1] Write failing unit tests for the single-round session in `tests/unit/session.test.ts`: cards asked in deck order, `nextCard()` returns `null` at the end, `submit()` yields `AnswerResult.verdict` per data-model.md, and `RoundSummary.total`/`correct`/`incorrect` stay consistent
- [X] T014 [P] [US1] Write the integration test for a full single-round session in `tests/integration/cli-session.test.ts` using `spawnSync`, a temp deck from `mkdtemp`, and piped answers; assert prompt text, feedback lines, summary line, exit code `0`, and that feedback for each answer is emitted before the next prompt is written (SC-002)

### Implementation for User Story 1

- [X] T015 [US1] Implement the `Session` class for a single round in `src/core/session.ts` with `nextCard()`, `submit()`, `isFinished()`, and `report()`, honoring `data-model.md` `Round.number`, `Round.cards`, `Round.position`, `Round.results`, `RoundSummary.round`, and `RoundSummary.missed`; no imports from `node:fs`, `node:readline`, or `node:process`
- [X] T016 [P] [US1] Implement argument parsing and help text in `src/cli/args.ts` using `node:util` `parseArgs` (`deck-path` positional defaulting to `./questions.md` per FR-002, `--help`/`-h`, `--version`/`-v`, `strict: true`, at most one positional)
- [X] T017 [P] [US1] Implement the renderer in `src/cli/render.ts`: question block with `Question N of M`, `Correct!`, `Incorrect. Expected: <answer>`, round summary, help text, and a `paint()` helper gated on `process.stdout.isTTY` and `NO_COLOR`
- [X] T018 [US1] Implement deck loading and the readline adapter in `src/cli/io.ts`: read UTF-8 with `node:fs/promises`, resolve paths with `node:path`, expose `ask()`, `write()`, `error()`, and `close()` over `node:readline/promises`
- [X] T019 [US1] Implement the session loop in `src/cli/main.ts`: parse args, load the deck, drive `Session`, render feedback, print the final report, and return exit code `0` on success
- [X] T020 [US1] Wire interrupt and end-of-input handling in `src/cli/main.ts` and `src/cli/io.ts`: on `SIGINT` close readline, print `Interrupted. Answered N of M questions.` to stderr, exit `130`; on EOF at the prompt end the session cleanly so the terminal is never left in a broken state (constitution Principle III)

**Checkpoint**: User Story 1 is fully functional and independently testable

---

## Phase 4: User Story 2 - Retry only the questions I missed (Priority: P2)

**Goal**: After a round with misses, automatically run a second round over exactly
those cards and show both rounds in the final report.

**Independent Test**: Answer two of five cards incorrectly; confirm round 2 asks
exactly those two in original order, then a final report lists both rounds and the
still-missed cards.

### Tests for User Story 2 ⚠️

- [X] T021 [P] [US2] Write failing unit tests for round composition in `tests/unit/session.test.ts`: round 2 equals round-1 incorrect cards in deck order, no round 2 when everything is correct, session ends after round 2, and `RoundSummary.missed` and `SessionReport.stillMissed` match `data-model.md`

### Implementation for User Story 2

- [X] T022 [US2] Implement retry-round logic in `src/core/session.ts`: build round 2 from incorrect results, start it automatically after the round-1 summary, and finish the session after round 2 regardless of remaining errors, keeping `data-model.md` `Round.number`, `Round.cards`, `Round.position`, `Round.results`, and `RoundSummary.missed` accurate
- [X] T023 [US2] Render the retry announcement, the combined two-round final report, and the `Still to review:` list (or the all-correct line) in `src/cli/render.ts`, driven by `SessionReport.rounds`, `SessionReport.stillMissed`, and `SessionReport.deckTotal` per `data-model.md`
- [X] T024 [P] [US2] Write the integration test for the retry flow in `tests/integration/cli-retry.test.ts`: two wrong answers out of five, assert round-2 membership, ordering, both summaries, and exit code `0`

**Checkpoint**: User Stories 1 and 2 both work independently

---

## Phase 5: User Story 3 - Recover from a missing or malformed deck (Priority: P3)

**Goal**: Replace crashes and silent empty sessions with actionable messages, a
named file, the offending line, and correct exit codes.

**Independent Test**: Run against a missing file, an empty file, and a deck with a
question that has no answer; each prints an actionable message, exits non-zero, and
never shows a prompt.

### Tests for User Story 3 ⚠️

- [X] T025 [P] [US3] Write failing integration tests in `tests/integration/cli-errors.test.ts`: missing file (`ENOENT`), path that is a directory (`EISDIR`), cardless deck, card with no answer, several malformed cards at once, unknown flag, and two positionals; assert stderr content, empty stdout before the prompt, and exit codes `1` or `2`

### Implementation for User Story 3

- [X] T026 [US3] Map filesystem failures to user-facing errors in `src/cli/io.ts`: distinguish not found, directory, and permission denied, and return a `DeckError`-shaped result instead of throwing
- [X] T027 [US3] Render validation errors in `src/cli/render.ts` using `DeckError.code`, `DeckError.line`, and `DeckError.message`: one block per error naming the file and line (omitting the line when it is `0`), plus a short syntax example for `EMPTY_DECK` and `EMPTY_ANSWER`
- [X] T028 [US3] Wire failure exit codes in `src/cli/main.ts`: `1` for load and validation failures, `2` for usage errors, and never start the session when any error is present

**Checkpoint**: All three user stories are independently functional

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Documentation, scale validation, and final gates

- [X] T029 [P] Add the example deck `questions.md`, the usage section of `README.md` (install, one-command run, card syntax, exit codes), and `CHANGELOG.md` with the initial `1.0.0` entry (constitution §Development Workflow & Quality Gates)
- [X] T030 [P] Add the scale test in `tests/integration/cli-scale.test.ts`: 200 generated cards, piped answers, assert completion and correct totals, and assert startup stays within the 200 ms goal recorded in `plan.md` §Technical Context (SC-007)
- [X] T031 Add the read-only assertion to `tests/integration/cli-session.test.ts`: hash the deck before and after a session and after an interrupt, and assert it is unchanged (FR-017)
- [X] T032 Verify `src/core/**` imports no `node:fs`, `node:readline`, or `node:process`, and that no runtime dependency was added to `package.json`
- [X] T033 Run every scenario in `specs/001-flashcard-review/quickstart.md` against the `dist/cli.js` output from `pnpm build`, then run `pnpm lint`, `pnpm typecheck`, and `pnpm test`; fix any discrepancy found in `src/` or `tests/`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: no dependencies
- **Foundational (Phase 2)**: depends on Setup; BLOCKS all user stories
- **User Stories (Phase 3–5)**: all depend on Foundational
  - US1 and US2 touch `src/core/session.ts`; US2 must follow US1
  - US3 touches `src/cli/io.ts`, `render.ts`, and `main.ts`; it can start after US1 creates those files, and may run in parallel with US2 if staffed
- **Polish (Phase 6)**: depends on all completed stories

### User Story Dependencies

- **US1 (P1)**: no story dependencies — the MVP
- **US2 (P2)**: extends `src/core/session.ts` from US1; not independently buildable without US1
- **US3 (P3)**: extends CLI files from US1; error rendering is independent of US2

### Within Each User Story

- Tests are written first and must fail before implementation
- Core logic (`src/core`) before CLI wiring (`src/cli`)
- A story is complete only when its checkpoint test passes

### Parallel Opportunities

- Setup: T002, T003, T004, T005 in parallel after T001
- Foundational: T010 and T012 (different test files) in parallel; T009 and T011 are sequential on `src/core/evaluator.ts` and `src/core/deck-parser.ts`
- US1: T013 and T014 (different test files) in parallel; T016 and T017 (different files) in parallel
- US2: T021 and T024 in parallel with each other once T022 is designed
- US3: T025 alone, then T026–T028 sequentially on shared CLI files

---

## Parallel Example: User Story 1

```bash
# Tests first (different files):
Task: "Write failing unit tests for the single-round session in tests/unit/session.test.ts"
Task: "Write the integration test for a full single-round session in tests/integration/cli-session.test.ts"

# Then independent CLI pieces:
Task: "Implement argument parsing and help text in src/cli/args.ts"
Task: "Implement the renderer in src/cli/render.ts"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational
3. Complete Phase 3: User Story 1
4. **STOP and VALIDATE**: run T014, then the quickstart scenarios 2, 8, and 9
5. That is a shippable single-round flashcard CLI

### Incremental Delivery

1. Setup + Foundational → pure, tested domain
2. US1 → MVP: full session with feedback and summary
3. US2 → retry round, the stated learning loop
4. US3 → production-quality error handling
5. Polish → docs, scale proof, final gates

### Notes

- [P] marks different files with no ordering constraint
- Every task names the file it changes
- Commit after each task or logical group
- Stop at any checkpoint to validate a story independently
- Open spec gaps that must NOT be settled by a test: punctuation sensitivity in FR-011 (A1), round-2 card identity for duplicate questions (A5), and refusal of decks that mix valid and invalid cards (U2). Resolve them in `spec.md` first, then add the corresponding assertions to T010, T021, and T025
---

## Phase 7: Convergence

- [ ] T034 Make `--help`/`-h` win over invalid arguments per `contracts/cli.md` L22 (`contradicts`): pre-scan `argv` for help before `parseArgs` validation, and add integration tests for `--help --bogus` and `--help a.md b.md` expecting exit `0`, help on stdout, and empty stderr
- [ ] T035 Fix the interrupt notice to report the current round's answered and total counts per FR-020 and `contracts/cli.md` L134 (`contradicts`): track per-round progress from `SessionStep` instead of the cumulative `answered` counter and deck total, and add a SIGINT regression test asserting exit `130`, the notice, and an unchanged deck hash (closing T031's missing after-interrupt assertion)
- [ ] T036 Add the missing performance assertions per `plan.md` §Technical Context, T030, and SC-007 (`partial`): measure time to first question (<200 ms) and per-answer processing (<50 ms) for a 200-card deck, and replace the flaky full-run `<5000 ms` bound
- [ ] T037 Align `Session` with `data-model.md` §Session and T015/T022 (`contradicts`): expose `nextCard(): Card | null`, make `Round.position` a 0-based index of the current card, and make `report()` meaningful only after `isFinished()` — or update the design reference to the implemented step-based API
- [ ] T038 Typecheck the test suite per Constitution III and V (`missing`): add a test tsconfig (or include `tests/**/*.ts` in the typecheck script) with Vitest types, wire it into `pnpm typecheck` and CI, and fix any resulting errors
- [ ] T039 Add duplicate-question coverage per `spec.md` Edge Cases (`missing`): assert two identical questions are both asked and counted, and that round 2 identifies them by `Card.index` rather than text, in unit and integration tests
- [ ] T040 Make filesystem and validation errors actionable per Constitution IV (`partial`): add next-step hints for directory, permission, unreadable, and `EMPTY_QUESTION` errors in `src/cli/render.ts`, use `DeckError.message` consistently, and extend `tests/integration/cli-errors.test.ts`
- [ ] T041 Resolve the non-interactive scriptability gap per Constitution IV (`partial`): document the existing piped-stdin path in `README.md` and `--help` (or record an explicit constitution/spec exception), keeping the integration tests that prove scripted input works
- [ ] T042 Fix `NO_COLOR` detection per `plan.md` §Technical Constraints (`contradicts`): treat `NO_COLOR` as set when `process.env.NO_COLOR !== undefined`, including an empty value, and add a focused test for the color gate
- [ ] T043 Single-source the CLI version per maintainability (`partial`): derive `--version` from `package.json` or add a test asserting `VERSION` equals the package version so the two cannot drift
- [ ] T044 Add a publish build hook and fix example-deck packaging per Constitution Technical Constraints (`missing`): add `prepublishOnly`/`prepare` to run `pnpm build`, and either include `questions.md` in `files` or reword the README's `bundled example deck` claim
- [ ] T045 Reconcile the plan source layout with the implemented entrypoint per `plan.md` §Project Structure (`contradicts`): document `src/cli.ts` as the `dist/cli.js` entrypoint, or fold it into `main.ts` and update `contracts/cli.md` and `bin` consistently
