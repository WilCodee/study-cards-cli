import { describe, expect, it } from 'vitest';
import { parseDeck } from '../../src/core/deck-parser.js';
import type { Deck, DeckError } from '../../src/core/types.js';

const PATH = '/decks/questions.md';

function expectDeck(result: ReturnType<typeof parseDeck>): Deck {
  if (!result.ok) {
    throw new Error(`expected a deck, got errors: ${JSON.stringify(result.errors)}`);
  }
  return result.deck;
}

function expectErrors(result: ReturnType<typeof parseDeck>): readonly DeckError[] {
  if (result.ok) {
    throw new Error('expected errors, got a valid deck');
  }
  return result.errors;
}

describe('parseDeck', () => {
  it('reads a minimal deck with a title and two cards', () => {
    const deck = expectDeck(
      parseDeck(
        [
          '# Geography',
          '',
          '## Capital of France?',
          '',
          'Paris',
          '',
          '## Capital of Japan?',
          'Tokyo',
        ].join('\n'),
        PATH,
      ),
    );

    expect(deck.title).toBe('Geography');
    expect(deck.path).toBe(PATH);
    expect(deck.cards).toHaveLength(2);
    expect(deck.cards[0]).toMatchObject({
      question: 'Capital of France?',
      answer: 'Paris',
      index: 0,
    });
    expect(deck.cards[1]).toMatchObject({
      question: 'Capital of Japan?',
      answer: 'Tokyo',
      index: 1,
    });
  });

  it('keeps multi-paragraph answers intact', () => {
    const deck = expectDeck(
      parseDeck(
        ['## Colors', '', 'Red, blue, yellow.', '', 'They cannot be mixed.'].join('\n'),
        PATH,
      ),
    );

    expect(deck.cards[0]?.answer).toBe('Red, blue, yellow.\n\nThey cannot be mixed.');
  });

  it('does not treat a heading inside a fenced block as a card boundary', () => {
    const source = [
      '## Which syntax makes a level-2 heading?',
      '',
      '```markdown',
      '## Title',
      '```',
    ].join('\n');
    const deck = expectDeck(parseDeck(source, PATH));

    expect(deck.cards).toHaveLength(1);
    expect(deck.cards[0]?.answer).toContain('## Title');
  });

  it('accepts CRLF line endings', () => {
    const deck = expectDeck(parseDeck('## Q1\r\nA1\r\n\r\n## Q2\r\nA2\r\n', PATH));

    expect(deck.cards).toHaveLength(2);
    expect(deck.cards[1]?.answer).toBe('A2');
  });

  it('strips a UTF-8 BOM', () => {
    const deck = expectDeck(parseDeck('\uFEFF## Q1\nA1\n', PATH));

    expect(deck.cards[0]?.question).toBe('Q1');
  });

  it('strips trailing closing hashes from a heading', () => {
    const deck = expectDeck(parseDeck('## Question ##\nAnswer\n', PATH));

    expect(deck.cards[0]?.question).toBe('Question');
  });

  it('keeps level-3 headings inside an answer', () => {
    const deck = expectDeck(parseDeck('## Q\n### Detail\nText\n', PATH));

    expect(deck.cards[0]?.answer).toBe('### Detail\nText');
  });

  it('reports the line of a card with no answer', () => {
    const errors = expectErrors(parseDeck('# Deck\n\n## Question only\n', PATH));

    expect(errors).toEqual([{ code: 'EMPTY_ANSWER', line: 3, message: 'card has no answer' }]);
  });

  it('reports every malformed card, not just the first', () => {
    const errors = expectErrors(parseDeck('## No answer\n\n## Another\n', PATH));

    expect(errors.map((error) => error.code)).toEqual(['EMPTY_ANSWER', 'EMPTY_ANSWER']);
    expect(errors.map((error) => error.line)).toEqual([1, 3]);
  });

  it('reports a card with no question text', () => {
    const errors = expectErrors(parseDeck('##   \nAnswer\n', PATH));

    expect(errors).toEqual([
      { code: 'EMPTY_QUESTION', line: 1, message: 'card has no question text' },
    ]);
  });

  it('reports an empty deck when there are no level-2 headings', () => {
    const errors = expectErrors(parseDeck('# Only a title\n\nSome prose.\n', PATH));

    expect(errors).toEqual([{ code: 'EMPTY_DECK', line: 0, message: 'no cards found' }]);
  });
});
