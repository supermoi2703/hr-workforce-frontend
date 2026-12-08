import {
  PROJECT_STAGES,
  PROJECT_TYPES,
  type ProjectCreateScope,
  type ProjectFilters,
  type ProjectListItem,
  type ProjectMember,
  type ProjectStage,
  type ProjectStatus,
  type ProjectType,
  type UnitRef,
} from "./types";

/** Khớp ProjectConstants.CODE_REGEX của backend; backend lưu dạng viết HOA. */
export const PROJECT_CODE_PATTERN = /^[A-Za-z][A-Za-z0-9]{1,9}$/;
export const NAME_MAX_LENGTH = 200;
export const DESCRIPTION_MAX_LENGTH = 2000;
/** Còn từng này ngày trở xuống thì báo sắp hết hạn. */
export const ENDING_SOON_DAYS = 14;

// ===== Bộ lọc trên URL

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_KEYWORD_LENGTH = 100;

function uuid(value: string | null): string | undefined {
  const trimmed = value?.trim();
  return trimmed && UUID_PATTERN.test(trimmed) ? trimmed : undefined;
}

function oneOf<T extends string>(values: readonly T[], value: string | null): T | undefined {
  return values.includes(value as T) ? (value as T) : undefined;
}

/** Đọc bộ lọc từ URL. Giá trị lạ bị bỏ qua thay vì để backend trả 400. */
export function filtersFromSearchParams(params: { get(name: string): string | null }): ProjectFilters {
  return {
    q: params.get("q")?.trim().slice(0, MAX_KEYWORD_LENGTH) || undefined,
    stage: oneOf<ProjectStage>(PROJECT_STAGES, params.get("stage")),
    type: oneOf<ProjectType>(PROJECT_TYPES, params.get("type")),
    departmentId: uuid(params.get("departmentId")),
    officeId: uuid(params.get("officeId")),
    mine: params.get("mine") === "1" || undefined,
  };
}

/** Ghi bộ lọc ra query string, bỏ giá trị trống. */
export function filtersToSearchParams(filters: ProjectFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.mine) params.set("mine", "1");
  for (const key of ["q", "stage", "type", "departmentId", "officeId"] as const) {
    const value = filters[key];
    if (value) params.set(key, value);
  }
  return params;
}

// ===== Tiến độ theo ngày

export type DeadlineState = "notStarted" | "endingSoon" | "overdue";

function daysBetween(from: string, to: string): number {
  return (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000;
}

/** null = không có gì cần lưu ý. Dự án đã đóng không có cảnh báo; quá hạn vẫn là ACTIVE tới khi được đóng. */
export function deadlineState(
  project: { status: ProjectStatus; startDate: string; endDate: string | null },
  today: string,
): DeadlineState | null {
  if (project.status === "CLOSED") return null;
  if (project.startDate > today) return "notStarted";
  if (!project.endDate) return null;
  const left = daysBetween(today, project.endDate);
  if (left < 0) return "overdue";
  return left <= ENDING_SOON_DAYS ? "endingSoon" : null;
}

// ===== Quyền và lựa chọn

export function canCreateProject(scope: ProjectCreateScope | undefined): boolean {
  return !!scope && (scope.allDepartments || scope.departmentIds.length > 0);
}

/** Các phòng được chọn khi tạo dự án: mọi phòng, hoặc phòng mình đứng đầu. */
export function creatableDepartments(scope: ProjectCreateScope | undefined, departments: UnitRef[]): UnitRef[] {
  if (!scope) return [];
  return scope.allDepartments ? departments : departments.filter((unit) => scope.departmentIds.includes(unit.id));
}

/** Người đang có phân bổ: phải kết thúc phân bổ trước khi làm PM. Người quan sát được, backend kết thúc dòng quan sát. */
export function allocatedEmployeeIds(members: ProjectMember[]): string[] {
  return members.filter((member) => member.role === "MEMBER").map((member) => member.employee.id);
}

/** PM đang giữ: dòng chưa kết thúc. */
export function currentManager(members: ProjectMember[]): ProjectMember | undefined {
  return members.find((member) => member.role === "PM" && member.toDate === null);
}

/** Có dòng nào người xem không được xem tải không (không tính người quan sát, vốn không có tải). */
export function hasHiddenLoad(members: ProjectMember[]): boolean {
  return members.some((member) => member.role !== "OBSERVER" && member.projectMinutesPerWeek === null);
}

// ===== Sức khoẻ và tiến độ của dự án (băng đầu trang, thẻ ở danh sách)

export type ProjectHealth = "ON_TRACK" | "AT_RISK" | "OFF_TRACK";

/** Trễ từ tỉ lệ này trên số việc còn mở trở lên thì là "Chậm tiến độ". */
export const OFF_TRACK_RATIO = 0.25;

/**
 * Sức khoẻ theo việc trễ hạn (không phải AI): không việc trễ = đúng tiến độ; trễ dưới 25% số việc còn mở = cần chú ý; từ
 * 25% = chậm tiến độ. null khi dự án đã đóng hoặc không còn việc mở (không có gì để đánh giá).
 */
export function projectHealth({ open, overdue, closed }: { open: number; overdue: number; closed: boolean }): ProjectHealth | null {
  if (closed || open <= 0) return null;
  if (overdue <= 0) return "ON_TRACK";
  return overdue / open < OFF_TRACK_RATIO ? "AT_RISK" : "OFF_TRACK";
}

/** % việc xong, làm tròn; chưa có việc = 0. */
export function progressPercent(done: number, total: number): number {
  return total > 0 ? Math.round((done / total) * 100) : 0;
}

export type CardProgress = { total: number; done: number; overdue: number; percent: number; health: ProjectHealth | null };

/**
 * Tiến độ trên thẻ / cột của danh sách dự án, cùng luật băng đầu trang dự án. null = người xem không được xem số liệu
 * việc. Có quyền mà chưa có việc: total = 0, không có sức khoẻ.
 */
export function cardProgress(project: Pick<ProjectListItem, "taskSummary" | "status">): CardProgress | null {
  const summary = project.taskSummary;
  if (!summary) return null;
  const { total, done, overdue } = summary;
  return {
    total,
    done,
    overdue,
    percent: progressPercent(done, total),
    health: projectHealth({ open: total - done, overdue, closed: project.status === "CLOSED" }),
  };
}
