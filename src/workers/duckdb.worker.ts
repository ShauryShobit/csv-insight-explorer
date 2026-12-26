// DuckDB-WASM runs inside its own Web Worker. Both files are bundled with the app (no CDN).
import * as duckdb from '@duckdb/duckdb-wasm';
import workerUrl from '@duckdb/duckdb-wasm/dist/duckdb-browser-eh.worker.js?url';
import wasmUrl from '@duckdb/duckdb-wasm/dist/duckdb-eh.wasm?url';
import { suggestJoins, tableName } from '../features/join/suggest';
import { quote } from '../features/charts/data';
import { profileTable, type Row } from '../features/profile/profile';
import { applyTypes, type Overrides, type Target } from '../features/profile/types';
import { decode, loadSql } from '../features/upload/readFile';

let db: duckdb.AsyncDuckDB | undefined;
let connection: duckdb.AsyncDuckDBConnection | undefined;
let files: File[] = [];
let current: File | undefined;
let tables: string[] = [];
let abort: (() => void) | undefined;
// Type changes are remembered per file.
const overrides = new WeakMap<File, Overrides>();

export async function runQuery(sql: string): Promise<Row[]> {
  if (!connection) throw new Error('Load a file first.');
  return (await connection.query(sql)).toArray().map((r) => r.toJSON() as Row);
}

export async function stopDatabase() {
  const old = db;
  db = connection = undefined;
  await old?.terminate();
}

// Fills `raw` and `data` from one file, then keeps a copy under the file's table name.
async function readTable(file: File, index: number) {
  await db!.registerFileText(`${index}.csv`, decode(await file.arrayBuffer()));
  await runQuery(loadSql(`${index}.csv`));
  await runQuery('CREATE OR REPLACE TABLE raw AS SELECT * FROM data');
  await applyTypes(runQuery, overrides.get(file) ?? {});
  await saveNamed(tables[index]!);
}

const saveNamed = (name: string) =>
  runQuery(`CREATE OR REPLACE TABLE ${quote(name)} AS SELECT * FROM data`);

// A fresh database each time, because the lock at the end cannot be undone.
async function open() {
  await stopDatabase();
  const next = new duckdb.AsyncDuckDB(new duckdb.VoidLogger(), new Worker(workerUrl));
  db = next;
  await next.instantiate(wasmUrl);
  connection = await next.connect();
  // The file on screen is read last, so that `data` holds it.
  const active = files.indexOf(current!);
  const order = [...files.keys()].filter((i) => i !== active).concat(active);
  for (const i of order) await readTable(files[i]!, i);
  // From here on, queries cannot reach files or the network.
  await runQuery('SET enable_external_access = false');
}

async function describe() {
  const profile = await profileTable(runQuery);
  return { profile, tables, joins: await suggestJoins(runQuery, tables) };
}

export async function loadFiles(next: File[], active: File) {
  files = next;
  current = active;
  tables = [];
  for (const file of files) tables.push(tableName(file.name, tables));
  await open();
  return describe();
}

export async function changeType(name: string, target: Target) {
  const file = current!;
  const next = { ...overrides.get(file), [name]: target };
  await applyTypes(runQuery, next);
  overrides.set(file, next);
  await saveNamed(tables[files.indexOf(file)]!);
  return describe();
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
  if (current) await open();
  stop?.();
}
