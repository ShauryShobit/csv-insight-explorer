import { useState } from 'react';
import { runQuery } from '../../workers/duckdb.worker';
import { quote } from '../charts/data';
import type { Profile } from '../profile/profile';
import { qualityFlags } from '../profile/quality';
import { toCsv, toMarkdown } from './export';

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob(['\uFEFF', text]));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ExportBar({ profile, fileName }: { profile: Profile; fileName: string }) {
  const [dedupe, setDedupe] = useState(false);
  const [trim, setTrim] = useState(false);
  const base = fileName.replace(/\.\w+$/, '');

  const cleaned = async () => {
    const trims = profile.columns
      .filter((c) => c.type === 'text' && c.untidy > 0)
      .map((c) => `trim(${quote(c.name)}) AS ${quote(c.name)}`);
    const keys = profile.columns
      .filter((c) => c.name !== profile.idColumn)
      .map((c) => quote(c.name));
    const replace = trim && trims.length ? `REPLACE (${trims.join(', ')})` : '';
    const unique = dedupe
      ? `QUALIFY row_number() OVER (PARTITION BY ${keys.join(', ')} ORDER BY rowid) = 1`
      : '';
    const rows = await runQuery(`SELECT * ${replace} FROM data ${unique} ORDER BY rowid`);
    download(
      `${base}-cleaned.csv`,
      toCsv(
        profile.columns.map((c) => c.name),
        rows,
      ),
    );
  };

  const button = 'rounded border px-3 py-1';
  return (
    <div className="mt-6 flex flex-wrap items-center gap-3 print:hidden">
      <button
        type="button"
        className={button}
        onClick={() =>
          download(
            `${base}-report.md`,
            toMarkdown(fileName, profile, qualityFlags(profile)),
          )
        }
      >
        Download report
      </button>
      <button type="button" className={button} onClick={() => window.print()}>
        Print or save as PDF
      </button>
      <label>
        <input
          type="checkbox"
          checked={dedupe}
          onChange={(e) => setDedupe(e.target.checked)}
        />{' '}
        Remove duplicate rows
      </label>
      <label>
        <input
          type="checkbox"
          checked={trim}
          onChange={(e) => setTrim(e.target.checked)}
        />{' '}
        Trim spaces
      </label>
      <button type="button" className={button} onClick={() => void cleaned()}>
        Download CSV
      </button>
    </div>
  );
}
