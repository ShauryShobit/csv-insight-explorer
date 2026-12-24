/** UTF-8 first; files saved by older Excel are usually Windows-1252. */
export function decode(bytes: ArrayBuffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

// Dates are read as text so that dd/mm and mm/dd are never guessed.
export const loadSql = (name: string) => `CREATE OR REPLACE TABLE data AS
  SELECT * FROM read_csv('${name}', header = true, sample_size = -1,
  auto_type_candidates = ['BOOLEAN','BIGINT','DOUBLE','VARCHAR'])`;
