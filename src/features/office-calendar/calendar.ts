import { addDays } from "@/lib/calendar";
import type { CalendarOffice, SpecialDay } from "./types";

function validDate(day: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(day) && !Number.isNaN(Date.parse(day)) && addDays(day, 0) === day;
}

export function daysInRange(from: string, to: string): string[] {
  if (!validDate(from) || !validDate(to) || from > to) return [];

  const days = [from];
  for (let day = from; day < to;) {
    day = addDays(day, 1);
    days.push(day);
  }
  return days;
}

export function occasionDays(days: readonly SpecialDay[], selected: SpecialDay) {
  return days.filter((day) => day.name === selected.name && day.officeId === selected.officeId)
    .sort((a, b) => a.day.localeCompare(b.day));
}

export function manageableScopes(
  canManage: boolean,
  companyWide: boolean,
  ownOfficeId: string | null,
  offices: readonly CalendarOffice[],
): (string | null)[] {
  if (!canManage) return [];
  if (companyWide) return [null, ...offices.map((office) => office.id)];
  return ownOfficeId ? [ownOfficeId] : [];
}
