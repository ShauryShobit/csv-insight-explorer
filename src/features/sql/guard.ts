/** Allows one read query and wraps it so the result is always limited. */
export function limitedSelect(sql: string, limit: number): string {
  const body = sql.trim().replace(/;\s*$/, '');
  if (!/^(select|with)\b/i.test(body) || body.includes(';')) {
    throw new Error(
      'Run a single SELECT (or WITH … SELECT) query, without extra semicolons.',
    );
  }
  return `SELECT * FROM (\n${body}\n) LIMIT ${limit}`;
}
