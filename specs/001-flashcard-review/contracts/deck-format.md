# Contract: Deck File Format

A deck is one UTF-8 Markdown file. The tool only reads it.

## Grammar

```text
deck        := optional-title? card+
optional-title := h1-heading
card        := h2-heading answer-text
h1-heading  := '#'  1*space text newline
h2-heading  := '##' 1*space text 0*3(' ' '#') newline
answer-text := (any line that is not an h2-heading)*
```

Reading rules, applied in order:

1. Decode as UTF-8. Strip a leading BOM. Normalize `\r\n` and `\r` to `\n`.
2. Track fenced code blocks: a line starting with three or more backticks or tildes
   opens a fence, and a line with the same character and at least the same length
   closes it. Lines inside a fence are never headings.
3. A level-2 heading outside a fence starts a new card. Trailing closing hashes are
   stripped from its text.
4. The question is the heading text, trimmed. The answer is every line after it up
   to the next level-2 heading or end of file, trimmed.
5. A level-1 heading before the first card is the deck title and is otherwise
   ignored. Level-3 and deeper headings, thematic breaks, and blank lines do not
   start or end cards.

## Minimal valid deck

```markdown
# Geography

## What is the capital of France?

Paris

## What is the capital of Japan?

Tokyo
```

## Full example

```markdown
# Spanish Basics

## How do you say "hello"?

hola

## What does "gracias" mean?

thank you

## Name the three primary colors

Red, blue, and yellow.

They cannot be mixed from other colors.
```

Notes on the full example
- The first card's answer is one line, the third card's answer is two paragraphs.
  Both are valid; the learner types a single line, and a multi-paragraph answer is
  compared against that line after whitespace normalization.
- A fenced code block inside an answer may contain `##` and it will not split the
  card:

````markdown
## Which Markdown syntax creates a level-2 heading?

```markdown
## Title
```
````

## Comparison rules

Two answers match when, after normalization, they are identical:

1. Unicode NFD, then remove combining marks (`\p{M}`).
2. Lowercase.
3. Every run of whitespace (including line breaks) becomes one space.
4. Trim.

Consequences, all intentional:
- `paris`, `Paris`, and `PARIS` are the same answer.
- `cafe` matches `café`.
- `  red,   blue ` matches `Red, blue`.
- An empty submission never matches, even if a card's answer were empty (which is
  itself invalid).

Known limitation: for scripts where a diacritic is a distinct letter rather than a
modifier (for example Japanese dakuten written as separate code points), removing
combining marks can make two different words compare equal. This is accepted for
v1 and documented rather than fixed.

## Validation errors

| Code | Trigger | Reported line |
|---|---|---|
| `EMPTY_QUESTION` | A level-2 heading with no text | Line of the heading |
| `EMPTY_ANSWER` | A card with no content before the next heading or EOF | Line of the heading |
| `EMPTY_DECK` | No level-2 headings at all | `0` |

All errors are collected before the session starts; the CLI prints each one and
exits `1`. A deck with any error never starts a session.

## Guarantees

- The file is opened read-only and never modified, renamed, or reordered (FR-017).
- Card order in the session equals file order.
- The parser is total: any byte sequence either yields a deck or a list of errors,
  never an exception.
