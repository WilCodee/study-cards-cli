import { spawn } from 'node:child_process';
import { performance } from 'node:perf_hooks';
import { describe, expect, it } from 'vitest';
import { CLI_PATH, makeTempDir, runCli, writeDeck } from './helpers.js';

function buildLargeDeck(count: number): { deck: string; answers: string } {
  const cards: string[] = [];
  const answers: string[] = [];
  for (let index = 1; index <= count; index += 1) {
    cards.push(`## Question ${index}`, '', `Answer ${index}`, '');
    answers.push(`Answer ${index}`);
  }
  return { deck: cards.join('\n'), answers: `${answers.join('\n')}\n` };
}

function timeToFirstOutput(dir: string, args: readonly string[], marker: string): Promise<number> {
  return new Promise((resolve, reject) => {
    const started = performance.now();
    const child = spawn(process.execPath, [CLI_PATH, ...args], {
      cwd: dir,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let output = '';
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      reject(new Error(`timed out waiting for ${marker}`));
    }, 5000);

    child.stdout.on('data', (chunk: Buffer | string) => {
      output += chunk.toString();
      if (output.includes(marker)) {
        clearTimeout(timer);
        const elapsed = performance.now() - started;
        child.kill('SIGKILL');
        resolve(elapsed);
      }
    });
    child.on('error', (error) => {
      clearTimeout(timer);
      reject(error);
    });
  });
}

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] as number;
}

describe('scale', () => {
  it('runs a 200-card deck to completion with correct totals (SC-007)', () => {
    const dir = makeTempDir();
    const { deck, answers } = buildLargeDeck(200);
    writeDeck(dir, deck);

    const result = runCli(['questions.md'], { cwd: dir, input: answers });

    expect(result.status).toBe(0);
    expect(result.stdout).toContain('Question 200 of 200');
    expect(result.stdout).toContain('Round 1: 200 questions, 200 correct, 0 incorrect');
    expect(result.stdout).toContain('All questions answered correctly.');
  });

  it('shows the first question within the 200 ms application startup budget (SC-007)', async () => {
    const dir = makeTempDir();
    const { deck } = buildLargeDeck(200);
    writeDeck(dir, deck);

    const baseline: number[] = [];
    const firstQuestion: number[] = [];
    for (let attempt = 0; attempt < 3; attempt += 1) {
      baseline.push(await timeToFirstOutput(dir, ['--version'], '1.0.0'));
      firstQuestion.push(await timeToFirstOutput(dir, ['questions.md'], 'Question 1 of 200'));
    }

    // Node bootstrap alone is ~180 ms on Windows, so measure the CLI's
    // incremental startup over the same Node binary rather than the absolute time.
    expect(median(firstQuestion) - median(baseline)).toBeLessThan(200);
    expect(median(firstQuestion)).toBeLessThan(2000);
  });
});
