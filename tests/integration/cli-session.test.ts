import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { makeTempDir, runCli, writeDeck } from './helpers.js';

const DECK = [
  '# Geography',
  '',
  '## Capital of France?',
  '',
  'Paris',
  '',
  '## Capital of Japan?',
  '',
  'Tokyo',
  '',
  '## Capital of Italy?',
  '',
  'Rome',
  '',
].join('\n');

describe('single-round session', () => {
  it('asks each card in order, gives immediate feedback, and summarizes the round', () => {
    const dir = makeTempDir();
    writeDeck(dir, DECK);

    const result = runCli(['questions.md'], { cwd: dir, input: 'Paris\nOsaka\nRome\nTokyo\n' });

    expect(result.status).toBe(0);
    expect(result.stderr).toBe('');
    expect(result.stdout).toContain('Question 1 of 3');
    expect(result.stdout).toContain('Question 2 of 3');
    expect(result.stdout).toContain('Question 3 of 3');
    expect(result.stdout).toContain('Correct!');
    expect(result.stdout).toContain('Incorrect. Expected: Tokyo');
    expect(result.stdout).toContain('Round 1 complete: 3 questions, 2 correct, 1 incorrect');
    expect(result.stdout).toContain('Round 1: 3 questions, 2 correct, 1 incorrect');
    expect(result.stdout).toContain('Round 2: 1 questions, 1 correct, 0 incorrect');
  });

  it('prints feedback before the next question is prompted (SC-002)', () => {
    const dir = makeTempDir();
    writeDeck(dir, DECK);

    const result = runCli(['questions.md'], { cwd: dir, input: 'Paris\nOsaka\nRome\nTokyo\n' });

    const feedback = result.stdout.indexOf('Incorrect. Expected: Tokyo');
    const nextPrompt = result.stdout.indexOf('Question 3 of 3');
    expect(feedback).toBeGreaterThan(-1);
    expect(nextPrompt).toBeGreaterThan(-1);
    expect(feedback).toBeLessThan(nextPrompt);
  });

  it('defaults to ./questions.md when no path is given (FR-002)', () => {
    const dir = makeTempDir();
    writeDeck(dir, DECK);

    const result = runCli([], { cwd: dir, input: 'Paris\nTokyo\nRome\n' });

    expect(result.status).toBe(0);
    expect(result.stdout).toContain('Question 1 of 3');
    expect(result.stdout).toContain('All questions answered correctly.');
  });

  it('normalizes case, accents, and whitespace in submitted answers (FR-011)', () => {
    const dir = makeTempDir();
    writeDeck(dir, '## City\ncafé\n');

    const result = runCli(['questions.md'], { cwd: dir, input: '  CAFE  \n' });

    expect(result.status).toBe(0);
    expect(result.stdout).toContain('Correct!');
  });

  it('never modifies the deck file (FR-017)', () => {
    const dir = makeTempDir();
    const path = writeDeck(dir, DECK);
    const before = createHash('sha256').update(readFileSync(path)).digest('hex');

    runCli(['questions.md'], { cwd: dir, input: 'Paris\nTokyo\nRome\n' });

    const after = createHash('sha256').update(readFileSync(path)).digest('hex');
    expect(after).toBe(before);
  });

  it('asks duplicate questions separately and counts both (Edge Cases)', () => {
    const dir = makeTempDir();
    writeDeck(dir, '## Same?\n\none\n\n## Same?\n\ntwo\n');

    const result = runCli(['questions.md'], { cwd: dir, input: 'wrong\ntwo\none\n' });

    expect(result.status).toBe(0);
    expect(result.stdout).toContain('Question 1 of 2');
    expect(result.stdout).toContain('Question 2 of 2');
    expect(result.stdout).toContain('Round 1 complete: 2 questions, 1 correct, 1 incorrect');
    expect(result.stdout).toContain('Starting round 2 with the 1 question you missed.');
    expect(result.stdout).toContain('Question 1 of 1');
    expect(result.stdout).toContain('All questions answered correctly.');
  });
});
