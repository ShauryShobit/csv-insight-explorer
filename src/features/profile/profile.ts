export type Row = Record<string, unknown>;
export type Query = (sql: string) => Promise<Row[]>;

export interface Column {
  name: string;
  type: 'integer' | 'decimal' | 'date' | 'boolean' | 'text';
  nulls: number;
  distinct: number;
  stats: Record<string, number | string>;
  top: { value: string; count: number }[];
  sentinels: number;
  untidy: number;
}
export interface Profile {
  rows: number;
  duplicates: number;
  columns: Column[];
}

const quote = (name: string) => `"${name.replaceAll('"', '""')}"`;

function typeOf(sqlType: string): Column['type'] {
  if (/INT/.test(sqlType)) return 'integer';
  if (/DOUBLE|FLOAT|DECIMAL/.test(sqlType)) return 'decimal';
  return sqlType === 'BOOLEAN' ? 'boolean' : 'text';
}

/** Every number shown in the UI is computed here, in SQL, from the table `data`. */
export async function profileTable(query: Query): Promise<Profile> {
  const one = async (sql: string) => (await query(sql))[0]!;
  const { rows, uniques } = await one(
    `SELECT (SELECT count(*) FROM data)::DOUBLE AS rows,
            (SELECT count(*) FROM (SELECT DISTINCT * FROM data))::DOUBLE AS uniques`,
  );
  const columns: Column[] = [];
  for (const info of await query('DESCRIBE data')) {
    const name = String(info.column_name);
    const c = quote(name);
    let type = typeOf(String(info.column_type));
    const base = await one(
      `SELECT (count(*) - count(${c}))::DOUBLE AS nulls,
        count(DISTINCT ${c})::DOUBLE AS "distinct",
        count(*) FILTER (lower(trim(${c}::VARCHAR)) IN ('n/a','na','null','-1','9999'))::DOUBLE AS sentinels,
        count(*) FILTER (${c}::VARCHAR <> trim(${c}::VARCHAR))::DOUBLE AS untidy,
        count(${c}) FILTER (regexp_full_match(${c}::VARCHAR, '\\d{4}-\\d{2}-\\d{2}')
          AND try_cast(${c}::VARCHAR AS DATE) IS NOT NULL)::DOUBLE AS isodates,
        count(${c})::DOUBLE AS filled
       FROM data`,
    );
    if (type === 'text' && Number(base.filled) > 0 && base.isodates === base.filled) {
      type = 'date';
    }
    let statsSql = '';
    if (type === 'integer' || type === 'decimal') {
      statsSql = `WITH q AS (SELECT quantile_cont(${c}, 0.25) AS a, quantile_cont(${c}, 0.75) AS b FROM data)
        SELECT min(${c})::DOUBLE AS min, max(${c})::DOUBLE AS max, avg(${c})::DOUBLE AS mean,
          median(${c})::DOUBLE AS median, stddev_samp(${c})::DOUBLE AS std,
          any_value(q.a)::DOUBLE AS q1, any_value(q.b)::DOUBLE AS q3,
          count(*) FILTER (${c} < q.a - 1.5*(q.b-q.a) OR ${c} > q.b + 1.5*(q.b-q.a))::DOUBLE AS outliers,
          count(*) FILTER (${c} = 0)::DOUBLE AS zeros,
          count(*) FILTER (${c} < 0)::DOUBLE AS negatives
        FROM data, q`;
    } else if (type === 'date') {
      statsSql = `SELECT min(${c})::VARCHAR AS min, max(${c})::VARCHAR AS max FROM data`;
    } else if (type === 'text') {
      statsSql = `SELECT min(length(${c}))::DOUBLE AS "min length",
        max(length(${c}))::DOUBLE AS "max length" FROM data`;
    }
    const stats: Column['stats'] = {};
    if (statsSql) {
      for (const [key, value] of Object.entries(await one(statsSql))) {
        if (value !== null) stats[key] = value as number | string;
      }
    }
    const top = await query(
      `SELECT ${c}::VARCHAR AS value, count(*)::DOUBLE AS count FROM data
       WHERE ${c} IS NOT NULL GROUP BY 1 ORDER BY 2 DESC, 1 LIMIT 10`,
    );
    columns.push({
      name,
      type,
      nulls: Number(base.nulls),
      distinct: Number(base.distinct),
      sentinels: Number(base.sentinels),
      untidy: Number(base.untidy),
      stats,
      top: top.map((r) => ({ value: String(r.value), count: Number(r.count) })),
    });
  }
  return { rows: Number(rows), duplicates: Number(rows) - Number(uniques), columns };
}
