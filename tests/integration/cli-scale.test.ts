import { performance } from 'node:perf_hooks';
import { describe, expect, it } from 'vitest';
import { makeTempDir, runCli, writeDeck } from './helpers.js';

function buildLargeDeck(count: number): { deck: string; answers: string } {
  const cards: string[] = [];
  const answers: string[] = [];
  for (let index = 1; index <= count; index += 1) {
    cards.push(`## Question ${index}`, '', `Answer ${index}`, '');
    answers.push(`Answer ${index}`);
  }
  return { deck: cards.join('\n'), answers: `${answers.join('\n')}\n` };
}

describe('scale', () => {
  it('runs a 200-card deck to completion with correct totals (SC-007)', () => {
    const dir = makeTempDir();
    const { deck, answers } = buildLargeDeck(200);
    writeDeck(dir, deck);

    const started = performance.now();
    const result = runCli(['questions.md'], { cwd: dir, input: answers });
    const elapsed = performance.now() - started;

    expect(result.status).toBe(0);
    expect(result.stdout).toContain('Question 200 of 200');
    expect(result.stdout).toContain('Round 1: 200 questions, 200 correct, 0 incorrect');
    expect(result.stdout).toContain('All questions answered correctly.');
    // Includes process spawn and Node startup; the 200 ms design goal comes from plan.md.
    expect(elapsed).toBeLessThan(5000);
  });
});
