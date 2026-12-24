import { describe, expect, it } from 'vitest';
import { limitedSelect } from './guard';

describe('limitedSelect', () => {
  it('limits a read query', () => {
    expect(limitedSelect('select 1;', 10)).toBe('SELECT * FROM (\nselect 1\n) LIMIT 10');
  });

  it('rejects writes and second statements', () => {
    expect(() => limitedSelect('DROP TABLE data', 10)).toThrow();
    expect(() => limitedSelect('select 1) ; drop table data', 10)).toThrow();
  });
});
