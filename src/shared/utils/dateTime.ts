/**
 * Date helpers shared by the main process and the UI.
 *
 * SQLite's CURRENT_TIMESTAMP stores times in UTC as "YYYY-MM-DD HH:MM:SS" with no zone marker.
 * `new Date()` reads that format as local time, which shifts every time by the UTC offset
 * (3 hours in Jordan). These helpers read and query those values as UTC and show them in local time.
 */

const SQLITE_TIMESTAMP = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}(\.\d+)?$/;

const pad = (n: number) => String(n).padStart(2, '0');

/** Parse a timestamp read from the database. Plain SQLite timestamps are treated as UTC. */
export function parseDbTimestamp(value: string | number | Date): Date {
  if (value instanceof Date) return value;
  if (typeof value === 'string' && SQLITE_TIMESTAMP.test(value)) {
    return new Date(`${value.replace(' ', 'T')}Z`);
  }
  return new Date(value);
}

/** Format a Date the way SQLite's CURRENT_TIMESTAMP does: UTC "YYYY-MM-DD HH:MM:SS". */
export function toDbTimestamp(date: Date): string {
  return (
    `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())} ` +
    `${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())}`
  );
}

/** The local calendar date as "YYYY-MM-DD" (unlike toISOString, which gives the UTC date). */
export function toLocalDateString(date: Date = new Date()): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * The UTC database range covering whole local days, for filtering on created_at.
 * `startDate` and `endDate` are local "YYYY-MM-DD" dates; the end date is included.
 */
export function localDaysToDbRange(startDate: string, endDate: string = startDate): [string, string] {
  const [sy, sm, sd] = startDate.trim().split('-').map(Number);
  const [ey, em, ed] = endDate.trim().split('-').map(Number);
  const start = new Date(sy, sm - 1, sd, 0, 0, 0, 0);
  const end = new Date(ey, em - 1, ed, 23, 59, 59, 0);
  return [toDbTimestamp(start), toDbTimestamp(end)];
}

/** Local time in 12-hour format, e.g. "09:42:14 PM". */
export function formatTime12h(date: Date, withSeconds = true): string {
  const hours = date.getHours();
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  const seconds = withSeconds ? `:${pad(date.getSeconds())}` : '';
  return `${pad(hour12)}:${pad(date.getMinutes())}${seconds} ${hours < 12 ? 'AM' : 'PM'}`;
}

/** A database timestamp as local "YYYY-MM-DD hh:mm AM/PM", for lists and tables. */
export function formatDbDateTime(value: string | number | Date): string {
  const date = parseDbTimestamp(value);
  return `${toLocalDateString(date)} ${formatTime12h(date, false)}`;
}
