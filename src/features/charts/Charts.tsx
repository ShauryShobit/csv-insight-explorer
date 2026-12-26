import { Section } from '../../lib/Section';
import { useEffect, useMemo, useState } from 'react';
import { runQuery } from '../../workers/duckdb.worker';
import type { Profile } from '../profile/profile';
import { chartSeries, correlations, isNumeric, type Series } from './data';
import { bars, EChart } from './EChart';

export function Charts({ profile }: { profile: Profile }) {
  // Columns that are unique in every row (IDs, free text) make meaningless charts.
  const chartable = useMemo(
    () =>
      profile.columns.filter(
        (c) =>
          c.name !== profile.idColumn && c.top.length > 0 && c.distinct < profile.rows,
      ),
    [profile],
  );
  const numeric = useMemo(() => chartable.filter(isNumeric).slice(0, 20), [chartable]);
  const [name, setName] = useState(chartable[0]?.name ?? '');
  const column = chartable.find((c) => c.name === name);
  const [series, setSeries] = useState<Series>();
  const [matrix, setMatrix] = useState<(number | null)[][]>();

  useEffect(() => {
    let current = true;
    if (column) void chartSeries(runQuery, column).then((s) => current && setSeries(s));
    return () => {
      current = false;
    };
  }, [column]);
  useEffect(() => {
    void correlations(runQuery, numeric).then(setMatrix);
  }, [numeric]);

  const option = useMemo(
    () => series && bars('Rows', series.labels, series.values),
    [series],
  );
  const names = numeric.map((c) => c.name);
  const heat = useMemo(
    () =>
      matrix && {
        grid: { containLabel: true, left: 10, right: 10, top: 10, bottom: 50 },
        xAxis: { type: 'category', data: numeric.map((c) => c.name) },
        yAxis: { type: 'category', data: numeric.map((c) => c.name), inverse: true },
        visualMap: {
          min: -1,
          max: 1,
          orient: 'horizontal',
          left: 'center',
          bottom: 0,
          inRange: { color: ['#e66101', '#f7f7f7', '#5e3c99'] },
        },
        series: [
          {
            type: 'heatmap',
            data: matrix.flatMap((row, i) =>
              row.map((r, j) => [j, i, r === null ? '-' : Number(r.toFixed(2))]),
            ),
            label: { show: true },
          },
        ],
      },
    [matrix, numeric],
  );

  if (!column) return null;
  return (
    <>
      <Section title="Charts">
        <label className="mt-2 block">
          Column{' '}
          <select
            className="border p-1"
            value={name}
            onChange={(e) => setName(e.target.value)}
          >
            {chartable.map((c) => (
              <option key={c.name}>{c.name}</option>
            ))}
          </select>
        </label>
        {option && series && <EChart option={option} label={`Row counts for ${name}`} />}
        <p className="text-sm">
          {column.type === 'text'
            ? 'Ten most common values.'
            : 'Row counts per range or month.'}
          {column.excluded > 0 && ` ${column.excluded} values of -1 are left out.`}
        </p>
      </Section>
      {names.length > 1 && heat && (
        <Section title="Correlation (Pearson r)">
          <EChart option={heat} label={`Correlation between ${names.join(', ')}`} />
          <p className="text-sm">
            Near 1 or -1 means a strong straight-line link. It does not show cause.
          </p>
        </Section>
      )}
    </>
  );
}
