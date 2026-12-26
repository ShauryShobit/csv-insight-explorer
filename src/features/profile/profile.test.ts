import * as duckdb from '@duckdb/duckdb-wasm/dist/duckdb-node-blocking.cjs';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { decode, loadSql } from '../upload/readFile';
import { applyTypes } from './types';
import { profileTable, type Row } from './profile';

const require = createRequire(import.meta.url);

describe('profileTable', () => {
  it('matches hand-calculated numbers for dupes.csv', async () => {
    const wasm = require.resolve('@duckdb/duckdb-wasm/dist/duckdb-eh.wasm');
    const db = await duckdb.createDuckDB(
      {
        mvp: { mainModule: wasm, mainWorker: '' },
        eh: { mainModule: wasm, mainWorker: '' },
      },
      new duckdb.VoidLogger(),
      duckdb.NODE_RUNTIME,
    );
    await db.instantiate(() => {});
    db.registerFileText('d.csv', readFileSync('tests/fixtures/dupes.csv', 'utf8'));
    const connection = db.connect();
    const query = async (sql: string) =>
      connection
        .query(sql)
        .toArray()
        .map((r: { toJSON(): unknown }) => r.toJSON() as Row);
    await query(`CREATE TABLE data AS SELECT * FROM read_csv('d.csv', header = true,
      auto_type_candidates = ['BOOLEAN','BIGINT','DOUBLE','VARCHAR'])`);

    const profile = await profileTable(query);
    const [, city, amount, joined] = profile.columns;

    expect(profile.rows).toBe(4);
    expect(profile.duplicates).toBe(1);
    expect(city!.distinct).toBe(2);
    expect(amount!.nulls).toBe(2);
    expect(amount!.stats.mean).toBe(15);
    expect(joined!.type).toBe('date');
    expect(profile.duplicatesIgnoringId).toBe(0);

    await query(`CREATE OR REPLACE TABLE data AS SELECT * FROM
      (VALUES (0, 'a', -1), (1, 'a', -1), (2, 'b', 5)) t("index", name, score)`);
    const messy = await profileTable(query);
    expect(messy.duplicates).toBe(0);
    expect(messy.duplicatesIgnoringId).toBe(1);
    expect(messy.columns[2]!.excluded).toBe(2);
    expect(messy.columns[2]!.stats.mean).toBe(5);

    const load = async (name: string) => {
      const bytes = readFileSync(`tests/fixtures/${name}.csv`);
      db.registerFileText(name, decode(new Uint8Array(bytes).buffer));
      await query(loadSql(name));
      return profileTable(query);
    };
    for (const [name, rows, cols] of [
      ['clean', 3, 2],
      ['semicolon', 2, 2],
      ['bom_utf8', 2, 2],
      ['quoted_newline', 2, 2],
      ['header_only', 0, 2],
    ] as const) {
      const p = await load(name);
      expect([name, p.rows, p.columns.length]).toEqual([name, rows, cols]);
    }
    expect((await load('bom_utf8')).columns[0]!.name).toBe('name');
    const nulls = await load('nulls');
    const [check] = await query(
      'SELECT count(*)::DOUBLE AS n FROM data WHERE score IS NULL',
    );
    expect(nulls.columns[1]!.nulls).toBe(check!.n);
    expect((await load('mixed_types')).columns[0]!.numberLike).toBe(3);
    expect((await load('dates_ambiguous')).columns[0]!.type).toBe('text');

    await load('dates_ambiguous');
    await query('CREATE OR REPLACE TABLE raw AS SELECT * FROM data');
    await applyTypes(query, { d: 'dmy' });
    expect((await profileTable(query)).columns[0]!.stats.min).toBe('2026-02-01');
    await applyTypes(query, { d: 'mdy' });
    expect((await profileTable(query)).columns[0]!.stats.min).toBe('2026-01-02');
    await expect(applyTypes(query, { d: 'integer' })).rejects.toThrow('2 values');
  }, 30000);
});
