# Decisions

- DuckDB-WASM over SQLite: real analytical SQL in the browser.
- Distinct counts are exact (`count(DISTINCT)`).
- Dates: only yyyy-mm-dd is treated as a date. Other formats stay text until the user can choose.
- `workers/duckdb.worker.ts` starts the library worker that runs DuckDB.
