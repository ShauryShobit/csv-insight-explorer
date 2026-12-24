import { formatNumber, formatPercent } from '../../lib/format';
import type { Profile } from './profile';

export interface Flag {
  severity: 'critical' | 'warning' | 'info';
  text: string;
}

export function qualityFlags(profile: Profile): Flag[] {
  const { rows, duplicates, columns } = profile;
  const flags: Flag[] = [];
  const add = (severity: Flag['severity'], text: string) =>
    flags.push({ severity, text });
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
    if (c.nulls > 0)
      add(
        c.nulls / rows >= 0.5 ? 'critical' : 'warning',
        `${n} has ${formatPercent(c.nulls, rows)} missing values (${formatNumber(c.nulls)} of ${formatNumber(rows)} rows).`,
      );
    if (rows > 1 && c.distinct === 1 && c.nulls === 0)
      add('info', `${n} has one value only.`);
    if (rows > 1 && c.distinct === rows && c.type !== 'decimal')
      add('info', `${n} is unique in every row and may be an ID.`);
    if (c.sentinels > 0)
      add(
        'warning',
        `${n} has ${formatNumber(c.sentinels)} possible placeholder values (such as N/A, -1 or Unknown).`,
      );
    if (c.untidy > 0)
      add(
        'warning',
        `${n} has ${formatNumber(c.untidy)} values with extra spaces at the start or end.`,
      );
  }
  const order = { critical: 0, warning: 1, info: 2 };
  return flags.sort((a, b) => order[a.severity] - order[b.severity]);
}
