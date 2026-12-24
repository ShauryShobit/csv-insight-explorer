import type { Profile, Row } from '../profile/profile';
import type { Flag } from '../profile/quality';

/** A leading = + - @ can run as a formula in Excel, so such text gets a quote mark. */
export function csvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  let text = String(value);
  if (
    typeof value === 'string' &&
    /^[=+\-@\t\r]/.test(text) &&
    !Number.isFinite(Number(text))
  )
    text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export const toCsv = (headers: string[], rows: Row[]) =>
  [headers.map(csvCell), ...rows.map((r) => headers.map((h) => csvCell(r[h])))]
    .map((line) => line.join(','))
    .join('\r\n');

const safe = (text: string) =>
  text.replaceAll('<', '&lt;').replaceAll('|', '\\|').replace(/\r?\n/g, ' ');

export function toMarkdown(fileName: string, profile: Profile, flags: Flag[]): string {
  return [
    `# Data report: ${safe(fileName)}`,
    `${profile.rows} rows, ${profile.columns.length} columns`,
    '## Findings',
    ...flags.map((f) => `- **${f.severity}:** ${safe(f.text)}`),
    '## Columns',
    [
      '| Name | Type | Missing | Distinct | Statistics |',
      '| --- | --- | --- | --- | --- |',
      ...profile.columns.map((c) => {
        const stats = Object.entries(c.stats).map(([k, v]) => `${k}: ${v}`);
        if (c.excluded) stats.push(`${c.excluded} values of -1 left out`);
        return `| ${safe(c.name)} | ${c.type} | ${c.nulls} | ${c.distinct} | ${safe(stats.join(', '))} |`;
      }),
    ].join('\n'),
  ].join('\n\n');
}

export function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob(['\uFEFF', text]));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
