// DuckDB-WASM runs inside its own Web Worker. Both files are bundled with the app (no CDN).
import * as duckdb from '@duckdb/duckdb-wasm';
import workerUrl from '@duckdb/duckdb-wasm/dist/duckdb-browser-eh.worker.js?url';
import wasmUrl from '@duckdb/duckdb-wasm/dist/duckdb-eh.wasm?url';
import { profileTable, type Profile, type Row } from '../features/profile/profile';

let db: duckdb.AsyncDuckDB | undefined;
let connection: duckdb.AsyncDuckDBConnection | undefined;

export async function runQuery(sql: string): Promise<Row[]> {
  if (!connection) throw new Error('Load a file first.');
  return (await connection.query(sql)).toArray().map((r) => r.toJSON() as Row);
}

export async function loadAndProfile(file: File): Promise<Profile> {
  // A fresh database per file, because the lock below cannot be undone.
  await db?.terminate();
  connection = undefined;
  db = new duckdb.AsyncDuckDB(new duckdb.VoidLogger(), new Worker(workerUrl));
  await db.instantiate(wasmUrl);
  await db.registerFileText('input.csv', await file.text());
  connection = await db.connect();
  // Dates are read as text so that dd/mm and mm/dd are never guessed.
  await runQuery(`CREATE TABLE data AS SELECT * FROM read_csv('input.csv',
    header = true, sample_size = -1,
    auto_type_candidates = ['BOOLEAN','BIGINT','DOUBLE','VARCHAR'])`);
  // From here on, queries cannot reach files or the network.
  await runQuery('SET enable_external_access = false');
  return profileTable(runQuery);
}
