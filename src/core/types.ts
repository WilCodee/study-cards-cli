export interface Card {
  readonly question: string;
  readonly answer: string;
  readonly line: number;
  readonly index: number;
}

export interface Deck {
  readonly path: string;
  readonly title: string | null;
  readonly cards: readonly Card[];
}

export type DeckErrorCode = 'EMPTY_QUESTION' | 'EMPTY_ANSWER' | 'EMPTY_DECK';

export interface DeckError {
  readonly code: DeckErrorCode;
  readonly line: number;
  readonly message: string;
}

export type ParseResult =
  | { readonly ok: true; readonly deck: Deck }
  | { readonly ok: false; readonly errors: readonly DeckError[] };

export type Verdict = 'correct' | 'incorrect';

export interface AnswerResult {
  readonly verdict: Verdict;
  readonly submitted: string;
  readonly expected: string;
  readonly cardIndex: number;
}

export interface Round {
  readonly number: 1 | 2;
  readonly cards: readonly Card[];
  position: number;
  readonly results: AnswerResult[];
}

export interface RoundSummary {
  readonly round: 1 | 2;
  readonly total: number;
  readonly correct: number;
  readonly incorrect: number;
  readonly missed: readonly Card[];
}

export interface SessionReport {
  readonly rounds: readonly RoundSummary[];
  readonly stillMissed: readonly Card[];
  readonly deckTotal: number;
}
