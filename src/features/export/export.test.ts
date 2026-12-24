import { describe, expect, it } from 'vitest';
import { csvCell, toCsv } from './export';

describe('CSV export', () => {
  it.each(['=1+1', '+cmd', '-cmd', '@sum'])('neutralises %s', (text) => {
    expect(csvCell(text)).toBe(`'${text}`);
  });

  it('keeps numbers as they are', () => {
    expect(csvCell(-1)).toBe('-1');
    expect(csvCell('-1')).toBe('-1');
  });

  it('quotes commas, quotes and new lines', () => {
    expect(toCsv(['a'], [{ a: 'x,"y"\nz' }])).toBe('a\r\n"x,""y""\nz"');
  });
});
