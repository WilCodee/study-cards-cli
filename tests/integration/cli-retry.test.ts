import { describe, expect, it } from 'vitest';
import { makeTempDir, runCli, writeDeck } from './helpers.js';

const DECK = [
  '## Q1',
  'A1',
  '',
  '## Q2',
  'A2',
  '',
  '## Q3',
  'A3',
  '',
  '## Q4',
  'A4',
  '',
  '## Q5',
  'A5',
  '',
].join('\n');

describe('retry round', () => {
  it('asks only the missed cards in deck order and reports both rounds', () => {
    const dir = makeTempDir();
    writeDeck(dir, DECK);

    const result = runCli(['questions.md'], {
      cwd: dir,
      input: 'wrong\nA2\nwrong\nA4\nA5\nA1\nA3\n',
    });

    expect(result.status).toBe(0);
    expect(result.stdout).toContain('Round 1 complete: 5 questions, 3 correct, 2 incorrect');
    expect(result.stdout).toContain('Starting round 2 with the 2 questions you missed.');
    expect(result.stdout).toContain('Question 1 of 2');
    expect(result.stdout).toContain('Question 2 of 2');
    expect(result.stdout).toContain('Round 2 complete: 2 questions, 2 correct, 0 incorrect');
    expect(result.stdout).toContain('Round 1: 5 questions, 3 correct, 2 incorrect');
    expect(result.stdout).toContain('Round 2: 2 questions, 2 correct, 0 incorrect');
    expect(result.stdout).toContain('All questions answered correctly.');

    const firstRoundTwo = result.stdout.indexOf('Question 1 of 2');
    expect(result.stdout.slice(firstRoundTwo)).toContain('Q1');
    const secondRoundTwo = result.stdout.indexOf('Question 2 of 2');
    expect(result.stdout.slice(secondRoundTwo)).toContain('Q3');
  });

  it('lists the cards still missed after the retry round', () => {
    const dir = makeTempDir();
    writeDeck(dir, DECK);

    const result = runCli(['questions.md'], {
      cwd: dir,
      input: 'wrong\nA2\nA3\nA4\nA5\nstill wrong\n',
    });

    expect(result.status).toBe(0);
    expect(result.stdout).toContain('Still to review:');
    expect(result.stdout).toContain('- Q1');
    expect(result.stdout).not.toContain('All questions answered correctly.');
  });
});
