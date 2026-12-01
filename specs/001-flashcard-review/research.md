# Phase 0 Research: Terminal Flashcard Review Session

All Technical Context unknowns are resolved below. Each entry records the decision,
why it was chosen, and what was rejected.

## R1. Runtime, module system, and build

**Decision**: Node.js LTS `>=22.12.0`, ES modules (`"type": "module"`), TypeScript
5.9+ with `strict`, compiled by `tsc` to `dist/`, entry point `dist/cli.js` with a
shebang and the `bin` field in `package.json`.

**Rationale**: `tsc` alone is enough for a project this size; no bundler, no build
pipeline. ESM is the current default for Node packages and matches `nodenext`
resolution. The local machine already runs Node 22.16, so the declared minimum does
not lock the author out.

**Alternatives considered**: (a) `tsx`/`ts-node` at runtime — adds a dependency and
startup cost for no benefit. (b) Node's native type stripping — still experimental
for publishing and would ship `.ts` files to users. (c) Bundling with esbuild/tsup —
a build tool to produce one file that `tsc` already produces adequately.

## R2. Package manager and toolchain

**Decision**: pnpm via Corepack, with `"packageManager"` pinned and
`pnpm-lock.yaml` committed. Scripts: `dev`, `build`, `start`, `test`, `lint`,
`format`, `typecheck`. Dev dependencies: `typescript`, `vitest`, `@types/node`,
`eslint`, `@eslint/js`, `typescript-eslint`, `eslint-config-prettier`, `prettier`.

**Rationale**: Required by the constitution (pnpm only, Vitest only, ESLint +
Prettier). `eslint-config-prettier` is the one glue package needed so the two tools
do not fight over formatting.

**Alternatives considered**: npm/yarn (forbidden by the constitution); Jest (same);
adding a coverage provider — not required by any success criterion, so deferred.

## R3. Command-line argument parsing

**Decision**: `parseArgs` from `node:util`, with `allowPositionals: true` and
`strict: true`. One optional positional (deck path) plus `--help`/`-h` and
`--version`/`-v`. Hand-written help text in `src/cli/args.ts`.

**Rationale**: Native, zero dependencies, gives exactly the surface the spec needs
(FR-002, FR-003, FR-019). A framework such as commander or yargs would be a
dependency for two flags.

**Alternatives considered**: `process.argv` hand-rolled parsing — more code than
`parseArgs` for the same result; commander — rejected under Principle I.

## R4. Terminal input, output, and interrupts

**Decision**: `node:readline/promises` with `createInterface({ input, output })`
for answers; `process.stdout.write` for normal output; `process.stderr.write` for
errors. No raw mode, no alternate screen, no keypress handling. On `SIGINT`, close
the interface, print the answered-so-far line to stderr, and exit with status 130.
After every `rl.question()` completes, the loop checks whether the interface was
closed before asking again, so a Ctrl+D at the prompt ends the session cleanly
instead of throwing.

**Rationale**: `readline` is the native way to read a single line and it restores
the terminal when closed. The spec requires a single-line answer (clarification 1)
and a clean interrupt (FR-020); both come for free with no library.

**Alternatives considered**: `inquirer`/`prompts` (dependency, overkill for plain
text); raw-mode key handling (breaks piped input and the "never leave the terminal
broken" rule); `node:readline` callback API (promises are simpler to sequence).

## R5. Markdown card parsing

**Decision**: A hand-written line scanner in `src/core/deck-parser.ts`. Rules:

- Strip a UTF-8 BOM and normalize CRLF/CR to LF before scanning.
- A card starts at an ATX heading with exactly two `#` (`## `), with up to three
  trailing `#` allowed and stripped.
- The question is the heading text, trimmed.
- The answer is everything after the heading up to the next level-2 heading,
  trimmed. Blank lines between cards are ignored.
- Lines inside fenced code blocks (``` or ~~~, matched by fence character and
  length) are never treated as headings.
- Level-1 headings, level-3+ headings, and thematic breaks are ignored for card
  boundaries; a level-1 heading before the first card is kept as the deck title.
- A card with empty question text or empty answer text is a validation error that
  carries the 1-based line number where the card's heading appears.

**Rationale**: The rule set is small, the format stays readable as normal Markdown,
and a full Markdown parser (remark, markdown-it) would add a dependency and a much
larger surface than the spec needs. Line numbers are the only way to satisfy
FR-005's "where the problem is".

**Alternatives considered**: `remark`/`unified` — dependency plus AST mapping;
custom `---` delimiters — not valid-looking Markdown and rejected during
clarification in favor of headings; front-matter metadata — no requirement uses it.

## R6. Answer normalization and comparison

**Decision**: `normalize(text)` = Unicode NFD, remove combining marks
(`\p{M}`), lowercase, replace any whitespace run with a single space, trim. A card
is correct when `normalize(answer) === normalize(expected)`.

**Rationale**: Implements FR-011 exactly (case, accents, whitespace) in four
operations with no dependency. Removing combining marks covers Latin accents and
most other diacritics.

**Alternatives considered**: `localeCompare` with sensitivity options — inconsistent
across platforms and harder to test; Levenshtein/fuzzy matching — not requested and
would make verdicts unpredictable.

**Known limit**: non-Latin scripts where a diacritic is a distinct letter (for
example Japanese dakuten in some encodings) may not normalize as a learner expects.
Recorded in the contract as a documented limitation, not a bug.

## R7. Session architecture

**Decision**: `src/core/session.ts` exports a `Session` class with mutable state
and no I/O. Public surface: `next()`, `submit(answer)`, `isFinished()`, `report()`.
`next()` returns a `question` step (card, round, 1-based display position, round
total), a `roundComplete` step with the summary, or a `done` step with the final
report. The class owns round composition (round 1 = whole deck, round 2 = missed
cards in original order), the per-round counters, and the final report.

**Rationale**: A class with four methods is the smallest thing that expresses
"sequence of cards with a retry round" while still letting the CLI print a summary
at each round boundary. It is trivially unit-testable by calling `submit()` with
strings. A generator would be elegant but harder for a maintainer to follow; a
full reducer with effects would be more machinery than the flow needs.

**Alternatives considered**: generator-driven session (`yield` prompts) — clever,
less obvious; reducer + effects — overkill; orchestrating the rounds inside
`main.ts` — would put business rules in the I/O layer, violating Principle IV.

## R8. Error model and exit codes

**Decision**: `src/core/deck-parser.ts` returns `{ ok: true, deck }` or
`{ ok: false, errors: DeckError[] }` where `DeckError` has `line`, `code`, and
`message`. The CLI maps outcomes to exit codes: `0` completed session or help,
`1` deck missing/unreadable/empty/invalid or unexpected runtime failure, `2` usage
error (unknown flag, too many positionals), `130` interrupted.

**Rationale**: A result object keeps the core free of thrown control flow and lets
the CLI print every validation error at once (FR-005). Distinct codes make the tool
scriptable (Principle III) without adding a taxonomy of error classes.

**Alternatives considered**: a single `DeckError` exception — loses the "report all
problems" behavior; `process.exit()` inside the parser — untestable.

## R9. Color and formatting

**Decision**: A tiny `paint` helper in `src/cli/render.ts` that emits ANSI codes
only when `process.stdout.isTTY` is true and `NO_COLOR` is unset; otherwise it
returns the plain string. Green for correct, red for incorrect, dim for hints.

**Rationale**: Satisfies the constitution's color rule with about ten lines. Color
is decorative only; every message is meaningful without it.

**Alternatives considered**: `chalk`/`picocolors` — a dependency for four escape
sequences; `FORCE_COLOR` support — not required, easy to add later if asked.

## R10. Testing strategy

**Decision**: Vitest with `environment: 'node'`. Unit tests cover the parser
(table-driven cases including CRLF, BOM, fenced blocks, missing answers), the
evaluator (case, accents, whitespace, empty input), and the session machine (all
correct, some wrong, retry ordering, empty submission). Integration tests build
once and spawn `node dist/cli.js` with `spawnSync`, a temporary deck written with
`node:fs` `mkdtemp`, and piped answers, asserting stdout, stderr, and exit code.

**Rationale**: The split proves Principle IV in practice: if a unit test needed a
TTY or a real file, the core would be coupled. Spawning the real binary is the only
way to test exit codes, streams, and the interrupt path.

**Alternatives considered**: injecting fake streams into `main` and skipping
spawns — faster but leaves the wiring untested; `memfs` — dependency for something
`mkdtemp` does natively; snapshot tests of the whole session output — brittle.

## R11. Lint and format configuration

**Decision**: ESLint 9 flat config (`eslint.config.js`) extending
`typescript-eslint` recommended plus `eslint-config-prettier`; Prettier with
`singleQuote: true`, `printWidth: 100`, `trailingComma: 'all'`, `endOfLine: 'lf'`.

**Rationale**: Constitution requires both tools configured and blocking. A single
flat config file keeps the repository small. `endOfLine: 'lf'` avoids CRLF churn on
Windows while the parser still accepts CRLF decks.

**Alternatives considered**: `@antfu/eslint-config` or other opinionated presets —
an extra dependency and opinions the project does not need.

## R12. Distribution and offline behavior

**Decision**: `pnpm build` produces `dist/`; `package.json` declares
`"bin": { "study-cards": "dist/cli.js" }`, `"files": ["dist", "questions.md"]`,
`"engines": { "node": ">=22.12.0" }`, and a `prepublishOnly` hook that runs the
build. The bundled `questions.md` ships so the README's example deck works after
install. No `postinstall`, no telemetry, no network calls at runtime.

**Rationale**: Matches the constitution's distribution constraint and SC-001
(install and run with one command).

**Alternatives considered**: shipping TypeScript sources with a runtime loader —
contradicts the "runs without a build step" constraint.
