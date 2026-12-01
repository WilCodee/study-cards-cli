import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const REPO_ROOT = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
export const CLI_PATH = join(REPO_ROOT, 'dist', 'cli.js');

export interface RunOptions {
  readonly cwd?: string;
  readonly input?: string;
}

export interface RunResult {
  readonly status: number | null;
  readonly stdout: string;
  readonly stderr: string;
}

export function makeTempDir(): string {
  return mkdtempSync(join(tmpdir(), 'study-cards-'));
}

export function writeDeck(dir: string, content: string, name = 'questions.md'): string {
  const path = join(dir, name);
  writeFileSync(path, content, 'utf8');
  return path;
}

export function runCli(args: readonly string[], options: RunOptions = {}): RunResult {
  const result = spawnSync(process.execPath, [CLI_PATH, ...args], {
    cwd: options.cwd ?? REPO_ROOT,
    input: options.input ?? '',
    encoding: 'utf8',
    timeout: 30000,
  });

  if (result.error) {
    throw result.error;
  }

  return {
    status: result.status,
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? '',
  };
}
