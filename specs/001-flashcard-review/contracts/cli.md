# Contract: CLI Interface

The command name is `study-cards` (binary `dist/cli.js`). Everything below is
observable behavior that integration tests assert.

## Invocation

```text
study-cards [deck-path] [options]

Arguments:
  deck-path          Markdown deck to review (default: ./questions.md)

Options:
  -h, --help         Show usage and an example, then exit
  -v, --version      Print the version, then exit
```

Rules
- At most one positional. Two or more is a usage error.
- Unknown options are a usage error (`strict: true` in `parseArgs`).
- `--help` wins over every other argument and exits `0`.
- A relative `deck-path` is resolved against the current working directory with
  `node:path`.

## Streams

| Stream | Content |
|---|---|
| stdout | Questions, feedback, round summaries, final report, help text, version |
| stderr | All errors and warnings, including validation errors and the interrupt notice |
| stdin | One answer per line while a session runs |

No output is written to stdout when an error prevents a session from starting.

## Exit codes

| Code | Meaning |
|---|---|
| `0` | Session completed (with or without a retry round), or `--help` / `--version` |
| `1` | Deck missing, unreadable, empty, or invalid; or an unexpected runtime failure |
| `2` | Usage error: unknown flag, too many arguments |
| `130` | Interrupted with Ctrl+C |

## Output shapes

These are the contracts the tests assert. Wording may change; the bracketed values
and the structure must not.

**Question prompt** (one line, then the answer is read)

```text
Question 3 of 10
What is the capital of France?
> 
```

**Correct**

```text
Correct!
```

**Incorrect**

```text
Incorrect. Expected: Paris
```

**Round summary**

```text
Round 1 complete: 10 questions, 7 correct, 3 incorrect
```

**Retry announcement** (only when round 1 has misses)

```text
Starting round 2 with the 3 questions you missed.
```

**Final report** (after the last round)

```text
Round 1: 10 questions, 7 correct, 3 incorrect
Round 2: 3 questions, 2 correct, 1 incorrect

Still to review:
- What is the capital of France?
```

When nothing remains missed, the `Still to review:` block is replaced by:

```text
All questions answered correctly.
```

**Error: deck not found**

```text
Error: deck not found: /path/questions.md
Create the file with at least one card, for example:

  ## What is the capital of France?
  Paris
```

**Error: empty deck**

```text
Error: no cards found in /path/questions.md
A card is a level-2 heading followed by its answer.
```

**Error: malformed card**

```text
Error: card at line 12 has no answer: /path/questions.md
Add the expected answer under the heading.
```

**Usage error**

```text
Error: unexpected argument: extra
Run "study-cards --help" for usage.
```

## Interrupt behavior

On `SIGINT` during a session:

1. Close the readline interface (restores the terminal).
2. Write to stderr: `Interrupted. Answered 4 of 10 questions.`
3. Exit with code `130`.
4. Leave the deck file untouched.

`SIGINT` before the session starts, or during `--help`, exits with `130` and no
extra output.

## Non-goals

No subcommands, no config file, no environment-variable configuration, no
non-interactive "grade from stdin" mode. The deck path argument is the only input
besides answers.
