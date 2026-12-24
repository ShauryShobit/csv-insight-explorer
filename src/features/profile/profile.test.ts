import * as duckdb from '@duckdb/duckdb-wasm/dist/duckdb-node-blocking.cjs';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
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
  }, 30000);
});
