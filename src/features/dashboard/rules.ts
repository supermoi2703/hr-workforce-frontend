import {
  DASHBOARD_TABS,
  RANGE_WEEKS,
  type DashboardBlock,
  type DashboardFilters,
  type DashboardTab,
  type BenchPerson,
  type DepartmentLoad,
  type PersonUtilization,
  type ProjectLoad,
  type RangeWeeks,
} from "./types";

export const DEFAULT_WEEKS: RangeWeeks = 8;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function uuid(value: string | null): string | undefined {
  return value && UUID.test(value) ? value : undefined;
}

/** Đọc bộ lọc từ URL; giá trị lạ bị bỏ qua (về mặc định). */
export function filtersFromSearchParams(params: URLSearchParams): DashboardFilters {
  const weeks = Number(params.get("weeks"));
  const tab = params.get("tab");
  return {
    tab: (DASHBOARD_TABS as readonly string[]).includes(tab ?? "") ? (tab as DashboardTab) : undefined,
    officeId: uuid(params.get("officeId")),
    departmentId: uuid(params.get("departmentId")),
    weeks: (RANGE_WEEKS as readonly number[]).includes(weeks) ? (weeks as RangeWeeks) : DEFAULT_WEEKS,
  };
}

/** Ghi bộ lọc lên URL; giá trị mặc định không ghi để URL gọn. */
export function filtersToSearchParams(filters: DashboardFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.tab) params.set("tab", filters.tab);
  if (filters.officeId) params.set("officeId", filters.officeId);
  if (filters.departmentId) params.set("departmentId", filters.departmentId);
  if (filters.weeks !== DEFAULT_WEEKS) params.set("weeks", String(filters.weeks));
  return params;
}

function toIso(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Khoảng ngày của khối Nguồn lực: từ thứ Hai của tuần chứa `today` (yyyy-MM-dd), đủ `weeks` tuần. */
export function resourceRange(today: string, weeks: RangeWeeks): { from: string; to: string } {
  const [y, m, d] = today.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  const monday = new Date(date);
  monday.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  const end = new Date(monday);
  end.setDate(monday.getDate() + weeks * 7 - 1);
  return { from: toIso(monday), to: toIso(end) };
}

/** Bậc màu của một ô heatmap: 0..4 theo % kế hoạch, "over" khi vượt trần, null khi tuần không có ngày làm việc. */
export function heatLevel(percent: number | null, limit: number): 0 | 1 | 2 | 3 | 4 | "over" | null {
  if (percent === null) return null;
  if (percent > limit) return "over";
  if (percent <= 0) return 0;
  if (percent <= 50) return 1;
  if (percent <= 80) return 2;
  if (percent < limit) return 3;
  return 4;
}

/** Phần của thanh tính phí: tính phí, không tính phí, còn trống. Tổng luôn 100 (phần vượt 100 thì không còn trống). */
export function billableSplit(plannedPercent: number, billablePercent: number) {
  const billable = Math.max(0, Math.min(billablePercent, 100));
  const nonBillable = Math.max(0, Math.min(plannedPercent, 100) - billable);
  return { billable, nonBillable, free: Math.max(0, 100 - billable - nonBillable) };
}

/** Thứ Hai → Chủ nhật của tuần bắt đầu `weekStart`. */
export function weekDays(weekStart: string): string[] {
  const [y, m, d] = weekStart.split("-").map(Number);
  return Array.from({ length: 7 }, (_, i) => toIso(new Date(y, m - 1, d + i)));
}

/**
 * Tab được xem theo các khối backend trả về. Người có khối quản lý (Nguồn lực, Nhân sự, Đội) có thêm tab Tổng quan ở đầu;
 * tab Của tôi luôn ở cuối.
 */
export function availableTabs(blocks: DashboardBlock[]): DashboardTab[] {
  const tabs: DashboardTab[] = [];
  if (blocks.includes("RESOURCES")) tabs.push("resources");
  if (blocks.includes("HR")) tabs.push("hr");
  if (blocks.includes("TEAM")) tabs.push("team");
  return tabs.length ? ["overview", ...tabs, "me"] : ["me"];
}

/** Tab đang mở: tab trên URL nếu được xem, không thì tab đầu tiên. */
export function resolveTab(requested: DashboardTab | undefined, tabs: DashboardTab[]): DashboardTab {
  return requested && tabs.includes(requested) ? requested : tabs[0];
}

export type Change = { value: number; direction: "up" | "down" | "flat" };

/** Chênh lệch `to - from` kèm hướng; không đủ số liệu thì null. */
export function change(from: number | null | undefined, to: number | null | undefined): Change | null {
  if (from === null || from === undefined || to === null || to === undefined) return null;
  const value = to - from;
  return { value, direction: value > 0 ? "up" : value < 0 ? "down" : "flat" };
}

/** Phần tử cuối và kề cuối của một chuỗi (tháng này / tháng trước). */
export function lastTwo<T>(series: T[]): { previous: T | null; current: T | null } {
  return { previous: series.at(-2) ?? null, current: series.at(-1) ?? null };
}

/** Màu chuỗi theo thứ tự đã kiểm mù màu (skill dataviz): xanh, cam, teal, tím, hồng. */
export const SERIES_COLORS = ["var(--chart-1)", "var(--chart-3)", "var(--chart-2)", "var(--chart-5)", "var(--chart-4)"] as const;
export const OTHER_COLOR = "var(--muted-foreground)";

export type DonutPart = { key: string; label: string; value: number; color: string };

/** Gắn màu theo vị trí trong danh sách gốc (đủ nhóm, kể cả nhóm 0) để màu đi theo nhóm, không theo dữ liệu. */
export function withSeriesColors(parts: Omit<DonutPart, "color">[]): DonutPart[] {
  return parts.map((part, index) => ({ ...part, color: SERIES_COLORS[index % SERIES_COLORS.length] }));
}

/** Bỏ phần bằng 0; quá `max` phần thì gộp phần nhỏ thành một phần "Khác" (key `other`, màu xám). */
export function foldParts(parts: DonutPart[], max: number, otherLabel: string): DonutPart[] {
  const nonZero = parts.filter((part) => part.value > 0);
  if (nonZero.length <= max) return nonZero;
  const kept = [...nonZero].sort((a, b) => b.value - a.value).slice(0, max - 1);
  const keptKeys = new Set(kept.map((part) => part.key));
  const rest = nonZero.filter((part) => !keptKeys.has(part.key)).reduce((sum, part) => sum + part.value, 0);
  // Giữ thứ tự gốc cho các phần còn lại.
  return [
    ...nonZero.filter((part) => keptKeys.has(part.key)),
    { key: "other", label: otherLabel, value: rest, color: OTHER_COLOR },
  ];
}

/** Trung bình các tuần có số (bỏ null), làm tròn; không tuần nào có số thì null. */
export function weekAverage(values: (number | null)[]): number | null {
  const known = values.filter((value): value is number => value !== null);
  return known.length ? Math.round(known.reduce((sum, value) => sum + value, 0) / known.length) : null;
}

export type LeavePart = { key: "used" | "held" | "available" | "notYet"; days: number };

/**
 * Chia phép cả năm thành bốn đoạn cộng lại đủ `annualDays`: đã dùng, đang giữ cho đơn chờ duyệt, còn dùng được, chưa được
 * cộng (phép cộng dần theo tháng). Còn dùng được không âm (đơn vượt phép do điều chỉnh tay thì về 0).
 */
export function leaveParts(leave: { annualDays: number; accrued: number; used: number; held: number; available: number }): LeavePart[] {
  const used = Number(leave.used);
  const held = Number(leave.held);
  const available = Math.max(0, Number(leave.available));
  const notYet = Math.max(0, Number(leave.annualDays) - Number(leave.accrued));
  return [
    { key: "used", days: used },
    { key: "held", days: held },
    { key: "available", days: available },
    { key: "notYet", days: notYet },
  ];
}

const ZONE_RANK: Record<string, number> = { RED: 0, YELLOW: 1 };

/** Người cần chú ý trước: quá tải, rồi cần thỏa thuận, rồi theo % kế hoạch giảm dần (người chưa có việc 0% ở cuối). */
export function byAttention(members: PersonUtilization[]): PersonUtilization[] {
  return [...members].sort(
    (a, b) => (ZONE_RANK[a.zone] ?? 2) - (ZONE_RANK[b.zone] ?? 2) || b.plannedPercent - a.plannedPercent,
  );
}

/** Đếm người theo nhãn trạng thái, cho dòng tóm tắt trên danh sách đội. */
export function attentionCounts(members: PersonUtilization[]) {
  return {
    overloaded: members.filter((member) => member.zone === "RED").length,
    needsAgreement: members.filter((member) => member.zone === "YELLOW").length,
    bench: members.filter((member) => member.bench).length,
  };
}

/** Dự án có việc trong khoảng xem (FTE > 0); dự án 0 không vẽ. */
export function visibleProjects(projects: ProjectLoad[]): ProjectLoad[] {
  return projects.filter((project) => project.fte > 0);
}

/** Phòng có số (kế hoạch > 0 hoặc thực tế > 0) để vẽ, và số phòng còn lại đều 0%. */
export function visibleDepartments(rows: DepartmentLoad[]): { shown: DepartmentLoad[]; zero: number } {
  const shown = rows.filter((row) => row.plannedPercent > 0 || (row.actualPercent ?? 0) > 0);
  return { shown, zero: rows.length - shown.length };
}

export type BenchGroup = { key: string; label: string; count: number };

/** Người chưa có việc theo phòng, nhiều trước ít sau (cùng số thì theo tên phòng); phòng trống gộp một nhóm. */
export function benchByDepartment(people: BenchPerson[], noDepartment: string): BenchGroup[] {
  const groups = new Map<string, BenchGroup>();
  for (const { person } of people) {
    const key = person.department?.id ?? "none";
    const group = groups.get(key) ?? { key, label: person.department?.name ?? noDepartment, count: 0 };
    group.count += 1;
    groups.set(key, group);
  }
  return [...groups.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "vi"));
}
