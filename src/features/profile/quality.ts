import { formatNumber, formatPercent } from '../../lib/format';
import type { Profile } from './profile';

export interface Flag {
  severity: 'critical' | 'warning' | 'info';
  text: string;
  sql?: string;
}

export function qualityFlags(profile: Profile): Flag[] {
  const { rows, duplicates, columns } = profile;
  const flags: Flag[] = [];
  const add = (severity: Flag['severity'], text: string, sql?: string) =>
    flags.push({ severity, text, sql });
  if (rows === 0) add('critical', 'The file has a header but no data rows.');
  if (duplicates > 0)
    add(
      'warning',
      `${formatNumber(duplicates)} rows are exact copies of an earlier row.`,
    );
  if (profile.duplicatesIgnoringId > duplicates)
    add(
      'warning',
      `${formatNumber(profile.duplicatesIgnoringId)} rows repeat an earlier row when the ID column "${profile.idColumn}" is ignored.`,
    );
  for (const c of columns) {
    const n = `Column "${c.name}"`;
    const col = `"${c.name.replaceAll('"', '""')}"`;
    const where = (test: string) => `SELECT * FROM data WHERE ${test}`;
    if (c.numberLike > 0)
      add(
        'warning',
        `${n} mixes types: ${formatNumber(c.numberLike)} values are numbers and the rest are text.`,
        where(`${col} IS NOT NULL AND try_cast(${col} AS DOUBLE) IS NULL`),
      );
    if (Number(c.stats['largest gap (days)']) > 31)
      add(
        'info',
        `${n} has a gap of ${c.stats['largest gap (days)']} days between dates.`,
      );
    if (c.caseVariants > 0)
      add(
        'warning',
        `${n} has ${formatNumber(c.caseVariants)} values that differ only by upper or lower case.`,
        `SELECT lower(trim(${col})) AS value, count(DISTINCT trim(${col})) AS spellings FROM data GROUP BY 1 HAVING count(DISTINCT trim(${col})) > 1`,
      );
    if (c.nulls > 0)
      add(
        c.nulls / rows >= 0.5 ? 'critical' : 'warning',
        `${n} has ${formatPercent(c.nulls, rows)} missing values (${formatNumber(c.nulls)} of ${formatNumber(rows)} rows).`,
        where(`${col} IS NULL`),
      );
    if (rows > 1 && c.distinct === 1 && c.nulls === 0)
      add('info', `${n} has one value only.`);
    if (rows > 1 && c.distinct === rows && c.type !== 'decimal')
      add('info', `${n} is unique in every row and may be an ID.`);
    if (c.sentinels > 0)
      add(
        'warning',
        `${n} has ${formatNumber(c.sentinels)} possible placeholder values (such as N/A, -1 or Unknown).`,
        where(
          `lower(trim(${col}::VARCHAR)) IN ('n/a','na','null','-1','-1.0','9999','unknown','unknown / non-applicable')`,
        ),
      );
    if (c.untidy > 0)
      add(
        'warning',
        `${n} has ${formatNumber(c.untidy)} values with extra spaces at the start or end.`,
        where(`${col}::VARCHAR <> trim(${col}::VARCHAR)`),
      );
  }
  const order = { critical: 0, warning: 1, info: 2 };
  return flags.sort((a, b) => order[a.severity] - order[b.severity]);
}
