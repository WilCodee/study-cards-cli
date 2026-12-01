import { resolve } from 'node:path';
import { parseDeck } from '../core/deck-parser.js';
import { Session } from '../core/session.js';
import { helpText, parseCliArgs, UsageError } from './args.js';
import { readDeckFile, Terminal } from './io.js';
import {
  correctLine,
  fileError,
  finalReport,
  incorrectLine,
  interruptLine,
  questionBlock,
  retryAnnouncement,
  roundSummaryLine,
  validationErrors,
} from './render.js';

export const VERSION = '1.0.0';

export async function run(argv: readonly string[]): Promise<number> {
  let options;
  try {
    options = parseCliArgs(argv);
  } catch (error) {
    if (error instanceof UsageError) {
      process.stderr.write(`Error: ${error.message}\nRun "study-cards --help" for usage.\n`);
      return 2;
    }
    throw error;
  }

  if (options.help) {
    process.stdout.write(helpText());
    return 0;
  }

  if (options.version) {
    process.stdout.write(`${VERSION}\n`);
    return 0;
  }

  const deckPath = resolve(options.deckPath);
  const file = await readDeckFile(deckPath);
  if (!file.ok) {
    process.stderr.write(fileError(file.reason, file.path));
    return 1;
  }

  const parsed = parseDeck(file.text, deckPath);
  if (!parsed.ok) {
    process.stderr.write(validationErrors(parsed.errors, deckPath));
    return 1;
  }

  const session = new Session(parsed.deck);
  const terminal = new Terminal();
  let roundAnswered = 0;
  let roundTotal = 0;
  let interrupted = false;

  const onInterrupt = (): void => {
    if (interrupted) {
      return;
    }
    interrupted = true;
    terminal.close();
    if (roundTotal > 0) {
      terminal.error(`\n${interruptLine(roundAnswered, roundTotal)}`);
    }
    process.exit(130);
  };

  process.on('SIGINT', onInterrupt);
  terminal.onInterrupt(onInterrupt);

  try {
    let step = session.next();
    while (step.kind !== 'done') {
      if (step.kind === 'question') {
        roundTotal = step.total;
        roundAnswered = step.position - 1;
        terminal.write(questionBlock(step.position, step.total, step.card.question));
        const answer = await terminal.ask('');
        if (answer === null) {
          terminal.write('\n');
          break;
        }
        const result = session.submit(answer);
        terminal.write(
          result.verdict === 'correct' ? correctLine() : incorrectLine(result.expected),
        );
        roundAnswered += 1;
      } else {
        terminal.write(roundSummaryLine(step.summary));
        if (step.summary.round === 1 && step.summary.missed.length > 0) {
          terminal.write(retryAnnouncement(step.summary.missed.length));
        }
      }
      step = session.next();
    }

    terminal.write(finalReport(session.report()));
    return 0;
  } finally {
    process.off('SIGINT', onInterrupt);
    terminal.close();
  }
}
