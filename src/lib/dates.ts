import {
  addDays, addMonths, addWeeks, differenceInCalendarDays, eachDayOfInterval,
  eachWeekOfInterval, endOfDay, endOfMonth, endOfWeek, format,
  isWeekend, startOfDay, startOfMonth, startOfWeek,
} from "date-fns";

export type Zoom = "Q" | "M" | "W" | "D";

export function rangeForZoom(zoom: Zoom, anchor: Date): { from: Date; to: Date } {
  if (zoom === "D") return { from: startOfDay(anchor), to: endOfDay(anchor) };
  if (zoom === "W") {
    const from = startOfWeek(anchor, { weekStartsOn: 1 });
    return { from, to: endOfWeek(anchor, { weekStartsOn: 1 }) };
  }
  if (zoom === "M") {
    return { from: startOfMonth(anchor), to: endOfMonth(anchor) };
  }
  // Q = 13 weeks from start of anchor week
  const from = startOfWeek(anchor, { weekStartsOn: 1 });
  return { from, to: addDays(from, 13 * 7 - 1) };
}

export function stepAnchor(zoom: Zoom, anchor: Date, dir: 1 | -1): Date {
  switch (zoom) {
    case "D": return addDays(anchor, dir);
    case "W": return addWeeks(anchor, dir);
    case "M": return addMonths(anchor, dir);
    case "Q": return addWeeks(anchor, dir * 13);
  }
}

export function labelForRange(zoom: Zoom, from: Date, to: Date): string {
  if (zoom === "D") return format(from, "EEE d MMM yyyy");
  if (zoom === "W") return `${format(from, "d MMM")} – ${format(to, "d MMM yyyy")}`;
  if (zoom === "M") return format(from, "MMMM yyyy");
  return `${format(from, "d MMM")} – ${format(to, "d MMM yyyy")}`;
}

export function daysInRange(from: Date, to: Date): Date[] {
  return eachDayOfInterval({ start: from, end: to });
}

export function weeksInRange(from: Date, to: Date): Date[] {
  return eachWeekOfInterval({ start: from, end: to }, { weekStartsOn: 1 });
}

export function clampDayIndex(d: Date, from: Date, to: Date): number {
  const i = differenceInCalendarDays(d, from);
  const total = differenceInCalendarDays(to, from) + 1;
  return Math.max(0, Math.min(total - 1, i));
}

export function dayIndex(d: Date, from: Date): number {
  return differenceInCalendarDays(d, from);
}

export { isWeekend, format, addDays, differenceInCalendarDays };
