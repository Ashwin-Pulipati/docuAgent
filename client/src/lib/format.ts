const relativeTime = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
const calendarDate = new Intl.DateTimeFormat("en", { dateStyle: "medium" });
const fullDate = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" });

const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kilobytes = bytes / 1024;
  if (kilobytes < 1024) return `${Math.round(kilobytes)} KB`;
  return `${(kilobytes / 1024).toFixed(1)} MB`;
}

export function formatDate(value: string): string {
  return fullDate.format(new Date(value));
}

export function formatRelative(value: string, now: number = Date.now()): string {
  const date = new Date(value);
  const seconds = Math.round((date.getTime() - now) / 1000);
  const elapsed = Math.abs(seconds);
  if (elapsed < MINUTE) return "just now";
  if (elapsed < HOUR) return relativeTime.format(Math.trunc(seconds / MINUTE), "minute");
  if (elapsed < DAY) return relativeTime.format(Math.trunc(seconds / HOUR), "hour");
  if (elapsed < WEEK) return relativeTime.format(Math.trunc(seconds / DAY), "day");
  return calendarDate.format(date);
}

export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`;
}
