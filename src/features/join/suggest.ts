import { quote } from '../charts/data';
import type { Query } from '../profile/profile';

export interface Join {
  from: string;
  column: string;
  to: string;
  key: string;
  match: number;
}

const tidy = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '');

/** A join is suggested only towards a column that is unique, so rows cannot multiply. */
export async function suggestJoins(query: Query, tables: string[]): Promise<Join[]> {
  const columns = [];
  for (const table of tables) {
    for (const info of (await query(`DESCRIBE ${quote(table)}`)).slice(0, 50)) {
      const column = String(info.column_name);
      const type = String(info.column_type);
      if (type !== 'VARCHAR' && type !== 'BIGINT') continue;
      const [row] = await query(
        `SELECT count(${quote(column)})::DOUBLE AS filled,
          count(DISTINCT ${quote(column)})::DOUBLE AS "distinct" FROM ${quote(table)}`,
      );
      const distinct = Number(row!.distinct);
      const unique = distinct > 1 && distinct === Number(row!.filled);
      columns.push({ table, column, type, distinct, unique });
    }
  }
  const joins: Join[] = [];
  for (const key of columns.filter((c) => c.unique)) {
    for (const c of columns) {
      if (c.table === key.table || c.type !== key.type || c.distinct < 2) continue;
      // Number ranges overlap by chance, so numbers also need matching names.
      const named =
        tidy(c.column) === tidy(key.column) ||
        (tidy(key.column) === 'id' &&
          tidy(c.column) === `${tidy(key.table).replace(/s$/, '')}id`);
      if (c.type === 'BIGINT' && !named) continue;
      const [row] = await query(
        `SELECT count(*) FILTER (v IN (SELECT ${quote(key.column)} FROM ${quote(key.table)}))::DOUBLE
          AS found FROM (SELECT DISTINCT ${quote(c.column)} AS v FROM ${quote(c.table)}
          WHERE ${quote(c.column)} IS NOT NULL)`,
      );
      const match = Number(row!.found) / c.distinct;
      if (match >= 0.5) {
        joins.push({
          from: c.table,
          column: c.column,
          to: key.table,
          key: key.column,
          match,
        });
      }
    }
  }
  return joins.sort((a, b) => b.match - a.match).slice(0, 10);
}

export function tableName(fileName: string, taken: string[]): string {
  let base = fileName
    .replace(/\.\w+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_');
  if (!/^[a-z]/.test(base) || ['data', 'raw'].includes(base)) base = `t_${base}`;
  let name = base;
  for (let n = 2; taken.includes(name); n++) name = `${base}_${n}`;
  return name;
}
