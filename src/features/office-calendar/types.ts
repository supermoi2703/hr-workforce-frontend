export const SPECIAL_DAY_KINDS = ["HOLIDAY", "WORKDAY", "EVENT"] as const;

export type SpecialDayKind = (typeof SPECIAL_DAY_KINDS)[number];

export type SpecialDayInput = {
  officeId: string | null;
  day: string;
  kind: SpecialDayKind;
  name: string;
};

export type SpecialDay = SpecialDayInput & { id: string };

export type CalendarOffice = { id: string; name: string; code: string };

export type DayFailure = { day: string; error: unknown };

export type DayBatchResult = { succeeded: string[]; failures: DayFailure[] };
