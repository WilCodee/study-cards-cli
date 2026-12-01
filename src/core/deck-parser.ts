import type { Card, DeckError, ParseResult } from './types.js';

const H1 = /^ {0,3}#(?!#)[ \t]+(.*?)(?:[ \t]+#+)?[ \t]*$/;
const H2 = /^ {0,3}##(?!#)[ \t]+(.*?)(?:[ \t]+#+)?[ \t]*$/;
const FENCE = /^ {0,3}(`{3,}|~{3,})(.*)$/;
const FENCE_CLOSE = /^ {0,3}(`{3,}|~{3,})[ \t]*$/;
const BOM = /^\uFEFF/;

interface Fence {
  readonly marker: string;
  readonly length: number;
}

interface PendingCard {
  readonly question: string;
  readonly line: number;
  readonly body: string[];
}

function openingFence(line: string): Fence | null {
  const match = FENCE.exec(line);
  if (!match) {
    return null;
  }
  const run = match[1] ?? '';
  const rest = match[2] ?? '';
  const marker = run[0] ?? '';
  if (marker === '`' && rest.includes('`')) {
    return null;
  }
  return { marker, length: run.length };
}

function closesFence(line: string, fence: Fence): boolean {
  const match = FENCE_CLOSE.exec(line);
  if (!match) {
    return false;
  }
  const run = match[1] ?? '';
  return run[0] === fence.marker && run.length >= fence.length;
}

export function parseDeck(source: string, path: string): ParseResult {
  const text = source.replace(BOM, '').replace(/\r\n?/g, '\n');
  const lines = text.split('\n');

  const cards: Card[] = [];
  const errors: DeckError[] = [];
  let title: string | null = null;
  let fence: Fence | null = null;
  let pending: PendingCard | null = null;

  const closeCard = (): void => {
    if (!pending) {
      return;
    }
    const answer = pending.body.join('\n').trim();
    if (pending.question === '') {
      errors.push({
        code: 'EMPTY_QUESTION',
        line: pending.line,
        message: 'card has no question text',
      });
    } else if (answer === '') {
      errors.push({ code: 'EMPTY_ANSWER', line: pending.line, message: 'card has no answer' });
    } else {
      cards.push({
        question: pending.question,
        answer,
        line: pending.line,
        index: cards.length,
      });
    }
    pending = null;
  };

  for (const [offset, line] of lines.entries()) {
    const lineNumber = offset + 1;

    if (fence) {
      pending?.body.push(line);
      if (closesFence(line, fence)) {
        fence = null;
      }
      continue;
    }

    const fenceStart = openingFence(line);
    if (fenceStart) {
      fence = fenceStart;
      pending?.body.push(line);
      continue;
    }

    const heading = H2.exec(line);
    if (heading) {
      closeCard();
      pending = { question: (heading[1] ?? '').trim(), line: lineNumber, body: [] };
      continue;
    }

    if (!pending) {
      if (title === null) {
        const deckTitle = H1.exec(line);
        if (deckTitle) {
          title = (deckTitle[1] ?? '').trim();
        }
      }
      continue;
    }

    pending.body.push(line);
  }

  closeCard();

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  if (cards.length === 0) {
    return {
      ok: false,
      errors: [{ code: 'EMPTY_DECK', line: 0, message: 'no cards found' }],
    };
  }

  return { ok: true, deck: { path, title, cards } };
}
