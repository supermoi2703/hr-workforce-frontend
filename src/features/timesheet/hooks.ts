"use client";

import { useCallback } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations, type Messages } from "next-intl";
import { isApiError, type ApiError } from "@/lib/api/errors";
import { useErrorMessage } from "@/lib/api/use-error-message";
import {
  adjustTimesheetDay,
  approve,
  cancelAttendanceIncident,
  cancelExplanation,
  cancelLeave,
  cancelRemoteWork,
  closePeriodOffice,
  decideMissingOutBatch,
  createAttendanceIncident,
  getAttendanceIncidents,
  getAttendanceOffices,
  getOwnAttendanceOffice,
  getLockCheck,
  getMyConfirmation,
  getPeriodConfirmations,
  getMyBalance,
  getMyRemoteUsage,
  getMySchedule,
  getTeamTimesheet,
  getTimesheet,
  getTimesheetHistory,
  hrDecideExplanation,
  listHrExplanations,
  listInbox,
  listLateChanges,
  listMyExplanations,
  listPendingDecisions,
  handleDispute,
  listPeriodOffices,
  listTimesheetPeriods,
  lockTimesheetPeriod,
  respondTimesheet,
  submitExplanation,
  listLeaveTypes,
  listMyLeave,
  listMyRemoteWork,
  listMyShiftChanges,
  previewLeave,
  previewRemoteWork,
  reject,
  reopenPeriodOffice,
  submitLeave,
  submitRemoteWork,
  submitShiftChange,
  withdrawLeave,
  withdrawRemoteWork,
  withdrawShiftChange,
} from "./api";
import type { ApprovalSummary, BatchItemResult, ConfirmationKind, DecisionBody, ExplanationBody, LeaveDraft, RemoteWorkDraft, TimeApprovalType } from "./types";

/** Loại yêu cầu duyệt của cụm công & phép, hiện ở tab "Cần tôi duyệt". */
export const TIME_APPROVAL_TYPES: TimeApprovalType[] = ["LEAVE", "LEAVE_CANCEL", "WFH", "WFH_CANCEL", "SHIFT_CHANGE", "OVERTIME"];

export type TimeApproval = ApprovalSummary & { type: TimeApprovalType };

export const timesheetKeys = {
  all: ["timesheet"] as const,
  days: (from: string, to: string) => ["timesheet", "days", from, to] as const,
  employeeDays: (employeeId: string, from: string, to: string) => ["timesheet", "employee-days", employeeId, from, to] as const,
  team: (from: string, to: string, officeId?: string) => ["timesheet", "team", from, to, officeId] as const,
  offices: ["timesheet", "offices"] as const,
  ownOffice: (employeeId?: string | null) => ["timesheet", "own-office", employeeId] as const,
  history: (employeeId: string, date: string) => ["timesheet", "history", employeeId, date] as const,
  incidents: (month: string, officeId?: string) => ["timesheet", "incidents", month, officeId] as const,
  schedule: ["timesheet", "schedule"] as const,
  shiftChanges: ["timesheet", "shift-changes"] as const,
  leaveTypes: ["timesheet", "leave-types"] as const,
  balance: ["timesheet", "balance"] as const,
  myLeave: ["timesheet", "my-leave"] as const,
  preview: (draft: LeaveDraft) => ["timesheet", "leave-preview", draft] as const,
  myRemote: ["timesheet", "my-remote"] as const,
  remoteUsage: ["timesheet", "remote-usage"] as const,
  remotePreview: (draft: RemoteWorkDraft | null) => ["timesheet", "remote-preview", draft] as const,
  inbox: ["timesheet", "inbox"] as const,
  myExplanations: ["timesheet", "my-explanations"] as const,
  hrExplanations: ["timesheet", "hr-explanations"] as const,
  pending: (from: string, to: string) => ["timesheet", "pending-decisions", from, to] as const,
  periods: (year: number) => ["timesheet", "periods", year] as const,
  periodOffices: (month: string) => ["timesheet", "period-offices", month] as const,
  lockCheck: (month: string) => ["timesheet", "lock-check", month] as const,
  lateChanges: (month: string) => ["timesheet", "late-changes", month] as const,
  myConfirmation: (month: string) => ["timesheet", "my-confirmation", month] as const,
  periodConfirmations: (month: string, officeId?: string) => ["timesheet", "period-confirmations", month, officeId] as const,
};

export function useMyTimesheet(from: string, to: string) {
  return useQuery({
    queryKey: timesheetKeys.days(from, to),
    queryFn: () => getTimesheet(from, to),
    placeholderData: keepPreviousData,
  });
}

/** Bảng công của một nhân viên trong phạm vi của HR. */
export function useEmployeeTimesheet(employeeId: string, from: string, to: string) {
  return useQuery({
    queryKey: timesheetKeys.employeeDays(employeeId, from, to),
    queryFn: () => getTimesheet(from, to, employeeId),
  });
}

export function useTeamTimesheet(from: string, to: string, enabled: boolean, officeId?: string) {
  return useQuery({
    queryKey: timesheetKeys.team(from, to, officeId),
    queryFn: () => getTeamTimesheet(from, to, officeId),
    enabled,
  });
}

export function useAttendanceOffices(enabled = true) {
  return useQuery({ queryKey: timesheetKeys.offices, queryFn: getAttendanceOffices, enabled });
}

export function useOwnAttendanceOffice(employeeId: string | null | undefined, enabled: boolean) {
  return useQuery({
    queryKey: timesheetKeys.ownOffice(employeeId),
    queryFn: getOwnAttendanceOffice,
    enabled,
  });
}

export function useTimesheetHistory(employeeId: string, date: string) {
  return useQuery({
    queryKey: timesheetKeys.history(employeeId, date),
    queryFn: () => getTimesheetHistory(employeeId, date),
  });
}

export function useAttendanceIncidents(month: string, officeId: string) {
  return useQuery({
    queryKey: timesheetKeys.incidents(month, officeId || undefined),
    queryFn: () => getAttendanceIncidents(month, officeId || undefined),
    enabled: !!month,
  });
}

export function useAdjustTimesheetDay(onStaleDay: (error: ApiError) => Promise<void>) {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: adjustTimesheetDay,
    onSuccess: invalidate,
    onError: async (error) => {
      if (isApiError(error) && (error.code === "ADJUSTMENT_CONFLICT" || error.code === "PERIOD_LOCKED")) {
        await onStaleDay(error);
      }
    },
  });
}

export function useCreateAttendanceIncident() {
  const invalidate = useInvalidateAll();
  return useMutation({ mutationFn: createAttendanceIncident, onSuccess: invalidate });
}

export function useCancelAttendanceIncident() {
  const invalidate = useInvalidateAll();
  return useMutation({ mutationFn: cancelAttendanceIncident, onSuccess: invalidate });
}

export function useMySchedule() {
  return useQuery({ queryKey: timesheetKeys.schedule, queryFn: getMySchedule });
}

export function useMyShiftChanges() {
  return useQuery({ queryKey: timesheetKeys.shiftChanges, queryFn: listMyShiftChanges });
}

export function useLeaveTypes() {
  return useQuery({ queryKey: timesheetKeys.leaveTypes, queryFn: listLeaveTypes, staleTime: 60 * 60 * 1000 });
}

export function useMyBalance() {
  return useQuery({ queryKey: timesheetKeys.balance, queryFn: getMyBalance });
}

export function useMyLeave() {
  return useQuery({ queryKey: timesheetKeys.myLeave, queryFn: listMyLeave });
}

/** Xem trước đơn mỗi khi đổi loại / ngày / buổi (backend tính số ngày thực, số dư, cảnh báo gấp). */
export function useLeavePreview(draft: LeaveDraft | null) {
  return useQuery({
    queryKey: timesheetKeys.preview(draft ?? { leaveType: "ANNUAL", startDate: "", endDate: "", part: "FULL_DAY" }),
    queryFn: () => previewLeave(draft!),
    enabled: !!draft,
    placeholderData: keepPreviousData,
    staleTime: 0,
  });
}

export function useMyRemoteWork() {
  return useQuery({ queryKey: timesheetKeys.myRemote, queryFn: listMyRemoteWork });
}

export function useRemoteUsage() {
  return useQuery({ queryKey: timesheetKeys.remoteUsage, queryFn: getMyRemoteUsage });
}

/** Xem trước đơn WFH mỗi khi đổi ngày / buổi / lý do (backend kiểm tra đối tượng, hạn gửi, giới hạn, trùng đơn). */
export function useRemoteWorkPreview(draft: RemoteWorkDraft | null) {
  return useQuery({
    queryKey: timesheetKeys.remotePreview(draft),
    queryFn: () => previewRemoteWork(draft!),
    enabled: !!draft,
    placeholderData: keepPreviousData,
    staleTime: 0,
  });
}

/** Hộp việc của tôi, chỉ giữ yêu cầu công & phép. */
export function useTimeInbox() {
  return useQuery({
    queryKey: timesheetKeys.inbox,
    queryFn: listInbox,
    select: (page) =>
      page.content.filter((item): item is TimeApproval => (TIME_APPROVAL_TYPES as string[]).includes(item.type)),
  });
}

export function useMyExplanations() {
  return useQuery({ queryKey: timesheetKeys.myExplanations, queryFn: listMyExplanations });
}

export function useHrExplanations() {
  return useQuery({ queryKey: timesheetKeys.hrExplanations, queryFn: listHrExplanations });
}

/** Ngày thiếu giờ ra chờ HR quyết, lọc theo khoảng ngày (không có phân trang ở backend). */
export function usePendingDecisions(from: string, to: string) {
  return useQuery({
    queryKey: timesheetKeys.pending(from, to),
    queryFn: () => listPendingDecisions(from, to),
    placeholderData: keepPreviousData,
  });
}

export function useTimesheetPeriods(year: number, enabled = true) {
  return useQuery({ queryKey: timesheetKeys.periods(year), queryFn: () => listTimesheetPeriods(year), enabled });
}

export function useMyConfirmation(month: string) {
  return useQuery({ queryKey: timesheetKeys.myConfirmation(month), queryFn: () => getMyConfirmation(month) });
}

export function usePeriodConfirmations(month: string, officeId?: string) {
  return useQuery({
    queryKey: timesheetKeys.periodConfirmations(month, officeId),
    queryFn: () => getPeriodConfirmations(month, officeId),
    placeholderData: keepPreviousData,
  });
}

export function useLockCheck(month: string | null) {
  return useQuery({
    queryKey: timesheetKeys.lockCheck(month ?? ""),
    queryFn: () => getLockCheck(month!),
    enabled: !!month,
    staleTime: 0,
  });
}

export function usePeriodOffices(month: string, enabled: boolean) {
  return useQuery({
    queryKey: timesheetKeys.periodOffices(month),
    queryFn: () => listPeriodOffices(month),
    enabled,
    staleTime: 0,
  });
}

export function useLateChanges(month: string | null, enabled: boolean) {
  return useQuery({
    queryKey: timesheetKeys.lateChanges(month ?? ""),
    queryFn: () => listLateChanges(month!),
    enabled: !!month && enabled,
  });
}

// Đơn từ thay đổi số dư, bảng công và hộp việc: làm mới cả cụm sau mỗi thao tác.
function useInvalidateAll() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: timesheetKeys.all });
}

export function useSubmitShiftChange() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: ({ startTime, reason }: { startTime: string | null; reason: string }) => submitShiftChange(startTime, reason),
    onSuccess: invalidate,
  });
}

export function useWithdrawShiftChange() {
  const invalidate = useInvalidateAll();
  return useMutation({ mutationFn: withdrawShiftChange, onSuccess: invalidate });
}

export function useSubmitLeave() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: ({ draft, reason }: { draft: LeaveDraft; reason: string }) => submitLeave(draft, reason),
    onSuccess: invalidate,
  });
}

export function useWithdrawLeave() {
  const invalidate = useInvalidateAll();
  return useMutation({ mutationFn: withdrawLeave, onSuccess: invalidate });
}

export function useCancelLeave() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => cancelLeave(id, reason),
    onSuccess: invalidate,
  });
}

export function useSubmitRemoteWork() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: ({ draft, detail }: { draft: RemoteWorkDraft; detail: string }) => submitRemoteWork(draft, detail),
    onSuccess: invalidate,
  });
}

export function useWithdrawRemoteWork() {
  const invalidate = useInvalidateAll();
  return useMutation({ mutationFn: withdrawRemoteWork, onSuccess: invalidate });
}

export function useCancelRemoteWork() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => cancelRemoteWork(id, reason),
    onSuccess: invalidate,
  });
}

export function useSubmitExplanation() {
  const invalidate = useInvalidateAll();
  return useMutation({ mutationFn: (body: ExplanationBody) => submitExplanation(body), onSuccess: invalidate });
}

export function useCancelExplanation() {
  const invalidate = useInvalidateAll();
  return useMutation({ mutationFn: cancelExplanation, onSuccess: invalidate });
}

export function useHrDecideExplanation() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: ({ id, approved, reason }: { id: string; approved: boolean; reason: string }) =>
      hrDecideExplanation(id, approved, reason),
    onSuccess: invalidate,
  });
}

// Server nhận tối đa 100 ngày một lần, nhiều hơn thì gửi lần lượt. Lỗi cũng tải lại vì các lần trước đã lưu.
export function useDecideMissingOutBatch() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: async (items: DecisionBody[]) => {
      const results: BatchItemResult[] = [];
      for (let start = 0; start < items.length; start += 100) {
        results.push(...await decideMissingOutBatch(items.slice(start, start + 100)));
      }
      return results;
    },
    onSettled: invalidate,
  });
}

// Lỗi cũng tải lại: kỳ có thể vừa bị chốt, hoặc người khác vừa xử lý thắc mắc.
export function useRespondTimesheet(month: string) {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: ({ kind, note }: { kind: ConfirmationKind; note?: string }) => respondTimesheet(month, kind, note),
    onSettled: invalidate,
  });
}

export function useHandleDispute() {
  const invalidate = useInvalidateAll();
  return useMutation({ mutationFn: ({ id, note }: { id: string; note: string }) => handleDispute(id, note), onSettled: invalidate });
}

export function useLockPeriod() {
  const invalidate = useInvalidateAll();
  return useMutation({ mutationFn: lockTimesheetPeriod, onSettled: invalidate });
}

export function useClosePeriodOffice() {
  const invalidate = useInvalidateAll();
  return useMutation({ mutationFn: closePeriodOffice, onSettled: invalidate });
}

export function useReopenPeriodOffice() {
  const invalidate = useInvalidateAll();
  return useMutation({ mutationFn: reopenPeriodOffice, onSettled: invalidate });
}

export function useDecide() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: ({ id, approved, comment }: { id: string; approved: boolean; comment: string }) =>
      approved ? approve(id, comment) : reject(id, comment),
    onSuccess: invalidate,
  });
}

type TimesheetErrorKey = keyof Messages["Timesheet"]["errors"];

// Mã lỗi riêng của giờ làm / nghỉ phép / duyệt (backend ErrorCode) → key trong messages Timesheet.errors.
const ERROR_KEYS: Record<string, TimesheetErrorKey> = {
  SHIFT_START_OUT_OF_RANGE: "shiftStartOutOfRange",
  SHIFT_UNCHANGED: "shiftUnchanged",
  SHIFT_REQUEST_PENDING: "shiftRequestPending",
  SHIFT_CHANGE_LIMIT_REACHED: "shiftChangeLimit",
  LEAVE_TYPE_NOT_FOUND: "leaveTypeNotFound",
  LEAVE_INVALID_RANGE: "leaveInvalidRange",
  LEAVE_IN_PAST: "leaveInPast",
  LEAVE_NO_WORKING_DAY: "leaveNoWorkingDay",
  LEAVE_TYPE_MAX_DAYS: "leaveTypeMaxDays",
  LEAVE_OVERLAP: "leaveOverlap",
  LEAVE_INSUFFICIENT_BALANCE: "leaveInsufficientBalance",
  LEAVE_NOT_CANCELLABLE: "leaveNotCancellable",
  REMOTE_NOT_ELIGIBLE: "remoteNotEligible",
  REMOTE_IN_PAST: "remoteInPast",
  REMOTE_NO_WORKING_DAY: "remoteNoWorkingDay",
  REMOTE_TOO_LATE: "remoteTooLate",
  REMOTE_OVERLAP: "remoteOverlap",
  REMOTE_WEEK_LIMIT: "remoteWeekLimit",
  REMOTE_MONTH_LIMIT: "remoteMonthLimit",
  REMOTE_NOT_CANCELLABLE: "remoteNotCancellable",
  APPROVAL_NOT_PENDING: "approvalNotPending",
  APPROVAL_ALREADY_DECIDED: "approvalAlreadyDecided",
  NOT_CURRENT_APPROVER: "notCurrentApprover",
  EMPLOYEE_PROFILE_REQUIRED: "employeeProfileRequired",
  EXPLANATION_EXPIRED: "explanationExpired",
  EXPLANATION_DAY_NOT_ELIGIBLE: "explanationNotEligible",
  EXPLANATION_PENDING: "explanationPending",
  PERIOD_LOCKED: "periodLocked",
  PERIOD_NOT_LOCKED: "periodNotLocked",
  PERIOD_NOT_ENDED: "periodNotEnded",
  PERIOD_LOCK_SCOPE: "periodLockScope",
  TIMESHEET_DISPUTE_HANDLED: "disputeHandled",
  PERIOD_LOCK_IN_PROGRESS: "periodLockInProgress",
  OFFICE_TIMESHEET_CLOSED: "officeTimesheetClosed",
  OFFICE_CLOSE_BLOCKED: "officeCloseBlocked",
  OFFICE_ALREADY_CLOSED: "officeAlreadyClosed",
  OFFICE_NOT_CLOSED: "officeNotClosed",
  OFFICES_NOT_CLOSED: "officesNotClosed",
  LOCK_BLOCKED_MISSING_OUT: "lockBlockedMissingOut",
  LOCK_BLOCKED_PENDING_OVERTIME: "lockBlockedPendingOvertime",
  LOCK_RECOMPUTE_FAILED: "lockRecomputeFailed",
  INVALID_PERIOD: "invalidPeriod",
  REASON_REQUIRED: "reasonRequired",
  INVALID_PAID_UNITS: "invalidPaidUnits",
  INVALID_ADJUSTMENT: "invalidAdjustment",
  SELF_ADJUST_FORBIDDEN: "selfAdjustForbidden",
  ADJUSTMENT_CONFLICT: "adjustmentConflict",
  DAY_NOT_ADJUSTABLE: "dayNotAdjustable",
  INVALID_RANGE: "invalidIncidentRange",
  INCIDENT_TOO_LONG: "incidentTooLong",
  INCIDENT_OVERLAP: "incidentOverlap",
  ALREADY_CANCELLED: "incidentAlreadyCancelled",
  CONFLICT: "decisionConflict",
  FORBIDDEN: "selfDecideForbidden",
};

/** Mã lỗi (từ API hoặc từ trường problem của bản xem trước) → câu thông báo. */
export function useTimesheetErrorMessage(context?: "adjustment" | "incident") {
  const t = useTranslations("Timesheet.errors");
  const common = useTranslations("Errors");
  const generic = useErrorMessage();
  return useCallback(
    (error: unknown) => {
      const code = typeof error === "string" ? error : isApiError(error) ? error.code : null;
      if (context && isApiError(error)) {
        if (error.status === 403 && code !== "SELF_ADJUST_FORBIDDEN") return common("forbidden");
        if (error.status === 404) return common("notFound");
        if (code === "PERIOD_LOCKED" && context === "adjustment") return t("adjustmentPeriodLocked");
      }
      const key = code ? ERROR_KEYS[code] : undefined;
      if (key) return t(key);
      return typeof error === "string" ? t("unknown") : generic(error);
    },
    [t, common, generic, context],
  );
}
