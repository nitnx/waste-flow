const nf0 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1, minimumFractionDigits: 1 });
const nf2 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 });

/** 1,234 t · 12.4 t · 0.84 t */
export function fmtTonnes(n: number): string {
  const a = Math.abs(n);
  if (a >= 100) return `${nf0.format(n)} t`;
  if (a >= 10) return `${nf1.format(n)} t`;
  return `${nf2.format(n)} t`;
}

export function fmtNumber(n: number): string {
  return nf0.format(n);
}

export function fmtPct(n: number, dp = 1): string {
  return `${(dp === 0 ? nf0 : nf1).format(n)}%`;
}

/** $1.2M · $340k · $950 */
export function fmtUsd(n: number): string {
  const a = Math.abs(n);
  const sign = n < 0 ? '-' : '';
  if (a >= 1_000_000) return `${sign}$${(a / 1_000_000).toFixed(a >= 10_000_000 ? 1 : 2)}M`;
  if (a >= 10_000) return `${sign}$${nf0.format(a / 1000)}k`;
  if (a >= 1_000) return `${sign}$${(a / 1000).toFixed(1)}k`;
  return `${sign}$${nf0.format(a)}`;
}

/** Signed delta with a true minus sign. */
export function fmtSigned(n: number, dp = 0): string {
  const body = new Intl.NumberFormat('en-US', { maximumFractionDigits: dp, minimumFractionDigits: dp }).format(Math.abs(n));
  if (n > 0 && Number(body.replace(/,/g, '')) !== 0) return `+${body}`;
  if (n < 0 && Number(body.replace(/,/g, '')) !== 0) return `−${body}`;
  return body;
}
