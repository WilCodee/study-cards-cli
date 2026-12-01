import type { DeckError, RoundSummary, SessionReport } from '../core/types.js';
import type { DeckFileReason } from './io.js';

function colorEnabled(): boolean {
  return process.stdout.isTTY === true && !process.env.NO_COLOR;
}

function paint(code: string, text: string): string {
  return colorEnabled() ? `\u001b[${code}m${text}\u001b[0m` : text;
}

export function green(text: string): string {
  return paint('32', text);
}

export function red(text: string): string {
  return paint('31', text);
}

export function dim(text: string): string {
  return paint('2', text);
}

export function questionBlock(position: number, total: number, question: string): string {
  return `${dim(`Question ${position} of ${total}`)}\n${question}\n> `;
}

export function correctLine(): string {
  return `${green('Correct!')}\n`;
}

export function incorrectLine(expected: string): string {
  return `${red('Incorrect.')} Expected: ${expected}\n`;
}

export function roundSummaryLine(summary: RoundSummary): string {
  return `Round ${summary.round} complete: ${summary.total} questions, ${summary.correct} correct, ${summary.incorrect} incorrect\n`;
}

export function retryAnnouncement(count: number): string {
  const noun = count === 1 ? 'question' : 'questions';
  return `Starting round 2 with the ${count} ${noun} you missed.\n`;
}

export function finalReport(report: SessionReport): string {
  const lines = report.rounds.map(
    (round) =>
      `Round ${round.round}: ${round.total} questions, ${round.correct} correct, ${round.incorrect} incorrect`,
  );
  lines.push('');

  if (report.stillMissed.length === 0) {
    lines.push('All questions answered correctly.');
  } else {
    lines.push('Still to review:');
    for (const card of report.stillMissed) {
      lines.push(`- ${card.question}`);
    }
  }

  return `${lines.join('\n')}\n`;
}

export function interruptLine(answered: number, total: number): string {
  return `Interrupted. Answered ${answered} of ${total} questions.\n`;
}

export function fileError(reason: DeckFileReason, path: string): string {
  switch (reason) {
    case 'notFound':
      return [
        `Error: deck not found: ${path}`,
        'Create the file with at least one card, for example:',
        '',
        '  ## What is the capital of France?',
        '  Paris',
        '',
      ].join('\n');
    case 'isDirectory':
      return `Error: ${path} is a directory, not a Markdown deck\n`;
    case 'permission':
      return `Error: cannot read ${path}: permission denied\n`;
    default:
      return `Error: cannot read ${path}\n`;
  }
}

function validationLine(error: DeckError, path: string): string {
  switch (error.code) {
    case 'EMPTY_DECK':
      return `Error: no cards found in ${path}`;
    case 'EMPTY_ANSWER':
      return `Error: card at line ${error.line} has no answer: ${path}`;
    case 'EMPTY_QUESTION':
      return `Error: card at line ${error.line} has no question text: ${path}`;
    default:
      return `Error: ${error.message}${error.line > 0 ? ` at line ${error.line}` : ''}: ${path}`;
  }
}

export function validationErrors(errors: readonly DeckError[], path: string): string {
  const lines: string[] = [];
  for (const error of errors) {
    lines.push(validationLine(error, path));
    if (error.code === 'EMPTY_DECK') {
      lines.push('A card is a level-2 heading followed by its answer.');
    }
    if (error.code === 'EMPTY_ANSWER') {
      lines.push('Add the expected answer under the heading.');
    }
  }
  return `${lines.join('\n')}\n`;
}
