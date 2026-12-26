// DuckDB-WASM runs inside its own Web Worker. Both files are bundled with the app (no CDN).
import * as duckdb from '@duckdb/duckdb-wasm';
import workerUrl from '@duckdb/duckdb-wasm/dist/duckdb-browser-eh.worker.js?url';
import wasmUrl from '@duckdb/duckdb-wasm/dist/duckdb-eh.wasm?url';
import { profileTable, type Profile, type Row } from '../features/profile/profile';
import { applyTypes, type Overrides, type Target } from '../features/profile/types';
import { decode, loadSql } from '../features/upload/readFile';

let db: duckdb.AsyncDuckDB | undefined;
let connection: duckdb.AsyncDuckDBConnection | undefined;
let current: File | undefined;
let abort: (() => void) | undefined;
let overrides: Overrides = {};

export async function runQuery(sql: string): Promise<Row[]> {
  if (!connection) throw new Error('Load a file first.');
  return (await connection.query(sql)).toArray().map((r) => r.toJSON() as Row);
}

export async function stopDatabase() {
  const old = db;
  db = connection = undefined;
  await old?.terminate();
}

// A fresh database each time, because the lock at the end cannot be undone.
async function open(file: File) {
  await stopDatabase();
  const next = new duckdb.AsyncDuckDB(new duckdb.VoidLogger(), new Worker(workerUrl));
  db = next;
  await next.instantiate(wasmUrl);
  await next.registerFileText('input.csv', decode(await file.arrayBuffer()));
  connection = await next.connect();
  await runQuery(loadSql('input.csv'));
  await runQuery('CREATE TABLE raw AS SELECT * FROM data');
  await applyTypes(runQuery, overrides);
  // From here on, queries cannot reach files or the network.
  await runQuery('SET enable_external_access = false');
}

export async function loadAndProfile(file: File): Promise<Profile> {
  current = file;
  overrides = {};
  await open(file);
  return profileTable(runQuery);
}

export async function changeType(name: string, target: Target): Promise<Profile> {
  const next = { ...overrides, [name]: target };
  await applyTypes(runQuery, next);
  overrides = next;
  return profileTable(runQuery);
}

/** A query the person can stop. */
export function runCancellable(sql: string): Promise<Row[]> {
  return new Promise((resolve, reject) => {
    abort = () => reject(new Error('Query cancelled.'));
    runQuery(sql).then(resolve, reject);
  });
}

/** DuckDB cannot be interrupted reliably here, so end its worker and load the file again. */
export async function cancelQuery() {
  const stop = abort;
  abort = undefined;
  if (current) await open(current);
  stop?.();
}
