import { describe, expect, it } from 'vitest';
import { formatNumber, formatPercent } from './format';

describe('formatNumber', () => {
  it('uses Indian digit grouping', () => {
    expect(formatNumber(1234567)).toBe('12,34,567');
  });

  it('keeps at most two decimals', () => {
    expect(formatNumber(3.14159)).toBe('3.14');
  });
});

describe('formatPercent', () => {
  it('formats a share as a percentage', () => {
    expect(formatPercent(1204, 37600)).toBe('3.2%');
  });

  it('never rounds a partial share to 0% or 100%', () => {
    expect(formatPercent(1, 500000)).toBe('<0.01%');
    expect(formatPercent(499999, 500000)).toBe('>99.99%');
  });
});
