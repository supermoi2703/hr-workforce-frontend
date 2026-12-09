import { foldText } from "@/lib/text";
import {
  SKILL_CATEGORIES,
  SKILL_TABS,
  type CatalogStatus,
  type EmployeeSkill,
  type Skill,
  type SkillCategory,
  type SkillRequirement,
  type SkillSearchCriteria,
  type SkillStatus,
  type SkillTab,
} from "./types";

export const SKILL_MANAGE_PERMISSION = "skill:manage";
export const SKILL_READ_PERMISSION = "skill:read";

/** Khớp SkillConstants.CODE_REGEX của backend. */
export const SKILL_CODE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{1,49}$/;
export const MIN_LEVEL = 1;
export const MAX_LEVEL = 5;
/** Số yêu cầu tối đa trong một lần tìm (SkillConstants.MAX_SEARCH_REQUIREMENTS). */
export const MAX_REQUIREMENTS = 10;

// ===== Tab theo quyền

/**
 * Tab người dùng được thấy. "Chờ xác nhận" theo `canVerify` của backend (cấp dưới trên sơ đồ hoặc phạm vi skill:verify),
 * không theo role: trưởng team role Employee vẫn có. Tìm người, danh mục theo permission. "Của tôi" cần hồ sơ nhân viên:
 * tài khoản không gắn hồ sơ (vd Admin) không có tab này, trừ khi không còn tab nào khác (khi đó tab hiện lời giải thích).
 */
export function availableTabs(hasPermission: (permission: string) => boolean, canVerify: boolean, hasProfile = true): SkillTab[] {
  const tabs = SKILL_TABS.filter((tab) => {
    if (tab === "pending") return canVerify;
    if (tab === "search") return hasPermission(SKILL_READ_PERMISSION);
    if (tab === "catalog") return hasPermission(SKILL_MANAGE_PERMISSION);
    return true;
  });
  const others = tabs.filter((tab) => tab !== "mine");
  return hasProfile || others.length === 0 ? tabs : others;
}

// ===== Trạng thái trang trên URL: ?tab=search&q=an&require=JAVA:3&require=SPRING_BOOT&office=...&confirmed=1

export type SkillPageState = { tab: SkillTab; criteria: SkillSearchCriteria };

export function stateFromSearchParams(params: URLSearchParams, allowed: SkillTab[]): SkillPageState {
  const rawTab = params.get("tab") as SkillTab | null;
  const tab = rawTab && allowed.includes(rawTab) ? rawTab : (allowed[0] ?? "mine");
  const requirements = params
    .getAll("require")
    .map(parseRequirement)
    .filter((r): r is SkillRequirement => r !== null);
  return {
    tab,
    criteria: {
      requirements: dedupeRequirements(requirements).slice(0, MAX_REQUIREMENTS),
      keyword: params.get("q")?.trim() || undefined,
      officeId: params.get("office") || undefined,
      departmentId: params.get("department") || undefined,
      teamId: params.get("team") || undefined,
      confirmedOnly: params.get("confirmed") === "1",
    },
  };
}

export function stateToSearchParams(state: SkillPageState): URLSearchParams {
  const params = new URLSearchParams();
  if (state.tab !== "mine") params.set("tab", state.tab);
  if (state.tab === "search") {
    const { criteria } = state;
    if (criteria.keyword) params.set("q", criteria.keyword);
    criteria.requirements.forEach((r) => params.append("require", requirementToParam(r)));
    if (criteria.officeId) params.set("office", criteria.officeId);
    if (criteria.departmentId) params.set("department", criteria.departmentId);
    if (criteria.teamId) params.set("team", criteria.teamId);
    if (criteria.confirmedOnly) params.set("confirmed", "1");
  }
  return params;
}

/** Số ký tự tối thiểu của từ khóa tên / mã (backend báo lỗi nếu ngắn hơn). */
export const MIN_KEYWORD = 2;

/** Đủ điều kiện để gọi tìm: có kỹ năng, hoặc có từ khóa đủ dài. */
export function isSearchable(criteria: SkillSearchCriteria): boolean {
  return criteria.requirements.length > 0 || (criteria.keyword?.trim().length ?? 0) >= MIN_KEYWORD;
}

/** Có điều kiện nào chưa (kỹ năng, tên hoặc bộ lọc). */
export function hasCriteria(criteria: SkillSearchCriteria): boolean {
  return (
    criteria.requirements.length > 0 ||
    !!criteria.keyword || !!criteria.officeId || !!criteria.departmentId || !!criteria.teamId || criteria.confirmedOnly
  );
}

/**
 * Điều kiện tìm lần trước, lưu trong sessionStorage để đổi tab / rời trang rồi quay lại vẫn còn (URL chỉ giữ điều kiện khi
 * đang ở tab Tìm người). Cùng định dạng với URL, đọc lại qua cùng bộ kiểm tra nên chuỗi hỏng / cũ không làm vỡ trang.
 */
export function criteriaToStorage(criteria: SkillSearchCriteria): string {
  return stateToSearchParams({ tab: "search", criteria }).toString();
}

export function criteriaFromStorage(raw: string | null): SkillSearchCriteria | null {
  if (!raw) return null;
  const { criteria } = stateFromSearchParams(new URLSearchParams(raw), ["search"]);
  return hasCriteria(criteria) ? criteria : null;
}

/** `JAVA:3` → { JAVA, 3 }; thiếu mức = 1 (như backend). Sai định dạng → null. */
export function parseRequirement(value: string): SkillRequirement | null {
  const [rawCode, rawLevel, ...rest] = value.trim().split(":");
  if (rest.length > 0 || !rawCode || !SKILL_CODE_PATTERN.test(rawCode)) return null;
  const minLevel = rawLevel === undefined || rawLevel === "" ? MIN_LEVEL : Number(rawLevel);
  if (!Number.isInteger(minLevel) || minLevel < MIN_LEVEL || minLevel > MAX_LEVEL) return null;
  return { code: rawCode.toUpperCase(), minLevel };
}

export function requirementToParam(requirement: SkillRequirement): string {
  return `${requirement.code}:${requirement.minLevel}`;
}

/** Cùng một kỹ năng chọn hai lần thì giữ lần đầu. */
export function dedupeRequirements(requirements: SkillRequirement[]): SkillRequirement[] {
  const seen = new Set<string>();
  return requirements.filter((r) => (seen.has(r.code) ? false : (seen.add(r.code), true)));
}

// ===== Kỹ năng đã khai

export function skillStatus(skill: Pick<EmployeeSkill, "confirmed" | "selfLevel" | "confirmedLevel">): SkillStatus {
  if (!skill.confirmed) return "pending";
  if (skill.selfLevel === null) return "addedByManager";
  return skill.selfLevel === skill.confirmedLevel ? "confirmed" : "adjusted";
}

/** Gom theo nhóm, đúng thứ tự nhóm của backend; trong nhóm giữ thứ tự nhận được. Nhóm rỗng bị bỏ. */
export function groupByCategory<T extends { category: SkillCategory }>(items: T[]): { category: SkillCategory; items: T[] }[] {
  return SKILL_CATEGORIES.map((category) => ({ category, items: items.filter((item) => item.category === category) })).filter(
    (group) => group.items.length > 0,
  );
}

/**
 * Thẻ tab "Của tôi": xếp theo thứ tự nhóm, trong nhóm mức cao trước rồi theo tên; `category` khác "all" thì chỉ nhóm đó.
 * Kèm số theo nhóm (chỉ nhóm đang có) cho hàng chip lọc.
 */
export function mySkillView(
  skills: EmployeeSkill[],
  category: SkillCategory | "all",
): { items: EmployeeSkill[]; counts: { category: SkillCategory; count: number }[] } {
  const groups = groupByCategory(skills);
  const ordered = groups.flatMap((group) =>
    [...group.items].sort((a, b) => b.level - a.level || a.skillName.localeCompare(b.skillName, "vi")),
  );
  return {
    items: category === "all" ? ordered : ordered.filter((skill) => skill.category === category),
    counts: groups.map((group) => ({ category: group.category, count: group.items.length })),
  };
}

/** Đếm theo trạng thái để hiện tóm tắt đầu trang "Của tôi". */
export function countByStatus(skills: EmployeeSkill[]): { total: number; pending: number; confirmed: number } {
  const pending = skills.filter((s) => !s.confirmed).length;
  return { total: skills.length, pending, confirmed: skills.length - pending };
}

/** Lọc ở tab "Của tôi": theo trạng thái (bấm chip) và theo chữ. */
export type MySkillFilter = { text: string; status: "all" | "confirmed" | "pending" };

export const EMPTY_MY_FILTER: MySkillFilter = { text: "", status: "all" };

/**
 * Lọc thẻ "Của tôi": chữ khớp tên, mã hoặc tên nhóm (không dấu, vd "tieng" ra "Tiếng Anh", "framework" ra mọi kỹ năng
 * nhóm Framework); trạng thái theo cờ xác nhận như chip.
 */
export function filterMySkills(
  skills: EmployeeSkill[],
  filter: MySkillFilter,
  categoryLabel: (category: SkillCategory) => string,
): EmployeeSkill[] {
  const needle = foldText(filter.text.trim());
  return skills.filter(
    (skill) =>
      (filter.status === "all" || skill.confirmed === (filter.status === "confirmed")) &&
      (!needle ||
        foldText(skill.skillName).includes(needle) ||
        foldText(skill.skillCode).includes(needle) ||
        foldText(categoryLabel(skill.category)).includes(needle)),
  );
}

/** Kỹ năng đang dùng trong danh mục, chưa khai, khớp chữ đang tìm: để mời khai ngay khi tìm không thấy. Tối đa `limit`. */
export function undeclaredMatches(catalog: Skill[], declared: EmployeeSkill[], text: string, limit = 3): Skill[] {
  const needle = foldText(text.trim());
  if (!needle) return [];
  const mine = new Set(declared.map((skill) => skill.skillId));
  const matches = catalog.filter(
    (skill) => skill.active && !mine.has(skill.id) && (foldText(skill.name).includes(needle) || foldText(skill.code).includes(needle)),
  );
  // Khớp đầu tên lên trước ("java" → Java trước JavaScript... rồi mới tới tên chứa "java" ở giữa).
  const starts = (skill: Skill) => (foldText(skill.name).startsWith(needle) ? 0 : 1);
  return matches.sort((a, b) => starts(a) - starts(b) || a.name.length - b.name.length).slice(0, limit);
}

/** Chốt mức khác mức nhân viên tự khai thì phải ghi lý do (backend: SKILL_CONFIRM_NOTE_REQUIRED). */
export function requiresConfirmNote(selfLevel: number | null | undefined, level: number | null): boolean {
  return selfLevel != null && level != null && selfLevel !== level;
}

// ===== Danh mục

export type CatalogFilter = { text: string; category?: SkillCategory; status: CatalogStatus };

/** Lọc theo tên / mã (không dấu), nhóm, trạng thái (đang dùng / ngừng dùng / tất cả). */
export function filterSkills(skills: Skill[], filter: CatalogFilter): Skill[] {
  const needle = foldText(filter.text);
  return skills.filter(
    (skill) =>
      (filter.status === "all" || skill.active === (filter.status === "active")) &&
      (!filter.category || skill.category === filter.category) &&
      (!needle || foldText(skill.name).includes(needle) || foldText(skill.code).includes(needle)),
  );
}

/** Gom theo nhóm như groupByCategory, trong nhóm đưa kỹ năng ngừng dùng xuống cuối (giữ thứ tự tên của backend). */
export function groupCatalog(skills: Skill[]): { category: SkillCategory; items: Skill[] }[] {
  return groupByCategory(skills).map((group) => ({
    category: group.category,
    items: [...group.items.filter((s) => s.active), ...group.items.filter((s) => !s.active)],
  }));
}

export function countCatalog(skills: Skill[]): Record<CatalogStatus, number> {
  const active = skills.filter((s) => s.active).length;
  return { active, inactive: skills.length - active, all: skills.length };
}

/** Số năm kinh nghiệm từ ô nhập: trống → null; dấu phẩy được hiểu là dấu thập phân. */
export function parseYears(value: string): number | null {
  const trimmed = value.trim().replace(",", ".");
  if (!trimmed) return null;
  return Number(trimmed);
}

/** Hợp lệ theo DeclareSkillRequest: 0–50, tối đa một chữ số thập phân. */
export function isValidYears(value: number | null): boolean {
  if (value === null) return true;
  return Number.isFinite(value) && value >= 0 && value <= 50 && Math.abs(value * 10 - Math.round(value * 10)) < 1e-9;
}
