import { addDays, zonedTimeToUtc } from "../time.js";
import type { RawEvent, StaticSourceConfig } from "../types.js";

function parseDateOnly(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

function parseLocalTime(date: string, time: string, timezone: string): Date {
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  return zonedTimeToUtc({ year, month, day, hour, minute, second: 0 }, timezone);
}

export function loadStaticSource(source: StaticSourceConfig, timezone = "UTC"): RawEvent[] {
  return source.events.map((event) => {
    const endDate = event.endDate ?? event.date;
    const timing = event.startTime && event.endTime
      ? {
          start: parseLocalTime(event.date, event.startTime, timezone),
          end: parseLocalTime(endDate, event.endTime, timezone),
          allDay: false,
        }
      : {
          start: parseDateOnly(event.date),
          end: addDays(parseDateOnly(endDate), 1),
          allDay: true,
        };
    const location = event.location ?? source.defaultLocation;

    return {
      uid: event.uid,
      title: event.title,
      ...(event.description ? { description: event.description } : {}),
      ...(location ? { location } : {}),
      ...(event.url ? { url: event.url } : {}),
      ...timing,
      status: event.status ?? "CONFIRMED",
      ...(event.organizer ? { organizer: event.organizer } : {}),
      categories: event.categories ?? [],
      ...(event.rrule ? { rrule: event.rrule } : {}),
      exdates: [],
      sourceId: source.id,
    };
  });
}
