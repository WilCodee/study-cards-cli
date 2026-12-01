import { parseArgs } from 'node:util';

export const DEFAULT_DECK_PATH = 'questions.md';

export class UsageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UsageError';
  }
}

export interface CliOptions {
  readonly help: boolean;
  readonly version: boolean;
  readonly deckPath: string;
}

export function parseCliArgs(argv: readonly string[]): CliOptions {
  // Help wins over every other argument, including invalid ones (contracts/cli.md).
  if (argv.includes('--help') || argv.includes('-h')) {
    return { help: true, version: false, deckPath: DEFAULT_DECK_PATH };
  }

  let parsed;
  try {
    parsed = parseArgs({
      args: [...argv],
      allowPositionals: true,
      strict: true,
      options: {
        help: { type: 'boolean', short: 'h' },
        version: { type: 'boolean', short: 'v' },
      },
    });
  } catch (error) {
    throw new UsageError(error instanceof Error ? error.message : String(error));
  }

  const [deckPath, ...extra] = parsed.positionals;
  if (extra.length > 0) {
    throw new UsageError(`unexpected argument: ${extra[0]}`);
  }

  return {
    help: parsed.values.help === true,
    version: parsed.values.version === true,
    deckPath: deckPath ?? DEFAULT_DECK_PATH,
  };
}

export function helpText(): string {
  return [
    'study-cards - review a Markdown flashcard deck in the terminal',
    '',
    'Usage:',
    '  study-cards [deck-path]',
    '',
    'Arguments:',
    '  deck-path          Markdown deck to review (default: ./questions.md)',
    '',
    'Options:',
    '  -h, --help         Show this help and exit',
    '  -v, --version      Print the version and exit',
    '',
    'Deck format:',
    '  ## What is the capital of France?',
    '  Paris',
    '',
    'Input:',
    '  Answers are read from stdin, one line per answer.',
    '  Pipe answers to run a deck non-interactively:',
    '    printf "Paris\\n" | study-cards questions.md',
    '',
    'Example:',
    '  study-cards questions.md',
    '',
  ].join('\n');
}
