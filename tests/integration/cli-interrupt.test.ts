import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CLI_PATH, makeTempDir, writeDeck } from './helpers.js';

interface Capture {
  readonly read: () => string;
  readonly waitFor: (predicate: (buffer: string) => boolean, timeoutMs?: number) => Promise<string>;
}

function capture(stream: NodeJS.ReadableStream): Capture {
  let buffer = '';
  const waiters: Array<{
    predicate: (value: string) => boolean;
    resolve: (value: string) => void;
    reject: (error: Error) => void;
    timer: NodeJS.Timeout;
  }> = [];

  stream.on('data', (chunk: Buffer | string) => {
    buffer += chunk.toString();
    for (const waiter of [...waiters]) {
      if (waiter.predicate(buffer)) {
        clearTimeout(waiter.timer);
        waiters.splice(waiters.indexOf(waiter), 1);
        waiter.resolve(buffer);
      }
    }
  });

  return {
    read: () => buffer,
    waitFor(predicate, timeoutMs = 5000) {
      if (predicate(buffer)) {
        return Promise.resolve(buffer);
      }
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          waiters.splice(
            waiters.findIndex((waiter) => waiter.timer === timer),
            1,
          );
          reject(new Error(`timed out waiting for output; received: ${JSON.stringify(buffer)}`));
        }, timeoutMs);
        waiters.push({ predicate, resolve, reject, timer });
      });
    },
  };
}

function spawnCli(dir: string): ChildProcessWithoutNullStreams {
  return spawn(process.execPath, [CLI_PATH, 'questions.md'], {
    cwd: dir,
    stdio: ['pipe', 'pipe', 'pipe'],
  });
}

function hash(path: string): string {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

describe.skipIf(process.platform === 'win32')('interrupt handling', () => {
  it('reports the answered count for the current round and leaves the deck unchanged', async () => {
    const dir = makeTempDir();
    const path = writeDeck(dir, '## Q1\nA1\n\n## Q2\nA2\n\n## Q3\nA3\n');
    const before = hash(path);
    const child = spawnCli(dir);
    const out = capture(child.stdout);
    const err = capture(child.stderr);

    try {
      await out.waitFor((buffer) => buffer.includes('Question 1 of 3'));
      child.stdin.write('A1\n');
      await out.waitFor((buffer) => buffer.includes('Question 2 of 3'));
      child.kill('SIGINT');

      const code = await new Promise<number | null>((resolve) => child.once('close', resolve));

      expect(code).toBe(130);
      expect(err.read()).toContain('Interrupted. Answered 1 of 3 questions.');
      expect(hash(path)).toBe(before);
    } finally {
      if (!child.killed) {
        child.kill('SIGKILL');
      }
    }
  });

  it('does not mix round-1 answers into the round-2 interrupt count', async () => {
    const dir = makeTempDir();
    const path = writeDeck(dir, '## Q1\nA1\n\n## Q2\nA2\n\n## Q3\nA3\n');
    const before = hash(path);
    const child = spawnCli(dir);
    const out = capture(child.stdout);
    const err = capture(child.stderr);

    try {
      await out.waitFor((buffer) => buffer.includes('Question 1 of 3'));
      child.stdin.write('wrong\n');
      await out.waitFor((buffer) => buffer.includes('Question 2 of 3'));
      child.stdin.write('wrong\n');
      await out.waitFor((buffer) => buffer.includes('Question 3 of 3'));
      child.stdin.write('A3\n');
      await out.waitFor((buffer) => buffer.includes('Question 1 of 2'));
      child.stdin.write('A1\n');
      await out.waitFor((buffer) => buffer.includes('Question 2 of 2'));
      child.kill('SIGINT');

      const code = await new Promise<number | null>((resolve) => child.once('close', resolve));

      expect(code).toBe(130);
      expect(err.read()).toContain('Interrupted. Answered 1 of 2 questions.');
      expect(hash(path)).toBe(before);
    } finally {
      if (!child.killed) {
        child.kill('SIGKILL');
      }
    }
  });
});
