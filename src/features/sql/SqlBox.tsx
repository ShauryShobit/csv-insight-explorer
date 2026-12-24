import { sql } from '@codemirror/lang-sql';
import { basicSetup, EditorView } from 'codemirror';
import { useEffect, useMemo, useRef, useState } from 'react';
import { runQuery } from '../../workers/duckdb.worker';
import { quote } from '../charts/data';
import { bars, EChart } from '../charts/EChart';
import type { Profile, Row } from '../profile/profile';
import { limitedSelect } from './guard';

const LIMIT = 1000;

export function SqlBox({ profile }: { profile: Profile }) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView>(null);
  const [rows, setRows] = useState<Row[]>();
  const [error, setError] = useState('');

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
    try {
      setRows(await runQuery(limitedSelect(view.current!.state.doc.toString(), LIMIT)));
    } catch (e) {
      setRows(undefined);
      setError(e instanceof Error ? e.message : String(e));
    }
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
      <div ref={host} className="mt-2 rounded border" />
      <button
        type="button"
        className="mt-2 rounded border px-4 py-1 font-semibold"
        onClick={run}
      >
        Run query
      </button>
      <p role="alert">{error}</p>
      {rows && (
        <p className="text-sm">
          {rows.length} rows shown{rows.length === LIMIT && ' (limit reached)'}
        </p>
      )}
      {chart && <EChart option={chart} label="Chart of the query result" />}
      {headers.length > 0 && (
        <div className="max-h-96 overflow-auto">
          <table className="text-left text-sm">
            <thead>
              <tr>
                {headers.map((h) => (
                  <th key={h} className="border-b p-2">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows!.map((r, i) => (
                <tr key={i} className="border-b">
                  {headers.map((h) => (
                    <td key={h} className="max-w-xs truncate p-2">
                      {r[h] === null ? 'NULL' : String(r[h])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
