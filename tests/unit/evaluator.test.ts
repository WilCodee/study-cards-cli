import { describe, expect, it } from 'vitest';
import { isCorrect, normalize } from '../../src/core/evaluator.js';

describe('normalize', () => {
  it('lowercases text', () => {
    expect(normalize('Paris')).toBe('paris');
  });

  it('removes accents and diacritics', () => {
    expect(normalize('café')).toBe('cafe');
    expect(normalize('CAFÉ')).toBe('cafe');
    expect(normalize('señor')).toBe('senor');
  });

  it('collapses whitespace runs and line breaks into one space', () => {
    expect(normalize('  red,\n\n blue  ')).toBe('red, blue');
    expect(normalize('a\t\tb')).toBe('a b');
  });

  it('returns an empty string for blank input', () => {
    expect(normalize('   ')).toBe('');
  });
});

describe('isCorrect', () => {
  it('accepts a match that differs only in case', () => {
    expect(isCorrect('PARIS', 'Paris')).toBe(true);
  });

  it('accepts a match that differs only in accents', () => {
    expect(isCorrect('cafe', 'café')).toBe(true);
    expect(isCorrect('café', 'cafe')).toBe(true);
  });

  it('accepts a match that differs only in surrounding whitespace', () => {
    expect(isCorrect('  Paris  ', 'Paris')).toBe(true);
  });

  it('accepts a multi-line answer compared against a single line', () => {
    expect(isCorrect('red, blue and yellow', 'Red, blue\nand yellow')).toBe(true);
  });

  it('rejects a different answer', () => {
    expect(isCorrect('London', 'Paris')).toBe(false);
  });

  it('rejects an empty submission', () => {
    expect(isCorrect('', 'Paris')).toBe(false);
  });

  it('rejects a whitespace-only submission', () => {
    expect(isCorrect('   ', 'Paris')).toBe(false);
  });
});
