import { Section } from '../../lib/Section';
import { formatPercent } from '../../lib/format';
import { useStore } from '../upload/store';
import { quote } from '../charts/data';

export function FileBar() {
  const { files, tables, joins, fileName, load, show } = useStore();
  return (
    <section className="mt-4 print:hidden">
      <div className="flex flex-wrap items-center gap-2">
        {files.map((f, i) => (
          <button
            key={tables[i]}
            type="button"
            aria-pressed={f.name === fileName}
            className="rounded border px-3 py-1 aria-pressed:font-bold"
            onClick={() => void show(i)}
          >
            {f.name}
          </button>
        ))}
        <label className="cursor-pointer rounded border border-dashed px-3 py-1 focus-within:ring-2">
          Add files
          <input
            type="file"
            multiple
            accept=".csv,.tsv,.txt"
            className="sr-only"
            onChange={(e) => {
              void load([...(e.target.files ?? [])], true);
              e.target.value = '';
            }}
          />
        </label>
      </div>
      {files.length > 1 && (
        <>
          <p className="mt-2 text-sm">Tables for the SQL box: {tables.join(', ')}</p>
          <Section title={`Possible joins (${joins.length})`}>
            {joins.length === 0 && (
              <p className="text-sm">No likely join key was found.</p>
            )}
            <ul className="list-disc pl-5">
              {joins.map((j) => (
                <li key={`${j.from}.${j.column}.${j.to}.${j.key}`}>
                  {j.from}.{j.column} → {j.to}.{j.key}: {formatPercent(j.match, 1)} of
                  distinct values match
                  <code className="block text-sm break-all">
                    SELECT * FROM {quote(j.from)} AS a LEFT JOIN {quote(j.to)} AS b ON a.
                    {quote(j.column)} = b.{quote(j.key)}
                  </code>
                </li>
              ))}
            </ul>
          </Section>
        </>
      )}
    </section>
  );
}
