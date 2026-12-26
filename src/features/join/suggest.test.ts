import { describe, expect, it } from 'vitest';
import { tableName } from './suggest';

describe('tableName', () => {
  it('makes safe, unique names', () => {
    expect(tableName('My Orders.csv', [])).toBe('my_orders');
    expect(tableName('data.csv', [])).toBe('t_data');
    expect(tableName('a.csv', ['a'])).toBe('a_2');
  });
});
