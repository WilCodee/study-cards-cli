import { describe, expect, it } from 'vitest';
import { Session, type SessionStep } from '../../src/core/session.js';
import type { Deck } from '../../src/core/types.js';

function deckOf(...pairs: Array<[question: string, answer: string]>): Deck {
  return {
    path: '/decks/questions.md',
    title: null,
    cards: pairs.map(([question, answer], index) => ({
      question,
      answer,
      line: index + 1,
      index,
    })),
  };
}

function play(session: Session, answers: readonly string[]): SessionStep[] {
  const steps: SessionStep[] = [];
  let index = 0;
  let step = session.next();

  while (step.kind !== 'done') {
    steps.push(step);
    if (step.kind === 'question') {
      session.submit(answers[index] ?? '');
      index += 1;
    }
    step = session.next();
  }

  steps.push(step);
  return steps;
}

describe('Session', () => {
  it('asks cards in deck order with positions', () => {
    const session = new Session(deckOf(['Q1', 'A1'], ['Q2', 'A2'], ['Q3', 'A3']));
    const steps = play(session, ['A1', 'A2', 'A3']);

    const questions = steps.filter((step) => step.kind === 'question');
    expect(questions).toHaveLength(3);
    expect(questions[0]).toMatchObject({ position: 1, total: 3, round: 1 });
    expect(questions[2]).toMatchObject({ position: 3, total: 3, round: 1 });
  });

  it('reports the verdict and expected answer for each submission', () => {
    const session = new Session(deckOf(['Q1', 'Paris']));
    session.next();

    expect(session.submit('paris')).toMatchObject({ verdict: 'correct', expected: 'Paris' });
  });

  it('marks a wrong answer as incorrect and keeps the expected answer', () => {
    const session = new Session(deckOf(['Q1', 'Paris']));
    session.next();
    const result = session.submit('London');

    expect(result).toMatchObject({ verdict: 'incorrect', expected: 'Paris', submitted: 'London' });
  });

  it('treats an empty submission as incorrect', () => {
    const session = new Session(deckOf(['Q1', 'Paris']));
    session.next();

    expect(session.submit('').verdict).toBe('incorrect');
  });

  it('summarizes the first round with total, correct and incorrect', () => {
    const session = new Session(deckOf(['Q1', 'A1'], ['Q2', 'A2'], ['Q3', 'A3']));
    const steps = play(session, ['A1', 'wrong', 'A3']);
    const summary = steps.find((step) => step.kind === 'roundComplete');

    expect(summary).toMatchObject({
      kind: 'roundComplete',
      summary: { round: 1, total: 3, correct: 2, incorrect: 1 },
    });
  });

  it('runs a second round with only the missed cards, in deck order', () => {
    const session = new Session(deckOf(['Q1', 'A1'], ['Q2', 'A2'], ['Q3', 'A3'], ['Q4', 'A4']));
    const steps = play(session, ['wrong', 'A2', 'wrong', 'A4', 'A1', 'A3']);

    const secondRound = steps.filter((step) => step.kind === 'question' && step.round === 2);
    expect(secondRound).toHaveLength(2);
    expect(secondRound.map((step) => (step.kind === 'question' ? step.card.question : ''))).toEqual(
      ['Q1', 'Q3'],
    );
    expect(secondRound[0]).toMatchObject({ position: 1, total: 2 });
  });

  it('does not start a second round when every answer is correct', () => {
    const session = new Session(deckOf(['Q1', 'A1'], ['Q2', 'A2']));
    const steps = play(session, ['A1', 'A2']);

    expect(steps.some((step) => step.kind === 'question' && step.round === 2)).toBe(false);
    expect(session.isFinished()).toBe(true);
    expect(session.report().rounds).toHaveLength(1);
  });

  it('ends after the second round even when answers are still wrong', () => {
    const session = new Session(deckOf(['Q1', 'A1'], ['Q2', 'A2']));
    const steps = play(session, ['wrong', 'A2', 'still wrong']);
    const rounds = steps.filter((step) => step.kind === 'roundComplete');

    expect(rounds).toHaveLength(2);
    expect(steps.at(-1)?.kind).toBe('done');
    expect(session.isFinished()).toBe(true);
  });

  it('reports the cards still missed after the final round', () => {
    const session = new Session(deckOf(['Q1', 'A1'], ['Q2', 'A2']));
    play(session, ['wrong', 'A2', 'still wrong']);
    const report = session.report();

    expect(report.deckTotal).toBe(2);
    expect(report.rounds).toHaveLength(2);
    expect(report.stillMissed.map((card) => card.question)).toEqual(['Q1']);
  });

  it('reports nothing left to review when the retry round succeeds', () => {
    const session = new Session(deckOf(['Q1', 'A1'], ['Q2', 'A2']));
    play(session, ['wrong', 'A2', 'A1']);

    expect(session.report().stillMissed).toEqual([]);
  });

  it('asks duplicate questions separately and retries only the missed card', () => {
    const session = new Session(deckOf(['Same?', 'one'], ['Same?', 'two']));
    const steps = play(session, ['wrong', 'two', 'one']);

    const roundOne = steps.filter((step) => step.kind === 'question' && step.round === 1);
    expect(roundOne).toHaveLength(2);
    expect(roundOne.map((step) => (step.kind === 'question' ? step.card.index : -1))).toEqual([
      0, 1,
    ]);

    const roundTwo = steps.filter((step) => step.kind === 'question' && step.round === 2);
    expect(roundTwo).toHaveLength(1);
    expect(roundTwo[0]?.kind === 'question' ? roundTwo[0].card.index : -1).toBe(0);
    expect(session.report().stillMissed).toEqual([]);
  });

  it('processes each answer well under the 50 ms feedback goal', () => {
    const pairs = Array.from(
      { length: 200 },
      (_, index) => [`Q${index}`, `A${index}`] as [string, string],
    );
    const session = new Session(deckOf(...pairs));
    let slowest = 0;

    for (let index = 0; index < pairs.length; index += 1) {
      expect(session.next().kind).toBe('question');
      const started = performance.now();
      session.submit(`A${index}`);
      slowest = Math.max(slowest, performance.now() - started);
    }

    expect(slowest).toBeLessThan(50);
  });

  it('refuses to start with an empty deck', () => {
    expect(() => new Session(deckOf())).toThrow(/at least one card/);
  });

  it('refuses a submission with no pending question', () => {
    const session = new Session(deckOf(['Q1', 'A1']));

    expect(() => session.submit('A1')).toThrow(/without a pending question/);
  });
});
