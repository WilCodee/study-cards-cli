const COMBINING_MARKS = /\p{M}/gu;
const WHITESPACE_RUNS = /\s+/g;

export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(COMBINING_MARKS, '')
    .toLowerCase()
    .replace(WHITESPACE_RUNS, ' ')
    .trim();
}

export function isCorrect(submitted: string, expected: string): boolean {
  const normalized = normalize(submitted);
  if (normalized === '') {
    return false;
  }
  return normalized === normalize(expected);
}
