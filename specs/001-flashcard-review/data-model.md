# Phase 1 Data Model: Terminal Flashcard Review Session

All types live in `src/core/types.ts` and are pure data. Nothing here imports I/O.

## Card

A single question and its expected answer.

| Field | Type | Description |
|---|---|---|
| `question` | `string` | Heading text, trimmed. Never empty. |
| `answer` | `string` | All text between this heading and the next level-2 heading, trimmed. Never empty. |
| `line` | `number` | 1-based line where the heading appears. Used only for error messages and summaries. |
| `index` | `number` | 0-based position in the deck. Preserves file order. |

**Invariants**
- `question.trim() !== ''` and `answer.trim() !== ''`; a card failing either is not
  constructed, it becomes a `DeckError`.
- `index` is unique and strictly increasing across the deck.
- `answer` may contain multiple paragraphs, lists, or code blocks; the newline
  structure is preserved as written for display, and normalized only for
  comparison.

## Deck

| Field | Type | Description |
|---|---|---|
| `path` | `string` | Absolute path of the source file, for messages. |
| `title` | `string \| null` | Text of a level-1 heading before the first card, if present. |
| `cards` | `Card[]` | Ordered cards. Must be non-empty for a session to start. |

**Validation rules** (from FR-004 to FR-006)
1. Input is decoded as UTF-8; a BOM is stripped; CRLF and CR are normalized to LF.
2. Only level-2 ATX headings start a card. Fenced code blocks suppress heading
   detection inside them.
3. Content before the first level-2 heading is ignored except a level-1 heading,
   which becomes `title`.
4. A level-2 heading with no text, or with no content before the next heading or
   end of file, produces a `DeckError`.
5. Zero cards produces `EMPTY_DECK`; the session never starts.

## DeckError

| Field | Type | Description |
|---|---|---|
| `code` | `'EMPTY_QUESTION' \| 'EMPTY_ANSWER' \| 'EMPTY_DECK'` | Machine-readable reason. |
| `line` | `number` | 1-based line of the offending heading; `0` for deck-level errors. |
| `message` | `string` | Human sentence naming the problem and what to do. |

## ParseResult

Discriminated union returned by the parser:

```text
{ ok: true,  deck: Deck }
{ ok: false, errors: DeckError[] }   // all problems, not just the first
```

## AnswerVerdict / AnswerResult

| Field | Type | Description |
|---|---|---|
| `verdict` | `'correct' \| 'incorrect'` | Outcome of FR-009/FR-011. |
| `submitted` | `string` | Exactly what the learner typed, for display. |
| `expected` | `string` | The card's answer, shown when incorrect (FR-010). |
| `cardIndex` | `number` | Which card this result belongs to. |

**Evaluation rule** (FR-011): `normalize(a) === normalize(b)` where `normalize`
applies NFD, removes `\p{M}`, lowercases, collapses whitespace runs to one space,
and trims. An empty submission is always `incorrect` (FR-012).

## Round

| Field | Type | Description |
|---|---|---|
| `number` | `1 \| 2` | Round ordinal. |
| `cards` | `Card[]` | Cards to ask, in order. Round 1 = whole deck; round 2 = cards whose first-round verdict was `incorrect`. |
| `position` | `number` | 0-based index of the card currently being asked. Advances after `submit()`. |
| `results` | `AnswerResult[]` | One entry per answered card, appended in order. |

**State transitions**

```text
created --next()--> asking --submit()--> answered --next()--> asking ...
answered --next() (no cards left)--> roundComplete
roundComplete --(number === 1 && any incorrect)--> round 2 created
roundComplete --(number === 1 && all correct)--> sessionComplete
roundComplete --(number === 2)--> sessionComplete
```

## RoundSummary

| Field | Type | Description |
|---|---|---|
| `round` | `1 \| 2` | Which round. |
| `total` | `number` | `cards.length`. |
| `correct` | `number` | Count of `verdict === 'correct'`. |
| `incorrect` | `number` | `total - correct`. |
| `missed` | `Card[]` | Cards answered incorrectly, in original order. |

**Invariant**: `correct + incorrect === total` (SC-003).

## SessionReport

| Field | Type | Description |
|---|---|---|
| `rounds` | `RoundSummary[]` | One entry, or two when a retry round ran. |
| `stillMissed` | `Card[]` | Round-2 misses; empty when everything was eventually correct. |
| `deckTotal` | `number` | Number of distinct cards in the deck. |

## Session

Owns the mutable state behind the transitions above. Constructor takes a `Deck`.

| Method | Behavior |
|---|---|
| `next(): SessionStep` | Returns a `question` step with the card, round, 1-based display position, and round total; a `roundComplete` step with the summary; or a `done` step with the final report. |
| `submit(answer: string): AnswerResult` | Records the answer for the current card and advances the round position. Throws only on programmer error (no active card). |
| `isFinished(): boolean` | True once the second round (or the only round) is complete. |
| `report(): SessionReport` | Final totals. Only meaningful after `isFinished()`. |

**Round composition rule** (FR-014 to FR-016): the retry round is built from
`round1.results.filter(r => r.verdict === 'incorrect')` mapped back to cards,
preserving deck order. It starts automatically; no confirmation step exists. After
round 2 the session ends regardless of remaining errors.

## Relationships

```text
Deck 1 ── * Card
Session 1 ── 1..2 Round
Round 1 ── * AnswerResult
Round * ── 1 Card            (each result points at one card)
Session 1 ── 1 SessionReport
SessionReport 1 ── 1..2 RoundSummary
```

## Storage

None. The deck is read once into memory and never written. No state survives the
process, by design (FR-017 and the spec's Assumptions).
