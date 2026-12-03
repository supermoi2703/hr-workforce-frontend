import type { PayrollAction, PayrollPeriodStatus, PeriodDetail, PeriodRow, StatusLogEntry } from "./types";

/** Thứ tự 6 trạng thái của một kỳ lương, dùng cho stepper. */
export const PAYROLL_STEPS: PayrollPeriodStatus[] = ["OPEN", "LOCKED", "CALCULATED", "APPROVED", "PUBLISHED", "CLOSED"];

const KNOWN_ACTIONS: PayrollAction[] = ["LOCK", "CALCULATE", "SUBMIT", "PUBLISH", "REVOKE_APPROVAL", "CLOSE"];

export function stepIndex(status: PayrollPeriodStatus): number {
  return PAYROLL_STEPS.indexOf(status);
}

export type StepState = "done" | "current" | "upcoming";

export function stepState(step: PayrollPeriodStatus, current: PayrollPeriodStatus): StepState {
  const diff = stepIndex(step) - stepIndex(current);
  return diff < 0 ? "done" : diff === 0 ? "current" : "upcoming";
}

/** Chỉ giữ các action FE biết, theo thứ tự backend trả về. */
export function knownActions(nextActions: string[] | undefined): PayrollAction[] {
  return (nextActions ?? []).filter((action): action is PayrollAction => KNOWN_ACTIONS.includes(action as PayrollAction));
}

/** Ai/lúc nào đã đưa kỳ vào từng bước (null nếu chưa tới hoặc backend không ghi). */
export function stepStamp(period: PeriodDetail, step: PayrollPeriodStatus): { at: string; by: string | null; byName: string | null } | null {
  const pairs: Record<PayrollPeriodStatus, [string | null, string | null, string | null | undefined]> = {
    OPEN: [null, null, null],
    LOCKED: [period.lockedAt, period.lockedBy, period.lockedByName],
    CALCULATED: [period.calculatedAt, period.calculatedBy, period.calculatedByName],
    APPROVED: [period.approvedAt, period.approvedBy, period.approvedByName],
    PUBLISHED: [period.publishedAt, period.publishedBy, period.publishedByName],
    CLOSED: [period.closedAt, period.closedBy, period.closedByName],
  };
  const [at, by, byName] = pairs[step];
  return at ? { at, by, byName: byName ?? null } : null;
}

export const MIN_REVOKE_REASON = 10;

export function isValidRevokeReason(reason: string): boolean {
  return reason.trim().length >= MIN_REVOKE_REASON;
}

/** Nhật ký mới nhất lên đầu. */
export function sortedLog(log: StatusLogEntry[]): StatusLogEntry[] {
  return [...log].sort((a, b) => b.at.localeCompare(a.at));
}

/** "yyyy-MM" hợp lệ (tháng 01..12). */
export function isValidMonth(value: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

/** Tháng của kỳ mới nhất đã phát hành (PUBLISHED, CLOSED): chỉ kỳ đó mới có thắc mắc. Không có thì null. */
export function latestPublished(rows: PeriodRow[] | undefined): string | null {
  const published = (rows ?? []).filter((row) => row.status === "PUBLISHED" || row.status === "CLOSED");
  return published.reduce<string | null>((latest, row) => (latest === null || row.month > latest ? row.month : latest), null);
}
