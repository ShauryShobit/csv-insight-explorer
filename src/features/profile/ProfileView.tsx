import { Section } from '../../lib/Section';
import { formatNumber, formatPercent } from '../../lib/format';
import { useStore } from '../upload/store';
import type { Profile } from './profile';
import { qualityFlags } from './quality';
import { targets, type Target } from './types';

const show = (value: number | string) =>
  typeof value === 'number' ? formatNumber(value) : value;

const short = (text: string) => (text.length > 60 ? `${text.slice(0, 60)}…` : text);

export function ProfileView({ profile }: { profile: Profile }) {
  const { setType, typeError } = useStore();
  return (
    <section className="mt-6">
      <p className="font-semibold">
        {formatNumber(profile.rows)} rows, {formatNumber(profile.columns.length)} columns
      </p>
      <Section title={`Quality findings (${qualityFlags(profile).length})`}>
        <ul className="mt-2 list-disc pl-5">
          {qualityFlags(profile).map((f) => (
            <li key={f.text}>
              <strong>{f.severity}:</strong> {f.text}
              {f.sql && (
                <details className="print:hidden">
                  <summary className="cursor-pointer text-sm">Evidence query</summary>
                  <code className="text-sm break-all">{f.sql}</code>
                </details>
              )}
            </li>
          ))}
        </ul>
      </Section>
      <Section title={`Columns (${profile.columns.length})`}>
        <p role="alert">{typeError}</p>
        <div className="overflow-x-auto">
          <table className="mt-2 w-full text-left text-sm">
            <thead>
              <tr>
                {['Name', 'Type', 'Missing', 'Distinct', 'Statistics', 'Top values'].map(
                  (h) => (
                    <th key={h} className="border-b p-2">
                      {h}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {profile.columns.map((c) => (
                <tr key={c.name} className="border-b align-top">
                  <th scope="row" className="p-2">
                    {c.name}
                  </th>
                  <td className="p-2">
                    <div>{c.type}</div>
                    <select
                      aria-label={`Change type of ${c.name}`}
                      className="rounded border bg-transparent text-xs print:hidden"
                      value=""
                      onChange={(e) => void setType(c.name, e.target.value as Target)}
                    >
                      <option value="" disabled>
                        Change…
                      </option>
                      {Object.entries(targets).map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="p-2">{formatPercent(c.nulls, profile.rows)}</td>
                  <td className="p-2">{formatNumber(c.distinct)}</td>
                  <td className="p-2">
                    {c.excluded > 0 && (
                      <div className="font-semibold">
                        {formatNumber(c.excluded)} × -1 left out
                      </div>
                    )}
                    {Object.entries(c.stats).map(([k, v]) => (
                      <div key={k}>
                        {k}:{' '}
                        {/^(integer)$/.test(c.type) &&
                        /year|founded/i.test(c.name) &&
                        ['min', 'max', 'median', 'q1', 'q3'].includes(k)
                          ? String(v)
                          : show(v)}
                      </div>
                    ))}
                  </td>
                  <td className="p-2">
                    {c.top.slice(0, 3).map((t) => (
                      <div key={t.value}>
                        {short(t.value)} ({formatNumber(t.count)})
                      </div>
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
    </section>
  );
}
