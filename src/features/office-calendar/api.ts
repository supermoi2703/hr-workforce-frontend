import { http } from "@/lib/api/http-client";
import type { DayBatchResult, SpecialDay, SpecialDayInput } from "./types";

const PATH = "/api/calendar/special-days";

export function listSpecialDays(year: string, officeId: string | null) {
  return http.get<SpecialDay[]>(PATH, {
    query: { from: `${year}-01-01`, to: `${year}-12-31`, officeId: officeId ?? undefined },
  });
}

async function runDays<T extends { day: string }>(
  days: readonly T[],
  action: (day: T) => Promise<unknown>,
): Promise<DayBatchResult> {
  const result: DayBatchResult = { succeeded: [], failures: [] };
  for (const entry of days) {
    try {
      await action(entry);
      result.succeeded.push(entry.day);
    } catch (error) {
      result.failures.push({ day: entry.day, error });
    }
  }
  return result;
}

export function createSpecialDays(input: Omit<SpecialDayInput, "day"> & { days: string[] }) {
  const { days, ...fields } = input;
  return runDays(days.map((day) => ({ ...fields, day })), (entry) => http.post<SpecialDay>(PATH, entry));
}

export function deleteSpecialDays(days: SpecialDay[]) {
  return runDays(days, ({ id }) => http.delete<void>(`${PATH}/${encodeURIComponent(id)}`));
}
