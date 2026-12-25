# CSV Insight Explorer

Analysts spend their first hour on a new dataset doing the same checks: shape, types,
missing values, duplicates, distributions, outliers and relationships. This tool is being
built to do that first pass in the browser, without uploading the file to any server.

## Features

Column profiling, quality findings with evidence queries, charts, correlation, a read-only SQL box, and report and cleaned-CSV export.

## Limits

UTF-8 files. Only yyyy-mm-dd is read as a date. SQL results stop at 1,000 rows. A generated file of 500,000 rows and 3 columns loaded in about 4 seconds in one manual test. Wider files will take longer.

## Run

Needs Node 22.12 or newer.

    npm ci
    npm run dev

## Check

    npm run lint
    npm run typecheck
    npm test
    npm run build
    npm run e2e
