# Quickstart Validation Guide

How to prove the feature works end to end. Every step below is runnable from the
repository root.

## Prerequisites

| Requirement | Check | If missing |
|---|---|---|
| Node.js `>=22.12.0` | `node -v` | Install a current LTS from nodejs.org |
| pnpm (via Corepack) | `pnpm -v` | `corepack enable pnpm` (or `npm i -g pnpm`) |

pnpm is required by the constitution; `npm install` is not a supported path.

## Setup

```powershell
pnpm install
```

## Automated validation

```powershell
pnpm typecheck   # tsc --noEmit
pnpm lint        # eslint . && prettier --check .
pnpm test        # vitest run
pnpm build       # tsc -> dist/
```

Expected: all four succeed with no warnings. `pnpm test` covers the unit suites for
parser, evaluator, and session machine plus the CLI integration suites.

## Manual scenario 1: full session with a retry round (User Stories 1 and 2)

Create `questions.md` in a scratch directory:

```markdown
# Geography

## What is the capital of France?

Paris

## What is the capital of Japan?

Tokyo

## What is the capital of Italy?

Rome
```

Run:

```powershell
node dist/cli.js questions.md
```

Answer `Paris`, `Osaka`, `Rome`.

Expected:
1. Prompts show `Question 1 of 3`, `Question 2 of 3`, `Question 3 of 3`.
2. Answer 1 prints `Correct!`; answer 2 prints `Incorrect. Expected: Tokyo`;
   answer 3 prints `Correct!`.
3. A summary prints `Round 1 complete: 3 questions, 2 correct, 1 incorrect`.
4. `Starting round 2 with the 1 questions you missed.` appears without a
   confirmation prompt.
5. Round 2 asks only the Japan question, then prints the final report with both
   rounds and a `Still to review:` list.
6. Exit code is `0`.

## Manual scenario 2: perfect first round (FR-015)

Answer all three correctly.

Expected: one round only, `All questions answered correctly.`, no round 2
announcement, exit code `0`.

## Manual scenario 3: answer normalization (FR-011)

For the France card, type `paris` (lowercase) and then, in a separate run, `PARIS`.

Expected: both print `Correct!`. Add a card whose answer is `café` and type `cafe`;
it also prints `Correct!`.

## Manual scenario 4: missing deck (FR-005, FR-018)

```powershell
node dist/cli.js does-not-exist.md
```

Expected: an `Error: deck not found: ...` line on stderr, a short example of card
syntax, no prompt shown, exit code `1`.

## Manual scenario 5: malformed deck (FR-005)

```markdown
## Question with no answer
```

Expected: `Error: card at line 1 has no answer: ...` on stderr, no session started,
exit code `1`. With several broken cards, every error is printed, not just the
first.

## Manual scenario 6: empty deck (FR-006)

Create a file containing only `# Title`.

Expected: `Error: no cards found in ...`, exit code `1`.

## Manual scenario 7: interrupt (FR-020)

Start a session, answer two questions, press Ctrl+C.

Expected: `Interrupted. Answered 2 of N questions.` on stderr, exit code `130`, the
terminal prompt is usable afterwards, and the deck file is unchanged.

## Manual scenario 8: help and usage (FR-019)

```powershell
node dist/cli.js --help
node dist/cli.js --bogus
```

Expected: the first prints usage, the deck-path argument, and an example, and exits
`0`. The second prints a usage error on stderr and exits `2`.

## Manual scenario 9: read-only guarantee (FR-017)

Hash the deck before and after a session:

```powershell
Get-FileHash questions.md
node dist/cli.js questions.md
Get-FileHash questions.md
```

Expected: identical hashes, including after an interrupt.

## Manual scenario 10: scale (SC-007)

Generate a deck with 200 cards and run it end to end with piped answers.

Expected: the first question appears in under 200 ms, transitions feel instant, and
the totals in the final report are correct.

## Mapping to success criteria

| Criterion | Proven by |
|---|---|
| SC-001 | Scenario 1 from a fresh clone with the four commands above |
| SC-002 | Scenario 1 timing: feedback is printed before the next prompt |
| SC-003 | Scenario 1 totals; `session.test.ts` asserts `correct + incorrect = total` |
| SC-004 | Scenario 1 round 2 contains exactly the missed card, in order |
| SC-005 | Scenarios 1 and 2 need no documentation beyond this file |
| SC-006 | Scenarios 4, 5, 6 |
| SC-007 | Scenario 10 |

## Troubleshooting

- **`pnpm: command not found`** — run `corepack enable pnpm`, then reopen the
  terminal.
- **`ERR_MODULE_NOT_FOUND` when running `dist/cli.js`** — run `pnpm build` first.
- **No colors in output** — expected when the stream is piped or `NO_COLOR` is set.
