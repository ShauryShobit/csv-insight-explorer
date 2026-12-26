# CSV Insight Explorer

![CI](https://github.com/YOUR-USERNAME/csv-insight-explorer/actions/workflows/ci.yml/badge.svg)

Check a new dataset’s shape, quality and patterns in your browser. There is no server, and your files are not uploaded.

**Live demo:** https://csv-insight-explorer.vercel.app/

## Problem and users

The first hour with a new dataset goes on the same checks: types, missing values, duplicates, outliers and relationships. This tool does that first pass for data analysts, students and small-business owners with spreadsheets.

Every number is computed by SQL or plain code. Findings are fixed sentences around those numbers, with no AI-generated text.

## Features

- Load one or more CSV, TSV or TXT files (UTF-8 or Windows-1252)
- Column types, missing values, distinct counts, statistics, top values and IQR outliers
- Quality findings: duplicates, placeholders, extra spaces, case and type mixing, date gaps
- Evidence queries for column value findings
- Column type override, including a dd/mm or mm/dd chooser
- Histograms, top-value charts and a correlation heatmap
- Read-only SQL with cancel, charting and full-result download
- Join-key suggestions across files
- Markdown report, print to PDF and cleaned CSV
- Light and dark mode, following the system setting

## Stack

| Choice                  | Why                                    |
| ----------------------- | -------------------------------------- |
| React, TypeScript, Vite | Typed UI with a fast build             |
| DuckDB-WASM             | Real analytical SQL inside the browser |
| Apache ECharts          | Bar charts and heatmaps                |
| CodeMirror 6            | Light SQL editor                       |
| TanStack Virtual        | Renders only the visible result rows   |
| Zustand                 | Small state store                      |
| Vitest, Playwright      | Unit and end-to-end tests              |

## Architecture

```mermaid
flowchart LR
  Files --> Decode --> DB[DuckDB-WASM in a Web Worker]
  DB --> Profile --> Findings --> Export
  DB --> Charts
  DB --> SQL[SQL box]
  DB --> Joins[Join suggestions]
```

More in [docs/architecture.md](docs/architecture.md).

## Run it

Needs Node 22.12 or newer.

```
npm ci
npm run dev
```

## Test it

```
npm run lint
npm run typecheck
npm test
npx playwright install chromium
npm run e2e
```

GitHub Actions runs lint, type check, tests, build and end-to-end tests. See [docs/test-plan.md](docs/test-plan.md).

## Measurements

Manual checks, December 2026, before multiple-file support was added.

| Lighthouse | Performance | Accessibility | Best practices | SEO |
| ---------- | ----------- | ------------- | -------------- | --- |
| Desktop    | 100         | 100           | 96             | 90  |
| Mobile     | 90          | 100           | 96             | 90  |

- 500,000 rows and 3 columns loaded in about 4 seconds (one run). Wider files take longer.
- A keyboard-only pass found no problems.

## Key decisions

- Dates in other formats than yyyy-mm-dd stay text until you choose the format.
- `-1` is left out of statistics only when every other value in the column is above zero, and the screen says so.
- A type change is refused if any value would be lost.
- Joins are suggested only towards unique columns.
- CSV export neutralises text that a spreadsheet could run as a formula.
- SQL queries cannot reach files or the network.

## Limitations

- Large-file limit is not established. Files above 50 MB show a warning.
- SQL results on screen stop at 1,000 rows.
- Join suggestions use single columns only.
- Placeholder detection is rule-based and can flag real values.
- Type changes reset when you load a new set of files.
- User testing has not been done yet.

## Next

User testing with 3 to 5 people, then the version 2 ideas: a short context step and optional AI-written explanations of computed facts.

## Licence

[MIT](LICENSE). The files in `tests/fixtures` are small made-up samples.
