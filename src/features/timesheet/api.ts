import { http } from "@/lib/api/http-client";
import type { PageResponse } from "@/lib/api/types";
import type {
  ApprovalSummary,
  AdjustmentResult,
  AttendanceIncident,
  BatchItemResult,
  ConfirmationKind,
  DecisionBody,
  Explanation,
  ExplanationBody,
  IncidentCancellation,
  IncidentDraft,
  IncidentResult,
  LateChange,
  LockCheck,
  LockResult,
  MyConfirmation,
  PendingDecisionDay,
  PeriodConfirmationSummary,
  PeriodOffice,
  PeriodRow,
  EmployeeTimesheet,
  LeaveBalance,
  LeaveDraft,
  LeavePreview,
  LeaveRequest,
  LeaveRequestDetail,
  LeaveType,
  MyWorkSchedule,
  RemoteWorkDraft,
  RemoteWorkPreview,
  RemoteWorkRequest,
  RemoteWorkUsage,
  ShiftChange,
  TimesheetAdjustment,
  TimesheetHistoryEntry,
} from "./types";

// ===== Bảng công =====

export const getTimesheet = (from: string, to: string, employeeId?: string) =>
  http.get<EmployeeTimesheet>("/api/timesheet-days", { query: { from, to, employeeId } });

/** Bảng công của những người trong phạm vi (quản lý: đội của mình), tối đa 31 ngày. */
export const getTeamTimesheet = (from: string, to: string, officeId?: string) =>
  http.get<EmployeeTimesheet[]>("/api/timesheet-days/team", { query: { from, to, officeId } });

export const getAttendanceOffices = () => http.get<{ id: string; name: string }[]>("/api/org-chart/offices");

export async function getOwnAttendanceOffice() {
  const profile = await http.get<{ officeId: string }>("/api/employees/me");
  return profile.officeId;
}

export const adjustTimesheetDay = (body: TimesheetAdjustment) =>
  http.post<AdjustmentResult>("/api/timesheet-days/adjustments", body);

export const getTimesheetHistory = (employeeId: string, date: string) =>
  http.get<TimesheetHistoryEntry[]>(`/api/timesheet-days/${employeeId}/${date}/history`);

export const getAttendanceIncidents = (month: string, officeId?: string) =>
  http.get<AttendanceIncident[]>("/api/attendance-incidents", { query: { month, officeId } });

export const createAttendanceIncident = (body: IncidentDraft) =>
  http.post<IncidentResult>("/api/attendance-incidents", body);

export const cancelAttendanceIncident = ({ id, reason }: { id: string; reason: string }) =>
  http.post<IncidentCancellation>(`/api/attendance-incidents/${id}/cancel`, { reason });

// ===== Giờ làm =====

export const getMySchedule = () => http.get<MyWorkSchedule>("/api/work-schedules/me");

/** startTime null = xin quay về giờ của văn phòng. */
export const submitShiftChange = (startTime: string | null, reason: string) =>
  http.post<ShiftChange>("/api/shift-change-requests", { startTime, reason });

export const listMyShiftChanges = () => http.get<ShiftChange[]>("/api/shift-change-requests/me");

export const withdrawShiftChange = (id: string) => http.post<ShiftChange>(`/api/shift-change-requests/${id}/withdraw`);

// ===== Nghỉ phép =====

export const listLeaveTypes = () => http.get<LeaveType[]>("/api/leave-types");

export const getMyBalance = () => http.get<LeaveBalance>("/api/leave-balances/me");

export const previewLeave = (draft: LeaveDraft) => http.post<LeavePreview>("/api/leave-requests/preview", draft);

export const submitLeave = (draft: LeaveDraft, reason: string) =>
  http.post<LeaveRequest>("/api/leave-requests", { ...draft, reason });

export const listMyLeave = () => http.get<LeaveRequest[]>("/api/leave-requests/me");

export const getLeave = (id: string) => http.get<LeaveRequestDetail>(`/api/leave-requests/${id}`);

export const withdrawLeave = (id: string) => http.post<LeaveRequest>(`/api/leave-requests/${id}/withdraw`);

export const cancelLeave = (id: string, reason: string) =>
  http.post<LeaveRequest>(`/api/leave-requests/${id}/cancel`, { reason });

// ===== Làm từ xa =====

export const previewRemoteWork = (draft: RemoteWorkDraft) =>
  http.post<RemoteWorkPreview>("/api/remote-work-requests/preview", draft);

export const submitRemoteWork = (draft: RemoteWorkDraft, detail: string) =>
  http.post<RemoteWorkRequest>("/api/remote-work-requests", { ...draft, detail });

export const listMyRemoteWork = () => http.get<RemoteWorkRequest[]>("/api/remote-work-requests/me");

export const getMyRemoteUsage = () => http.get<RemoteWorkUsage>("/api/remote-work-requests/me/usage");

export const withdrawRemoteWork = (id: string) => http.post<RemoteWorkRequest>(`/api/remote-work-requests/${id}/withdraw`);

export const cancelRemoteWork = (id: string, reason: string) =>
  http.post<RemoteWorkRequest>(`/api/remote-work-requests/${id}/cancel`, { reason });

// ===== Duyệt (bộ máy chung /api/approvals) =====

export const listInbox = () =>
  http.get<PageResponse<ApprovalSummary>>("/api/approvals/inbox", { query: { size: 100 } });

export const approve = (id: string, comment?: string) =>
  http.post<ApprovalSummary>(`/api/approvals/${id}/approve`, { comment: comment || null });

export const reject = (id: string, comment: string) =>
  http.post<ApprovalSummary>(`/api/approvals/${id}/reject`, { comment });

// ===== Giải trình công =====

export const submitExplanation = (body: ExplanationBody) => http.post<Explanation>("/api/attendance-explanations", body);

export const listMyExplanations = () => http.get<Explanation[]>("/api/attendance-explanations/me");

export const cancelExplanation = (id: string) => http.post<Explanation>(`/api/attendance-explanations/${id}/cancel`);

/** HR: giải trình của ngày thiếu giờ ra đang chờ HR. */
export const listHrExplanations = () => http.get<Explanation[]>("/api/attendance-explanations/hr-queue");

export const hrDecideExplanation = (id: string, approved: boolean, reason: string) =>
  http.post<Explanation>(`/api/attendance-explanations/${id}/${approved ? "hr-approve" : "hr-reject"}`, { reason });

// ===== HR quyết ngày thiếu giờ ra =====

export const listPendingDecisions = (from?: string, to?: string) =>
  http.get<PendingDecisionDay[]>("/api/timesheet-days/pending-decisions", { query: { from, to } });

export const decideMissingOutBatch = (items: DecisionBody[]) =>
  http.post<BatchItemResult[]>("/api/timesheet-days/decisions/batch", { items });

// ===== Kỳ công =====

export const listTimesheetPeriods = (year: number) => http.get<PeriodRow[]>("/api/timesheet-days/periods", { query: { year } });

export const getLockCheck = (month: string) => http.get<LockCheck>(`/api/timesheet-days/periods/${month}/lock-check`);

export const lockTimesheetPeriod = (month: string) => http.post<LockResult>(`/api/timesheet-days/periods/${month}/lock`);

export const listPeriodOffices = (month: string) =>
  http.get<PeriodOffice[]>(`/api/timesheet-days/periods/${month}/offices`);

export const closePeriodOffice = ({ month, officeId }: { month: string; officeId: string }) =>
  http.post<PeriodOffice>(`/api/timesheet-days/periods/${month}/offices/${officeId}/close`);

export const reopenPeriodOffice = ({ month, officeId, reason }: { month: string; officeId: string; reason: string }) =>
  http.post<PeriodOffice>(`/api/timesheet-days/periods/${month}/offices/${officeId}/reopen`, { reason });

export const getMyConfirmation = (month: string) =>
  http.get<MyConfirmation>(`/api/timesheet-days/periods/${month}/my-confirmation`);

export const respondTimesheet = (month: string, kind: ConfirmationKind, note?: string) =>
  http.post<MyConfirmation>(`/api/timesheet-days/periods/${month}/my-confirmation`, { kind, note });

export const getPeriodConfirmations = (month: string, officeId?: string) =>
  http.get<PeriodConfirmationSummary>(`/api/timesheet-days/periods/${month}/confirmations`, { query: { officeId } });

export const handleDispute = (id: string, note: string) =>
  http.post<void>(`/api/timesheet-days/confirmations/${id}/handle`, { note });

export const listLateChanges = (month: string) => http.get<LateChange[]>("/api/timesheet-days/late-changes", { query: { month } });
