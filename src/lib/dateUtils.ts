export const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export const DAYS_SHORT = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatIsoDate(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

export function todayIso(): string {
  const d = new Date();
  return formatIsoDate(d.getFullYear(), d.getMonth() + 1, d.getDate());
}

export function addDaysIso(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + days);
  return formatIsoDate(d.getFullYear(), d.getMonth() + 1, d.getDate());
}

export function nightsBetween(ci: string, co: string): number {
  if (!ci || !co) return 0;
  const start = new Date(`${ci}T00:00:00`).getTime();
  const end = new Date(`${co}T00:00:00`).getTime();
  return Math.round((end - start) / 86400000);
}

export function isoToDmy(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '')) return iso || '';
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
}

export function parseDmyToIso(dmy: string): string {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(String(dmy || '').trim());
  if (!m) return '';
  const d = Number(m[1]);
  const mo = Number(m[2]);
  const y = Number(m[3]);
  const test = new Date(y, mo - 1, d);
  if (y < 2000 || y > 2100 || test.getFullYear() !== y || test.getMonth() !== mo - 1 || test.getDate() !== d) {
    return '';
  }
  return formatIsoDate(y, mo, d);
}

export function formatTypedDmy(value: string): string {
  const cleaned = String(value).replace(/[^\d/]/g, '');
  if (!cleaned.includes('/')) {
    const digits = cleaned.slice(0, 8);
    if (digits.length > 4) return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
    if (digits.length > 2) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
    return digits;
  }

  const parts = cleaned.split('/');
  const d = (parts[0] || '').slice(0, 2);
  if (parts.length === 2) {
    const rest = parts[1] || '';
    if (rest.length > 2) {
      return `${d}/${rest.slice(0, 2)}/${rest.slice(2, 6)}`;
    }
    return `${d}/${rest}`;
  }

  const m = (parts[1] || '').slice(0, 2);
  const y = parts.slice(2).join('').slice(0, 4);
  return `${d}/${m}/${y}`;
}

export function formatMmk(amount: string | number): string {
  if (amount === '' || amount === null || amount === undefined) return '';
  const num = Number(amount);
  if (Number.isNaN(num)) return String(amount);
  return `${num.toLocaleString('en-US')} MMK`;
}
