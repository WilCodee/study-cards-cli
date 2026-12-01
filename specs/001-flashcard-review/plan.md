# Implementation Plan: Terminal Flashcard Review Session

**Branch**: `001-flashcard-review` | **Date**: 2026-11-30 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/001-flashcard-review/spec.md`

**Note**: This template is filled in by the `/speckit.plan` command; its definition describes the execution workflow.

## Summary

A single-command, offline CLI that reads a Markdown deck (`questions.md` by
default), runs an interactive review session with one question at a time, gives
immediate right/wrong feedback with the expected answer, prints a per-round
summary, and automatically re-runs only the missed cards in a second round.

Technical approach: Node.js built-ins only at runtime (`node:util` `parseArgs`,
`node:readline/promises`, `node:fs/promises`, `node:path`), a hand-written
line-based Markdown card parser, a pure core (parser, evaluator, session state
machine) with zero I/O imports, and a thin CLI layer that renders text and reads
answers. TypeScript in strict mode, ESM, compiled with `tsc` to `dist/`, tested
with Vitest.

## Technical Context

**Language/Version**: TypeScript 5.9+ in `strict` mode, targeting ES2023; Node.js
LTS `>=22.12.0` (declared in `engines`), ES modules (`"type": "module"`,
`module`/`moduleResolution` = `nodenext`).

**Primary Dependencies**: none at runtime. Only Node built-ins: `node:util`
(`parseArgs`), `node:readline/promises`, `node:fs/promises`, `node:path`,
`node:process`. Dev only: `typescript`, `vitest`, `@types/node`, `eslint`,
`@eslint/js`, `typescript-eslint`, `eslint-config-prettier`, `prettier`.

**Storage**: local filesystem only. One UTF-8 Markdown file per deck, read once at
startup and never written. No database, cache, or state file.

**Testing**: Vitest (`vitest run`). Unit tests for the parser, evaluator, and
session state machine; integration tests that spawn the built CLI against
temporary directories with piped stdin/stdout.

**Target Platform**: Windows, macOS, and Linux terminals; Node.js `>=22.12.0`;
works without a TTY for piped input, with color disabled.

**Project Type**: CLI (single project, one executable entry point).

**Performance Goals**: startup to first question under 200 ms for a 200-card deck;
per-answer feedback under 50 ms of processing time; no delay other than waiting for
the learner's input.

**Constraints**: fully offline; zero runtime dependencies; pnpm as the only package
manager; ANSI color only when the stream is a TTY and `NO_COLOR` is unset; never
enter raw mode; never write to the deck file; exit codes 0 (success), 1 (runtime
or validation failure), 2 (usage error).

**Scale/Scope**: decks up to roughly 1,000 cards; one local user, one session at a
time; 9 source files; no configuration file, no plugins.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle / Constraint | How the plan satisfies it | Status |
|---|---|---|
| I. Simplicity First (NON-NEGOTIABLE) | Zero runtime dependencies; no CLI framework, no Markdown library, no color library; 9 small source files; no config file, no plugin points | PASS |
| II. Markdown Is the Only Source of Truth | Deck is a plain `.md` file opened read-only; no database, cache, or derived store; parser preserves the original text | PASS |
| III. Clear and Predictable Terminal Experience | `--help` with examples (FR-019); answers on stdout, errors on stderr; exit codes 0/1/2; `NO_COLOR` and non-TTY handling; readline is closed on every exit path, no raw mode | PASS |
| IV. Core Logic Must Be Testable and Tested | `src/core/**` imports no I/O; parser, evaluator, and session machine are unit-tested; CLI integration tests use temp dirs and piped streams | PASS |
| V. Maintainable TypeScript, Minimal Dependencies | `strict` on; one responsibility per file; `node:path` for all path work; dev-only toolchain, each justified | PASS |
| VI. No Overengineering | No abstractions until a second caller exists; no shuffling, spaced repetition, persistence, or config; features not in the spec are excluded | PASS |
| Technical Constraints | pnpm only (`packageManager` pinned); Vitest only; ESLint + Prettier enforced in CI; Node LTS `engines`; offline | PASS |
| Development Workflow gates | `pnpm lint`, `pnpm typecheck`, `pnpm test` wired as CI-ready scripts; dependency additions require plan justification | PASS |

**Result**: no violations. Complexity Tracking stays empty.

## Project Structure

### Documentation (this feature)

```text
specs/001-flashcard-review/
├── plan.md              # This file (/speckit.plan command output)
├── research.md          # Phase 0 output (/speckit.plan command)
├── data-model.md        # Phase 1 output (/speckit.plan command)
├── quickstart.md        # Phase 1 output (/speckit.plan command)
├── contracts/           # Phase 1 output (/speckit.plan command)
│   ├── cli.md           # Command, flags, streams, exit codes
│   └── deck-format.md   # Card grammar and validation rules
└── tasks.md             # Phase 2 output (/speckit.tasks command - NOT created by /speckit.plan)
```

### Source Code (repository root)

```text
src/
├── cli.ts                 # Executable entry: invokes run() from cli/main.ts
├── core/                  # Pure domain: no I/O imports allowed
│   ├── types.ts           # Card, Deck, AnswerResult, RoundSummary, SessionReport
│   ├── deck-parser.ts     # Markdown text -> Deck | DeckError[]
│   ├── evaluator.ts       # normalize() + isCorrect()
│   └── session.ts         # Session state machine: rounds, retry queue, report
└── cli/
    ├── main.ts            # Wiring, main loop, exit codes, signals
    ├── args.ts            # parseArgs wrapper + help text
    ├── io.ts              # readline answer reader and stream writer
    └── render.ts          # All user-facing strings and formatting

tests/
├── unit/
│   ├── deck-parser.test.ts
│   ├── evaluator.test.ts
│   └── session.test.ts
└── integration/
    ├── cli-session.test.ts    # Full run via built CLI, temp deck, piped answers
    └── cli-errors.test.ts     # Missing / empty / malformed deck, help, exit codes

questions.md               # Example deck at repo root (documentation only)
```

**Structure Decision**: Single project. `src/cli.ts` is the executable entrypoint
that `bin` points at (`dist/cli.js`); it delegates to `run()` in `src/cli/main.ts`.
`src/core` holds every rule from the spec and imports nothing from `src/cli` or any
Node I/O module, which is what makes Principle IV verifiable by inspection.
`src/cli` is the only place that touches streams, `process`, and the filesystem.
Tests mirror that split: `unit/` imports only `core/`, `integration/` runs the
built binary.

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

No violations. No deviations to justify.

## Phase 0: Research

See [research.md](./research.md). All Technical Context items are resolved; no
`NEEDS CLARIFICATION` remains.

## Phase 1: Design

- Data model: [data-model.md](./data-model.md)
- CLI contract: [contracts/cli.md](./contracts/cli.md)
- Deck format contract: [contracts/deck-format.md](./contracts/deck-format.md)
- Validation guide: [quickstart.md](./quickstart.md)

## Post-Design Constitution Re-Check

| Principle | Re-check result | Status |
|---|---|---|
| I. Simplicity First | Design adds no dependency, no abstraction layer, and no option beyond the spec; the session machine is one class with five methods | PASS |
| II. Markdown only | Design reads the deck once and never writes; no cache or index | PASS |
| III. Terminal UX | Renderer owns all strings; error paths defined for missing, empty, and malformed decks; help text is a fixed constant | PASS |
| IV. Testable core | `core/session.ts` takes cards and answers, returns results; no `readline`, `process`, or `fs` import in `src/core` | PASS |
| V. Maintainable TS | Types centralized in `core/types.ts`; each module has one exported responsibility; dev toolchain only | PASS |
| VI. No Overengineering | No repository pattern, no dependency injection container, no event bus; the CLI passes a small `Io` object to `main` | PASS |

No new violations introduced by the design.
