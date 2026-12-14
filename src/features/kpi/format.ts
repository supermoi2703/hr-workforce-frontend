import type { useFormatter } from "next-intl";

export function formatKpiHours(minutes: number, format: ReturnType<typeof useFormatter>): string {
  return format.number(minutes / 60, { maximumFractionDigits: 1 });
}
