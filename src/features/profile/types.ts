import { quote } from '../charts/data';
import type { Query } from './profile';

export const targets = {
  text: 'Text',
  integer: 'Whole number',
  decimal: 'Decimal',
  dmy: 'Date (dd/mm/yyyy)',
  mdy: 'Date (mm/dd/yyyy)',
} as const;
export type Target = keyof typeof targets;
export type Overrides = Record<string, Target>;

function convert(column: string, target: Target): string {
  const text = `trim(${column}::VARCHAR)`;
  if (target === 'text') return `${column}::VARCHAR`;
  if (target === 'decimal') return `try_cast(${text} AS DOUBLE)`;
  // A plain cast would round 3.5 to 4, so fractions are refused.
  if (target === 'integer')
    return `CASE WHEN try_cast(${text} AS DOUBLE) % 1 = 0 THEN try_cast(${text} AS BIGINT) END`;
  const format = target === 'dmy' ? '%d/%m/%Y' : '%m/%d/%Y';
  return `strftime(try_strptime(replace(${text}, '-', '/'), '${format}'), '%Y-%m-%d')`;
}

/** Builds `data` from the untouched `raw` table. Refuses a change that would lose values. */
export async function applyTypes(query: Query, overrides: Overrides): Promise<void> {
  const changes: string[] = [];
  for (const [name, target] of Object.entries(overrides)) {
    const column = quote(name);
    const expression = convert(column, target);
    const [row] = await query(
      `SELECT count(*) FILTER (trim(${column}::VARCHAR) <> '' AND (${expression}) IS NULL)::DOUBLE
       AS bad FROM raw`,
    );
    if (Number(row!.bad) > 0) {
      throw new Error(
        `"${name}" was not changed: ${row!.bad} values cannot be read as ${targets[target]}.`,
      );
    }
    changes.push(`${expression} AS ${column}`);
  }
  const replace = changes.length ? `REPLACE (${changes.join(', ')})` : '';
  await query(`CREATE OR REPLACE TABLE data AS SELECT * ${replace} FROM raw`);
}
