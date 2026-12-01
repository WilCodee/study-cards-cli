import { readFile } from 'node:fs/promises';
import { createInterface, type Interface } from 'node:readline/promises';
import type { Readable, Writable } from 'node:stream';

export type DeckFileReason = 'notFound' | 'isDirectory' | 'permission' | 'unreadable';

export type DeckFileResult =
  | { readonly ok: true; readonly text: string }
  | { readonly ok: false; readonly reason: DeckFileReason; readonly path: string };

export async function readDeckFile(path: string): Promise<DeckFileResult> {
  try {
    const text = await readFile(path, 'utf8');
    return { ok: true, text };
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === 'ENOENT') {
      return { ok: false, reason: 'notFound', path };
    }
    if (code === 'EISDIR') {
      return { ok: false, reason: 'isDirectory', path };
    }
    if (code === 'EACCES' || code === 'EPERM') {
      return { ok: false, reason: 'permission', path };
    }
    return { ok: false, reason: 'unreadable', path };
  }
}

export class Terminal {
  private readonly rl: Interface;
  private readonly out: Writable;
  private readonly err: Writable;
  private readonly lines: string[] = [];
  private readonly waiters: Array<(line: string | null) => void> = [];
  private closed = false;
  private inputEnded = false;

  constructor(
    input: Readable = process.stdin,
    output: Writable = process.stdout,
    errorOutput: Writable = process.stderr,
  ) {
    this.rl = createInterface({ input, output });
    this.out = output;
    this.err = errorOutput;

    this.rl.on('line', (line) => {
      const waiter = this.waiters.shift();
      if (waiter) {
        waiter(line);
      } else {
        this.lines.push(line);
      }
    });

    this.rl.on('close', () => {
      this.inputEnded = true;
      for (const waiter of this.waiters.splice(0)) {
        waiter(null);
      }
    });
  }

  ask(prompt: string): Promise<string | null> {
    if (prompt !== '') {
      this.out.write(prompt);
    }
    const buffered = this.lines.shift();
    if (buffered !== undefined) {
      return Promise.resolve(buffered);
    }
    if (this.inputEnded) {
      return Promise.resolve(null);
    }
    return new Promise((resolve) => {
      this.waiters.push(resolve);
    });
  }

  write(text: string): void {
    this.out.write(text);
  }

  error(text: string): void {
    this.err.write(text);
  }

  onInterrupt(handler: () => void): void {
    this.rl.on('SIGINT', handler);
  }

  close(): void {
    if (this.closed) {
      return;
    }
    this.closed = true;
    this.rl.close();
  }
}
