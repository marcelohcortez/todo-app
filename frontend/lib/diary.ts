// Pure date and export helpers for the Diary. Dates are "YYYY-MM-DD" and times "HH:mm", with no time zone,
// except for events, which remember the zone they were entered in for exports.
import type { ScheduledEvent } from "./types";

export const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const pad = (n: number) => String(n).padStart(2, "0");

/** The calendar date of a Date as the user's device sees it. */
export function toIsoDate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function parseIsoDate(iso: string): Date {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function addDays(iso: string, days: number): string {
  const date = parseIsoDate(iso);
  date.setDate(date.getDate() + days);
  return toIsoDate(date);
}

/** The same day some months away, moved back to the month's last day when it is shorter. */
export function addMonths(iso: string, months: number): string {
  const date = parseIsoDate(iso);
  const first = new Date(date.getFullYear(), date.getMonth() + months, 1);
  const lastDay = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  return toIsoDate(new Date(first.getFullYear(), first.getMonth(), Math.min(date.getDate(), lastDay)));
}

/** The weeks (Sunday first) that show the month of `iso`, including the days around it. */
export function monthWeeks(iso: string): string[][] {
  const date = parseIsoDate(iso);
  const first = new Date(date.getFullYear(), date.getMonth(), 1);
  const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  const start = addDays(toIsoDate(first), -first.getDay());
  const weekCount = Math.ceil((first.getDay() + lastDay) / 7);
  return Array.from({ length: weekCount }, (_, week) => Array.from({ length: 7 }, (_, day) => addDays(start, week * 7 + day)));
}

/** "Saturday, December 12, 2026" */
export function longDate(iso: string): string {
  return parseIsoDate(iso).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });
}

export function deviceTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}

// ---- export ----

function endOf(event: ScheduledEvent): { date: string; time: string } {
  if (event.endTime) return { date: event.date, time: event.endTime };
  const hour = Number(event.time.slice(0, 2)) + 1;
  return { date: hour === 24 ? addDays(event.date, 1) : event.date, time: `${pad(hour % 24)}${event.time.slice(2)}` };
}

/** How far a zone's clock is ahead of UTC at a given moment, in milliseconds. */
function zoneOffset(timeZone: string, moment: number): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  }).formatToParts(moment);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second")) - moment;
}

const compactUtc = (moment: number) => new Date(moment).toISOString().replace(/[-:]|\.\d{3}/g, "");

/** A wall-clock time in a zone, written as iCalendar UTC ("20261214T080000Z"). */
export function toUtcStamp(date: string, time: string, timeZone: string): string {
  const wall = Date.parse(`${date}T${time}:00Z`);
  // The second pass corrects the hours around a daylight saving change.
  const guess = wall - zoneOffset(timeZone, wall);
  return compactUtc(wall - zoneOffset(timeZone, guess));
}

const description = (event: ScheduledEvent) =>
  [event.comments, `Category: ${event.category}`, event.mapsLink ? `Maps: ${event.mapsLink}` : ""].filter(Boolean).join("\n\n");

const escapeIcs = (value: string) =>
  value.replace(/\\/g, "\\\\").replace(/\r\n|\r|\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");

/** Splits lines longer than 75 bytes, as the iCalendar format requires, without cutting a character in half. */
function fold(line: string): string {
  const encoder = new TextEncoder();
  let out = "";
  let bytes = 0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    if (bytes + size > 75) {
      out += "\r\n ";
      bytes = 1;
    }
    out += char;
    bytes += size;
  }
  return out;
}

export function buildIcs(events: ScheduledEvent[], now = Date.now()): string {
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//KeepTrack//Diary//EN", "CALSCALE:GREGORIAN"];
  for (const event of events) {
    const end = endOf(event);
    lines.push(
      "BEGIN:VEVENT",
      `UID:${event.id}@keeptrack`,
      `DTSTAMP:${compactUtc(now)}`,
      `DTSTART:${toUtcStamp(event.date, event.time, event.timeZone)}`,
      `DTEND:${toUtcStamp(end.date, end.time, event.timeZone)}`,
      `SUMMARY:${escapeIcs(event.title)}`,
      `CATEGORIES:${escapeIcs(event.category)}`,
      `DESCRIPTION:${escapeIcs(description(event))}`,
      ...(event.mapsLink ? [`LOCATION:${escapeIcs(event.mapsLink)}`] : []),
      "END:VEVENT"
    );
  }
  lines.push("END:VCALENDAR");
  return `${lines.map(fold).join("\r\n")}\r\n`;
}

export function downloadIcs(events: ScheduledEvent[], filename: string): void {
  const url = URL.createObjectURL(new Blob([buildIcs(events)], { type: "text/calendar;charset=utf-8" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
