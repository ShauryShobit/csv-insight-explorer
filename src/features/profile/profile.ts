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
  excluded: number;
  caseVariants: number;
  numberLike: number;
}
export interface Profile {
  rows: number;
  duplicates: number;
  duplicatesIgnoringId: number;
  idColumn?: string;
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
        count(*) FILTER (lower(trim(${c}::VARCHAR)) IN ('n/a','na','null','-1','9999','unknown','unknown / non-applicable'))::DOUBLE AS sentinels,
        count(*) FILTER (${c}::VARCHAR <> trim(${c}::VARCHAR))::DOUBLE AS untidy,
        count(${c}) FILTER (regexp_full_match(${c}::VARCHAR, '\\d{4}-\\d{2}-\\d{2}')
          AND try_cast(${c}::VARCHAR AS DATE) IS NOT NULL)::DOUBLE AS isodates,
        (count(DISTINCT trim(${c}::VARCHAR)) - count(DISTINCT lower(trim(${c}::VARCHAR))))::DOUBLE AS variants,
        count(try_cast(${c}::VARCHAR AS DOUBLE))::DOUBLE AS numberlike,
        count(${c})::DOUBLE AS filled
       FROM data`,
    );
    if (type === 'text' && Number(base.filled) > 0 && base.isodates === base.filled) {
      type = 'date';
    }
    // -1 is a "no data" code only if every other value is above zero.
    let source = 'data';
    let excluded = 0;
    if (type === 'integer' || type === 'decimal') {
      const code = await one(
        `SELECT count(*) FILTER (${c} = -1)::DOUBLE AS n,
          count(*) FILTER (${c} <> -1 AND ${c} <= 0)::DOUBLE AS others FROM data`,
      );
      if (Number(code.n) > 0 && Number(code.others) === 0) {
        excluded = Number(code.n);
        source = `(SELECT ${c} FROM data WHERE ${c} <> -1)`;
      }
    }
    let statsSql = '';
    if (type === 'integer' || type === 'decimal') {
      statsSql = `WITH q AS (SELECT quantile_cont(${c}, 0.25) AS __lo, quantile_cont(${c}, 0.75) AS __hi FROM ${source})
        SELECT min(${c})::DOUBLE AS min, max(${c})::DOUBLE AS max, avg(${c})::DOUBLE AS mean,
          median(${c})::DOUBLE AS median, stddev_samp(${c})::DOUBLE AS std,
          any_value(q.__lo)::DOUBLE AS q1, any_value(q.__hi)::DOUBLE AS q3,
          count(*) FILTER (${c} < q.__lo - 1.5*(q.__hi-q.__lo) OR ${c} > q.__hi + 1.5*(q.__hi-q.__lo))::DOUBLE AS outliers,
          count(*) FILTER (${c} = 0)::DOUBLE AS zeros,
          count(*) FILTER (${c} < 0)::DOUBLE AS negatives
        FROM ${source}, q`;
    } else if (type === 'date') {
      statsSql = `WITH d AS (SELECT DISTINCT ${c}::DATE AS day FROM data WHERE ${c} IS NOT NULL),
        g AS (SELECT day, day - lag(day) OVER (ORDER BY day) AS gap FROM d)
        SELECT min(day)::VARCHAR AS min, max(day)::VARCHAR AS max,
          max(gap)::DOUBLE AS "largest gap (days)" FROM g`;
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
      excluded,
      caseVariants: Number(base.variants),
      // Set only for text columns that are mostly, but not wholly, numbers.
      numberLike:
        type === 'text' &&
        Number(base.numberlike) * 2 >= Number(base.filled) &&
        Number(base.numberlike) < Number(base.filled)
          ? Number(base.numberlike)
          : 0,
      stats,
      top: top.map((r) => ({ value: String(r.value), count: Number(r.count) })),
    });
  }
  const id = columns.find(
    (x) =>
      /^(index|id|column0+|sr\.? ?no\.?)$/i.test(x.name) && x.distinct === Number(rows),
  )?.name;
  let duplicatesIgnoringId = 0;
  if (id && columns.length > 1) {
    const rest = await one(
      `SELECT count(*)::DOUBLE AS n FROM (SELECT DISTINCT * EXCLUDE (${quote(id)}) FROM data)`,
    );
    duplicatesIgnoringId = Number(rows) - Number(rest.n);
  }
  return {
    rows: Number(rows),
    duplicates: Number(rows) - Number(uniques),
    duplicatesIgnoringId,
    idColumn: id,
    columns,
  };
}
