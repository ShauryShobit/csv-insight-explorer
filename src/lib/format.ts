const numberFormat = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });

/** One place for number display, so every screen groups digits the same way. */
export function formatNumber(value: number): string {
  return numberFormat.format(value);
}

export function formatPercent(part: number, total: number): string {
  if (!Number.isFinite(part) || !Number.isFinite(total) || total === 0) {
    return '0%';
  }

  const percentage = (part / total) * 100;
  if (percentage > 0 && percentage < 0.01) return '<0.01%';
  if (percentage < 100 && percentage > 99.99) return '>99.99%';

  return `${numberFormat.format(percentage)}%`;
}
