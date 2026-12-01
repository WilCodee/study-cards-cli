# study-cards-cli

A minimalist terminal flashcard reviewer for Markdown decks. One question at a
time, immediate feedback, and an automatic second round over the cards you
missed. No database, no accounts, no runtime dependencies.

## Requirements

- Node.js `>=22.12.0`
- pnpm (via Corepack: `corepack enable pnpm`)

## Install

```sh
pnpm install
pnpm build
```

## Run

Review the bundled example deck:

```sh
node dist/cli.js questions.md
```

Review your own deck:

```sh
node dist/cli.js path/to/deck.md
```

With no argument, `./questions.md` is used. Once installed as a package, the
command is `study-cards`:

```sh
study-cards questions.md
```

## Scripted input

Answers are read from stdin, one line per answer, so the same deck can be driven
non-interactively:

```powershell
"Paris`nTokyo" | node dist/cli.js questions.md
```

```sh
printf 'Paris\nTokyo\n' | node dist/cli.js questions.md
```

## Card syntax

A level-2 heading (`##`) starts a question. Everything up to the next level-2
heading is the answer. An optional level-1 heading (`#`) names the deck. Headings
inside fenced code blocks are not card boundaries.

```markdown
# Geography

## What is the capital of France?

Paris

## What is the capital of Italy?

Rome
```

Answers are matched ignoring case, accents, and whitespace differences. A card
with no answer, an empty deck, or an unreadable file is reported with the file
and line before any question is asked.

## Session flow

1. Cards are asked in deck order, one at a time. Press Enter to submit.
2. Each answer gets immediate feedback; wrong answers show the expected answer.
3. A round summary reports total, correct, and incorrect counts.
4. If anything was missed, a second round runs over exactly those cards.
5. A final report shows every round and any cards still to review.

## Exit codes

| Code  | Meaning                                                      |
| ----- | ------------------------------------------------------------ |
| `0`   | Session completed, or `--help` / `--version`                 |
| `1`   | Deck missing, unreadable, empty, or invalid; runtime failure |
| `2`   | Usage error: unknown flag or too many arguments              |
| `130` | Interrupted with Ctrl+C                                      |

## Development

```sh
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

The deck file is only ever read, never written.
