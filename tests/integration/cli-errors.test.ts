import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { makeTempDir, runCli, writeDeck } from './helpers.js';

describe('deck and usage errors', () => {
  it('reports a missing deck with an example and never prompts', () => {
    const dir = makeTempDir();

    const result = runCli(['does-not-exist.md'], { cwd: dir });

    expect(result.status).toBe(1);
    expect(result.stdout).toBe('');
    expect(result.stderr).toContain('Error: deck not found:');
    expect(result.stderr).toContain('## What is the capital of France?');
  });

  it('reports a path that is a directory', () => {
    const dir = makeTempDir();
    mkdirSync(join(dir, 'deck'));

    const result = runCli(['deck'], { cwd: dir });

    expect(result.status).toBe(1);
    expect(result.stdout).toBe('');
    expect(result.stderr).toContain('is a directory');
    expect(result.stderr).toContain('Pass the path to a Markdown file');
  });

  it('reports a deck with no cards', () => {
    const dir = makeTempDir();
    writeDeck(dir, '# Only a title\n\nSome prose.\n');

    const result = runCli(['questions.md'], { cwd: dir });

    expect(result.status).toBe(1);
    expect(result.stdout).toBe('');
    expect(result.stderr).toContain('Error: no cards found in');
    expect(result.stderr).toContain('level-2 heading');
  });

  it('reports the line of a card with no answer', () => {
    const dir = makeTempDir();
    writeDeck(dir, '# Deck\n\n## Question with no answer\n');

    const result = runCli(['questions.md'], { cwd: dir });

    expect(result.status).toBe(1);
    expect(result.stdout).toBe('');
    expect(result.stderr).toContain('card at line 3 has no answer');
    expect(result.stderr).toContain('Add the expected answer under the heading.');
  });

  it('reports every malformed card, not just the first', () => {
    const dir = makeTempDir();
    writeDeck(dir, '## No answer\n\n## Another one\n');

    const result = runCli(['questions.md'], { cwd: dir });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('card at line 1 has no answer');
    expect(result.stderr).toContain('card at line 3 has no answer');
  });

  it('reports a card with no question text', () => {
    const dir = makeTempDir();
    writeDeck(dir, '##   \nAnswer\n');

    const result = runCli(['questions.md'], { cwd: dir });

    expect(result.status).toBe(1);
    expect(result.stdout).toBe('');
    expect(result.stderr).toContain('card at line 1 has no question text');
    expect(result.stderr).toContain('Add question text after the level-2 heading.');
  });

  it('rejects an unknown flag with a usage error', () => {
    const result = runCli(['--bogus']);

    expect(result.status).toBe(2);
    expect(result.stdout).toBe('');
    expect(result.stderr).toContain('Run "study-cards --help" for usage.');
  });

  it('rejects more than one positional argument', () => {
    const result = runCli(['a.md', 'b.md']);

    expect(result.status).toBe(2);
    expect(result.stdout).toBe('');
    expect(result.stderr).toContain('unexpected argument');
  });

  it('prints help and exits 0 without touching a deck', () => {
    const result = runCli(['--help']);

    expect(result.status).toBe(0);
    expect(result.stderr).toBe('');
    expect(result.stdout).toContain('Usage:');
    expect(result.stdout).toContain('deck-path');
    expect(result.stdout).toContain('## What is the capital of France?');
    expect(result.stdout).toContain('Answers are read from stdin');
  });

  it('lets help win over invalid arguments', () => {
    for (const args of [
      ['--help', '--bogus'],
      ['--help', 'a.md', 'b.md'],
      ['-h', '--bogus'],
    ]) {
      const result = runCli(args);

      expect(result.status).toBe(0);
      expect(result.stderr).toBe('');
      expect(result.stdout).toContain('Usage:');
    }
  });

  it('prints the package version and exits 0', () => {
    const pkg = JSON.parse(
      readFileSync(new URL('../../package.json', import.meta.url), 'utf8'),
    ) as { version: string };
    const result = runCli(['--version']);

    expect(result.status).toBe(0);
    expect(result.stdout.trim()).toBe(pkg.version);
  });
});
