import { sql } from '@codemirror/lang-sql';
import { basicSetup, EditorView } from 'codemirror';
import { useEffect, useMemo, useRef, useState } from 'react';
import { cancelQuery, runCancellable } from '../../workers/duckdb.worker';
import { download, toCsv } from '../export/export';
import { quote } from '../charts/data';
import { bars, EChart } from '../charts/EChart';
import type { Profile, Row } from '../profile/profile';
import { limitedSelect } from './guard';
import { ResultTable } from './ResultTable';

const LIMIT = 1000;

export function SqlBox({ profile }: { profile: Profile }) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView>(null);
  const [rows, setRows] = useState<Row[]>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [lastSql, setLastSql] = useState('');

  useEffect(() => {
    view.current = new EditorView({
      doc: 'SELECT * FROM data LIMIT 10',
      parent: host.current!,
      extensions: [
        basicSetup,
        sql(),
        EditorView.contentAttributes.of({ 'aria-label': 'SQL query' }),
      ],
    });
    return () => view.current?.destroy();
  }, []);

  const first = quote(profile.columns.find((c) => c.type === 'text')?.name ?? '');
  const examples = [
    ['First 10 rows', 'SELECT * FROM data LIMIT 10'],
    ['Row count', 'SELECT count(*) AS total FROM data'],
    ...(first === '""'
      ? []
      : [
          [
            'Count by value',
            `SELECT ${first}, count(*) AS total\nFROM data\nGROUP BY 1\nORDER BY 2 DESC\nLIMIT 10`,
          ],
        ]),
  ];

  const run = async () => {
    setError('');
    setBusy(true);
    const text = view.current!.state.doc.toString();
    try {
      setRows(await runCancellable(limitedSelect(text, LIMIT)));
      setLastSql(text);
    } catch (e) {
      setRows(undefined);
      setError(e instanceof Error ? e.message : String(e));
    }
    setBusy(false);
  };

  const exportAll = async () => {
    const all = await runCancellable(limitedSelect(lastSql, Number.MAX_SAFE_INTEGER));
    if (all[0]) download('query-result.csv', toCsv(Object.keys(all[0]), all));
  };

  const headers = rows?.[0] ? Object.keys(rows[0]) : [];
  const chart = useMemo(() => {
    const [a, b] = rows?.[0] ? Object.keys(rows[0]) : [];
    if (!a || !b || Object.keys(rows![0]!).length !== 2 || rows!.length > 50) return;
    const values = rows!.map((r) => Number(r[b]));
    if (!values.every(Number.isFinite)) return;
    return bars(
      b,
      rows!.map((r) => String(r[a])),
      values,
    );
  }, [rows]);

  return (
    <section className="mt-8">
      <h2 className="text-xl font-bold">SQL</h2>
      <p className="text-sm">
        The table is named <code>data</code>. Columns:{' '}
        {profile.columns.map((c) => `${c.name} (${c.type})`).join(', ')}
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        {examples.map(([label, text]) => (
          <button
            key={label}
            type="button"
            className="rounded border px-2 py-1 text-sm"
            onClick={() =>
              view.current!.dispatch({
                changes: { from: 0, to: view.current!.state.doc.length, insert: text },
              })
            }
          >
            {label}
          </button>
        ))}
      </div>
      <div ref={host} className="mt-2 rounded border bg-white text-black" />
      <button
        type="button"
        className="mt-2 rounded border px-4 py-1 font-semibold"
        onClick={run}
        disabled={busy}
      >
        Run query
      </button>
      {busy && (
        <button
          type="button"
          className="ml-2 rounded border px-3 py-1"
          onClick={() => void cancelQuery()}
        >
          Cancel query
        </button>
      )}
      {rows?.[0] && (
        <button
          type="button"
          className="ml-2 rounded border px-3 py-1"
          onClick={() => void exportAll()}
        >
          Download full result
        </button>
      )}
      <p role="alert">{error}</p>
      {rows && (
        <p className="text-sm">
          {rows.length} rows shown{rows.length === LIMIT && ' (limit reached)'}
        </p>
      )}
      {chart && <EChart option={chart} label="Chart of the query result" />}
      {headers.length > 0 && <ResultTable headers={headers} rows={rows!} />}
    </section>
  );
}
