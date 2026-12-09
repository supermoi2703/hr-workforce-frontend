import type { Project, ProjectMember } from "./types";
import type { AllocationRequest, AllocationViewerReach, Candidate, LoadWeek, OrgTeam, TeamLoad } from "./work-types";

// Luật thuần của màn phân bổ (3.4). Khớp backend: README module project mục 8. Ngày dạng "yyyy-MM-dd" so sánh được
// bằng chuỗi. Từ workload bước 3 đề xuất không còn %: tải tính từ task (mục 7.2).

export type Period = { from: string; to: string | null };

export type PeriodProblem = "fromBeforeToday" | "beforeProjectStart" | "endRequired" | "afterProjectEnd" | "endBeforeStart";

type ProjectDates = Pick<Project, "startDate" | "endDate">;

/** Khoảng mặc định: từ hôm nay, hoặc ngày bắt đầu dự án nếu dự án chưa chạy; tới ngày kết thúc dự án (nếu có). */
export function defaultPeriod(project: ProjectDates, today: string): Period {
  return { from: project.startDate > today ? project.startDate : today, to: project.endDate };
}

/** Lỗi đầu tiên của khoảng ngày; backend báo chung một mã ALLOCATION_DATES_INVALID nên giao diện chặn trước. */
export function periodProblem(project: ProjectDates, today: string, period: Period): PeriodProblem | null {
  const { from, to } = period;
  if (from < today) return "fromBeforeToday";
  if (from < project.startDate) return "beforeProjectStart";
  if (to !== null && to < from) return "endBeforeStart";
  if (project.endDate !== null && to === null) return "endRequired";
  if (project.endDate !== null && to !== null && to > project.endDate) return "afterProjectEnd";
  return null;
}

/**
 * Người mà nút "Chọn tất cả" tick: chưa ở dự án. Người đang ở dự án vẫn chọn tay được (đề xuất mới đặt lại khoảng tham
 * gia), nhưng không nằm trong "tất cả" để không đổi nhầm. Tải không chặn: người đỏ vẫn chọn được, màn hiện màu để cân nhắc.
 */
export function selectableIds(candidates: Candidate[]): string[] {
  return candidates.filter((candidate) => !candidate.alreadyInProject).map((candidate) => candidate.person.id);
}

/** Danh sách được gửi: chỉ người đã được tick (mặc định không tick ai, vì một team có thể rất đông). */
export function pickedIds(candidates: Candidate[], choices: ReadonlyMap<string, boolean>): string[] {
  return candidates.filter((candidate) => choices.get(candidate.person.id) === true).map((candidate) => candidate.person.id);
}

/** Đề xuất đang chờ, mới nhất trước. */
export function pendingRequests(requests: AllocationRequest[]): AllocationRequest[] {
  return requests
    .filter((request) => request.status === "PENDING")
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** Bên tạo giữ mọi ghế duyệt (vd PM kiêm trưởng phòng): cả lô đã vào dự án ngay. */
export function allApplied(requests: AllocationRequest[]): boolean {
  return requests.length > 0 && requests.every((request) => request.status === "APPROVED");
}

/** Dòng thành viên chưa kết thúc: hiện nút kết thúc sớm. */
export function isRunningMember(member: ProjectMember, today: string): boolean {
  return member.role === "MEMBER" && (member.toDate === null || member.toDate >= today);
}

/**
 * Ngày đầu của khoảng gia hạn cho một người: ngày sau ngày cuối muộn nhất trong các dòng thành viên của họ. Null khi không
 * có gì để gia hạn: một dòng không có ngày kết thúc (đề xuất nào cũng nằm trọn trong đó, backend từ chối
 * ALLOCATION_ALREADY_MEMBER), hoặc đã tới ngày kết thúc của dự án.
 */
export function extensionStart(members: ProjectMember[], employeeId: string, projectEnd: string | null): string | null {
  const rows = members.filter((member) => member.role === "MEMBER" && member.employee.id === employeeId);
  if (rows.length === 0 || rows.some((row) => row.toDate === null)) return null;
  const lastDay = rows.reduce((latest, row) => (row.toDate! > latest ? row.toDate! : latest), rows[0].toDate!);
  const start = addDays(lastDay, 1);
  return start === null || (projectEnd !== null && start > projectEnd) ? null : start;
}

// ===== Lịch phân bổ của một người (trang /allocations)

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86_400_000;

/** Số thứ tự ngày (UTC) của "yyyy-MM-dd"; null nếu không phải ngày hợp lệ. */
export function dayNumber(iso: string): number | null {
  if (!ISO_DATE.test(iso)) return null;
  const [year, month, day] = iso.split("-").map(Number);
  const time = Date.UTC(year, month - 1, day);
  const back = new Date(time);
  if (back.getUTCFullYear() !== year || back.getUTCMonth() !== month - 1 || back.getUTCDate() !== day) return null;
  return time / DAY_MS;
}

/** Số ngày từ `from` đến `to`, tính cả hai đầu. */
function inclusiveDays(from: string, to: string): number {
  const start = dayNumber(from);
  const end = dayNumber(to);
  return start === null || end === null ? 0 : Math.max(0, end - start + 1);
}

export type ScheduleRange = { from?: string; to?: string };

/**
 * Khoảng ngày đọc từ URL: bỏ giá trị không phải ngày, bỏ `to` nếu trước `from`. Thiếu thì để trống cho backend tự chọn
 * (từ hôm nay, 180 ngày).
 */
export function scheduleRange(from: string | null, to: string | null): ScheduleRange {
  const validFrom = from !== null && dayNumber(from) !== null ? from : undefined;
  const validTo = to !== null && dayNumber(to) !== null ? to : undefined;
  if (validFrom && validTo && validTo < validFrom) return { from: validFrom };
  return { from: validFrom, to: validTo };
}

/**
 * Vị trí trên trục [rangeFrom, rangeTo] (tính theo ngày, cả hai đầu). `startsBefore` / `endsAfter`: thanh còn tiếp ra ngoài
 * khoảng đang xem (hoặc không có ngày kết thúc), để vẽ mũi tên.
 */
export type TimelineSpan = { start: string; end: string; leftPercent: number; widthPercent: number; startsBefore: boolean; endsAfter: boolean };

/** Vị trí của khoảng [from, to] trên trục; `to` null = không thời hạn. Null nếu không có ngày nào nằm trong trục. */
export function timelineSpan(from: string, to: string | null, rangeFrom: string, rangeTo: string): TimelineSpan | null {
  const total = inclusiveDays(rangeFrom, rangeTo);
  const origin = dayNumber(rangeFrom);
  if (total === 0 || origin === null) return null;
  const start = from > rangeFrom ? from : rangeFrom;
  const end = to === null || to > rangeTo ? rangeTo : to;
  const days = inclusiveDays(start, end);
  const startDay = dayNumber(start);
  if (days === 0 || startDay === null) return null;
  return {
    start,
    end,
    leftPercent: ((startDay - origin) / total) * 100,
    widthPercent: (days / total) * 100,
    startsBefore: from < rangeFrom,
    endsAfter: to === null || to > rangeTo,
  };
}

/** Vị trí (%) của một ngày trên trục, ở giữa ô ngày đó; null nếu ngoài khoảng. Dùng cho vạch "Hôm nay". */
export function dayOffsetPercent(day: string, rangeFrom: string, rangeTo: string): number | null {
  const span = timelineSpan(day, day, rangeFrom, rangeTo);
  return span === null ? null : span.leftPercent + span.widthPercent / 2;
}

export type MonthTick = { date: string; month: number; year: number; leftPercent: number };

/** Mốc đầu mỗi tháng nằm trong (rangeFrom, rangeTo]; ngày đầu khoảng không tính vì trục đã ghi ngày đó. */
export function monthTicks(rangeFrom: string, rangeTo: string): MonthTick[] {
  const start = dayNumber(rangeFrom);
  if (start === null || dayNumber(rangeTo) === null || rangeTo < rangeFrom) return [];
  const ticks: MonthTick[] = [];
  let [year, month] = rangeFrom.split("-").map(Number);
  for (;;) {
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
    const date = `${year}-${String(month).padStart(2, "0")}-01`;
    if (date > rangeTo) return ticks;
    const span = timelineSpan(date, date, rangeFrom, rangeTo);
    if (span) ticks.push({ date, month, year, leftPercent: span.leftPercent });
  }
}

export type WeekBar = LoadWeek & TimelineSpan;

/** Mỗi tuần tải một ô trên trục [from, to], rộng theo số ngày của tuần nằm trong trục; tuần ngoài trục bị bỏ. */
export function weekBars(weeks: LoadWeek[], from: string, to: string): WeekBar[] {
  return weeks.flatMap((week) => {
    const end = addDays(week.weekStart, 6);
    const span = end === null ? null : timelineSpan(week.weekStart, end, from, to);
    return span === null ? [] : [{ ...week, ...span }];
  });
}

/** Ngày cách `iso` một số ngày; null nếu không phải ngày hợp lệ. */
export function addDays(iso: string, days: number): string | null {
  const day = dayNumber(iso);
  return day === null ? null : new Date((day + days) * DAY_MS).toISOString().slice(0, 10);
}

/** Tuần chứa ngày `day`; null nếu ngoài các tuần đã có. */
export function weekOn(weeks: LoadWeek[], day: string): LoadWeek | null {
  return weeks.find((week) => week.weekStart <= day && day <= (addDays(week.weekStart, 6) ?? week.weekStart)) ?? null;
}

/**
 * Team đưa vào ô lọc của bảng "Cả nhóm". Xem cả công ty: mọi team. Phạm vi giới hạn (cấp trên, HR văn phòng): chỉ team có
 * người trong bảng chưa lọc; còn đang tải thì chưa hiện gì. Bảng bị cắt (quá 100 người) hoặc lỗi (quá 300 người) thì không
 * biết đủ team, nên giữ cả danh sách: lúc đó phải lọc team mới xem được.
 */
export function teamsInScope(reach: AllocationViewerReach, teams: OrgTeam[], unfiltered: { data?: TeamLoad; isPending: boolean }): OrgTeam[] {
  if (reach === "ALL") return teams;
  if (unfiltered.isPending) return [];
  const load = unfiltered.data;
  if (!load || load.total > load.people.length) return teams;
  const ids = new Set(load.people.map((row) => row.teamId));
  return teams.filter((team) => ids.has(team.id));
}
