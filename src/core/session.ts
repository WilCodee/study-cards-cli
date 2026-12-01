import { isCorrect } from './evaluator.js';
import type { AnswerResult, Card, Deck, Round, RoundSummary, SessionReport } from './types.js';

export type SessionStep =
  | {
      readonly kind: 'question';
      readonly card: Card;
      readonly round: 1 | 2;
      readonly position: number;
      readonly total: number;
    }
  | { readonly kind: 'roundComplete'; readonly summary: RoundSummary }
  | { readonly kind: 'done'; readonly report: SessionReport };

function summarize(round: Round): RoundSummary {
  const missed = round.cards.filter((card) => {
    const result = round.results.find((entry) => entry.cardIndex === card.index);
    return result?.verdict !== 'correct';
  });
  const correct = round.results.filter((entry) => entry.verdict === 'correct').length;
  return {
    round: round.number,
    total: round.cards.length,
    correct,
    incorrect: round.cards.length - correct,
    missed,
  };
}

export class Session {
  private readonly deck: Deck;
  private readonly rounds: Round[] = [];
  private phase: 'asking' | 'betweenRounds' | 'done' = 'asking';
  private pending: Card | null = null;

  constructor(deck: Deck) {
    if (deck.cards.length === 0) {
      throw new Error('Session requires a deck with at least one card');
    }
    this.deck = deck;
    this.rounds.push({ number: 1, cards: [...deck.cards], position: 0, results: [] });
  }

  next(): SessionStep {
    if (this.phase === 'done') {
      return { kind: 'done', report: this.report() };
    }

    if (this.phase === 'betweenRounds') {
      const last = this.currentRound();
      const missed = summarize(last).missed;
      if (last.number === 1 && missed.length > 0) {
        this.rounds.push({ number: 2, cards: [...missed], position: 0, results: [] });
        this.phase = 'asking';
        return this.next();
      }
      this.phase = 'done';
      return { kind: 'done', report: this.report() };
    }

    const round = this.currentRound();
    if (round.position >= round.cards.length) {
      this.phase = 'betweenRounds';
      return { kind: 'roundComplete', summary: summarize(round) };
    }

    const card = round.cards[round.position] as Card;
    this.pending = card;
    return {
      kind: 'question',
      card,
      round: round.number,
      position: round.position + 1,
      total: round.cards.length,
    };
  }

  submit(answer: string): AnswerResult {
    const card = this.pending;
    if (!card) {
      throw new Error('submit() called without a pending question');
    }
    this.pending = null;
    const round = this.currentRound();
    const result: AnswerResult = {
      verdict: isCorrect(answer, card.answer) ? 'correct' : 'incorrect',
      submitted: answer,
      expected: card.answer,
      cardIndex: card.index,
    };
    round.results.push(result);
    round.position += 1;
    return result;
  }

  isFinished(): boolean {
    return this.phase === 'done';
  }

  report(): SessionReport {
    const rounds = this.rounds.map(summarize);
    const last = rounds[rounds.length - 1] as RoundSummary;
    return { rounds, stillMissed: last.missed, deckTotal: this.deck.cards.length };
  }

  private currentRound(): Round {
    return this.rounds[this.rounds.length - 1] as Round;
  }
}
