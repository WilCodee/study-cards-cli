import { describe, expect, it } from 'vitest';
import { shouldUseColor } from '../../src/cli/render.js';

describe('shouldUseColor', () => {
  it('uses color only on a TTY when NO_COLOR is unset', () => {
    expect(shouldUseColor(true, undefined)).toBe(true);
  });

  it('disables color when NO_COLOR is set, including an empty value', () => {
    expect(shouldUseColor(true, '')).toBe(false);
    expect(shouldUseColor(true, '1')).toBe(false);
  });

  it('disables color when stdout is not a TTY', () => {
    expect(shouldUseColor(false, undefined)).toBe(false);
    expect(shouldUseColor(undefined, undefined)).toBe(false);
  });
});
