import type { Column, Query } from '../profile/profile';

export const quote = (name: string) => `"${name.replaceAll('"', '""')}"`;
export const isNumeric = (c: Column) => c.type === 'integer' || c.type === 'decimal';

// A column's values, with -1 turned into NULL where profiling treated it as "no data".
const value = (c: Column) =>
  c.excluded > 0 ? `nullif(${quote(c.name)}, -1)` : quote(c.name);

export interface Series {
  labels: string[];
  values: number[];
}

export async function chartSeries(query: Query, c: Column): Promise<Series> {
  if (isNumeric(c)) {
    const min = Number(c.stats.min);
    const width = (Number(c.stats.max) - min) / 20 || 1;
    const rows = await query(
      `SELECT least(floor((${value(c)} - (${min})) / ${width}), 19)::INTEGER AS bin,
        count(*)::DOUBLE AS n FROM data WHERE ${value(c)} IS NOT NULL GROUP BY 1 ORDER BY 1`,
    );
    const counts = new Map(rows.map((r) => [Number(r.bin), Number(r.n)]));
    const edge = (i: number) => String(Math.round((min + i * width) * 100) / 100);
    return {
      labels: Array.from({ length: 20 }, (_, i) => `${edge(i)} to ${edge(i + 1)}`),
      values: Array.from({ length: 20 }, (_, i) => counts.get(i) ?? 0),
    };
  }
  if (c.type === 'date') {
    const rows = await query(
      `SELECT substr(${quote(c.name)}, 1, 7) AS month, count(*)::DOUBLE AS n FROM data
       WHERE ${quote(c.name)} IS NOT NULL GROUP BY 1 ORDER BY 1`,
    );
    return {
      labels: rows.map((r) => String(r.month)),
      values: rows.map((r) => Number(r.n)),
    };
  }
  return { labels: c.top.map((t) => t.value), values: c.top.map((t) => t.count) };
}

/** Pearson r for every pair; null where it is undefined (for example a constant column). */
export async function correlations(query: Query, columns: Column[]) {
  const matrix: (number | null)[][] = columns.map(() => columns.map(() => null));
  for (const [i, a] of columns.entries()) {
    for (const [j, b] of columns.entries()) {
      if (j < i) continue;
      const [row] = await query(
        `SELECT corr(${value(a)}, ${value(b)})::DOUBLE AS r FROM data`,
      );
      const r = typeof row?.r === 'number' && Number.isFinite(row.r) ? row.r : null;
      matrix[i]![j] = matrix[j]![i] = r;
    }
  }
  return matrix;
}
