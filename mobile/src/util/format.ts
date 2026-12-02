/**
 * Date and money formatting.
 *
 * `LocalDate` strings are parsed into a *local* Date rather than via `new Date('2026-08-17')`,
 * which JavaScript reads as UTC midnight and would render as the previous day for anyone west of
 * Greenwich.
 */

const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

export function parseDate(value?: string | null): Date | null {
  if (!value) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return null;
  const [, year, month, day] = match;
  return new Date(Number(year), Number(month) - 1, Number(day));
}

function dayMonthYear(date: Date): string {
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

function dayMonth(date: Date): string {
  return `${date.getDate()} ${MONTHS[date.getMonth()]}`;
}

export function formatDate(value?: string | null): string {
  const date = parseDate(value);
  return date ? dayMonthYear(date) : '—';
}

/** "12 – 19 Mar 2026", collapsing the repeated month and year the way the web app does. */
export function formatDateRange(start?: string | null, end?: string | null): string {
  const from = parseDate(start);
  const to = parseDate(end);

  if (!from && !to) return 'Dates not set';
  if (from && !to) return dayMonthYear(from);
  if (!from && to) return `Until ${dayMonthYear(to)}`;
  if (!from || !to) return 'Dates not set';

  if (from.getTime() === to.getTime()) return dayMonthYear(from);
  if (from.getFullYear() === to.getFullYear() && from.getMonth() === to.getMonth()) {
    return `${from.getDate()} – ${dayMonthYear(to)}`;
  }
  if (from.getFullYear() === to.getFullYear()) {
    return `${dayMonth(from)} – ${dayMonthYear(to)}`;
  }
  return `${dayMonthYear(from)} – ${dayMonthYear(to)}`;
}

/** Countdown label for a trip, mirroring the dashboard cards on the web. */
export function countdownLabel(start?: string | null, end?: string | null): string | null {
  const from = parseDate(start);
  if (!from) return null;
  const to = parseDate(end) ?? from;

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  if (today > to) return 'Completed';
  if (today >= from) return 'In progress';

  const days = Math.round((from.getTime() - today.getTime()) / 86_400_000);
  if (days === 0) return 'Starts today';
  if (days === 1) return 'Tomorrow';
  return `In ${days} days`;
}

/**
 * The backend stores free-form currency codes, including ones `Intl.NumberFormat` rejects, so the
 * code is prefixed rather than looked up.
 */
export function formatMoney(amount?: number | null, currency?: string | null): string {
  const value = Math.round((amount ?? 0) * 100) / 100;
  const text = Number.isInteger(value)
    ? value.toLocaleString('en-US')
    : value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const code = currency?.trim();
  return code ? `${code} ${text}` : text;
}

export function formatSignedMoney(amount: number, currency?: string | null): string {
  return `${amount < 0 ? '-' : '+'}${formatMoney(Math.abs(amount), currency)}`;
}

/** The largest expense or advance amount the backend accepts. */
export const MAX_AMOUNT = 1_000_000_000;

/** Today's calendar date on this device, e.g. `2026-08-17`. `toISOString()` would give UTC's. */
export function todayLocalDate(): string {
  return nowLocalDateTime().slice(0, 10);
}

/** `LocalDateTime` the backend accepts, e.g. `2026-08-17T14:05:00`. */
export function nowLocalDateTime(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` +
    `T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
  );
}
