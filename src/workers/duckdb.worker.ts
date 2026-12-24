// DuckDB-WASM runs inside its own Web Worker. Both files are bundled with the app (no CDN).
import * as duckdb from '@duckdb/duckdb-wasm';
import workerUrl from '@duckdb/duckdb-wasm/dist/duckdb-browser-eh.worker.js?url';
import wasmUrl from '@duckdb/duckdb-wasm/dist/duckdb-eh.wasm?url';
import { profileTable, type Profile, type Row } from '../features/profile/profile';

let ready: Promise<duckdb.AsyncDuckDB> | undefined;

function start() {
  ready ??= (async () => {
    const db = new duckdb.AsyncDuckDB(new duckdb.VoidLogger(), new Worker(workerUrl));
    await db.instantiate(wasmUrl);
    return db;
  })();
  return ready;
}

export async function loadAndProfile(file: File): Promise<Profile> {
  const db = await start();
  await db.registerFileText('input.csv', await file.text());
  const connection = await db.connect();
  const query = async (sql: string): Promise<Row[]> =>
    (await connection.query(sql)).toArray().map((r) => r.toJSON() as Row);
  try {
    // Dates are read as text so that dd/mm and mm/dd are never guessed.
    await query(`CREATE OR REPLACE TABLE data AS SELECT * FROM read_csv('input.csv',
      header = true, sample_size = -1,
      auto_type_candidates = ['BOOLEAN','BIGINT','DOUBLE','VARCHAR'])`);
    return await profileTable(query);
  } finally {
    await connection.close();
  }
}
