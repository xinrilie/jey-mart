export function fmtRp(n: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(n);
}

export function fmtTanggal(date: string | Date): string {
  // ponytail: CURRENT_TIMESTAMP is UTC w/o zone; parse as UTC then render in local tz.
  const d = typeof date === 'string' ? new Date(date.endsWith('Z') ? date : date + 'Z') : date;
  return d.toLocaleDateString('id-ID', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}
