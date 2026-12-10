import type {
  AssignPreview,
  BOARD_STATUSES,
  LoadWeek,
  MyWork,
  SkillFit,
  SuggestionCandidate,
  SuggestionReason,
  SuggestionReasonCode,
  TaskCard,
  TaskPriority,
  TaskSkillInput,
  WeekCell,
  WorkCategory,
  WorkCategoryInput,
  WorkPhase,
  SkillOption,
  ZoneReason,
} from "./work-types";
import { foldText } from "@/lib/text";
import { SKILL_CATEGORY_ORDER, WORK_PHASES } from "./work-types";

export type SkillOptionGroup = { category: string; items: SkillOption[] };

/**
 * Ô thêm kỹ năng: bỏ kỹ năng ngừng dùng và đã chọn, lọc theo tên (không dấu), gom theo loại theo thứ tự trang Kỹ năng,
 * trong loại sắp theo tên.
 */
export function groupSkillOptions(options: SkillOption[], chosen: ReadonlySet<string>, text: string): SkillOptionGroup[] {
  const needle = foldText(text.trim());
  const rank = (category: string) => {
    const index = (SKILL_CATEGORY_ORDER as readonly string[]).indexOf(category);
    return index === -1 ? SKILL_CATEGORY_ORDER.length : index;
  };
  const groups = new Map<string, SkillOption[]>();
  for (const option of options) {
    if (!option.active || chosen.has(option.id)) continue;
    if (needle && !foldText(option.name).includes(needle)) continue;
    const list = groups.get(option.category) ?? [];
    list.push(option);
    groups.set(option.category, list);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b))
    .map(([category, items]) => ({ category, items: items.sort((a, b) => a.name.localeCompare(b.name, "vi")) }));
}

const MINUTES_PER_HOUR = 60;

/** 90 → "1h30", 480 → "8h". */
export function formatMinutes(minutes: number | null | undefined, fallback = "—"): string {
  if (minutes == null) return fallback;
  const sign = minutes < 0 ? "-" : "";
  const value = Math.abs(minutes);
  const hours = Math.floor(value / MINUTES_PER_HOUR);
  const rest = value % MINUTES_PER_HOUR;
  if (rest === 0) return `${sign}${hours}h`;
  return `${sign}${hours}h${String(rest).padStart(2, "0")}`;
}

/** Một lần log: bước và khoảng phút, khớp luật backend (module worklog: `WORKLOG_STEP`, @Min 15, @Max 960). */
export const WORKLOG_STEP_MINUTES = 15;
export const WORKLOG_MAX_MINUTES = 960;

/** Lỗi của số phút định log, để báo ngay trên form thay vì chờ server: sai bước 15 phút hoặc ngoài khoảng. */
export function worklogMinutesIssue(minutes: number): "step" | "range" | null {
  if (minutes < WORKLOG_STEP_MINUTES || minutes > WORKLOG_MAX_MINUTES) return "range";
  return minutes % WORKLOG_STEP_MINUTES === 0 ? null : "step";
}

/** Nhập "8", "1.5", "1,5" hoặc "1:30" → số phút; sai định dạng thì null. */
export function parseHours(input: string): number | null {
  const text = input.trim();
  if (!text) return null;
  const clock = /^(\d{1,3}):([0-5]\d)$/.exec(text);
  if (clock) return Number(clock[1]) * MINUTES_PER_HOUR + Number(clock[2]);
  const hours = Number(text.replace(",", "."));
  if (!Number.isFinite(hours) || hours < 0) return null;
  return Math.round(hours * MINUTES_PER_HOUR);
}

export type BoardColumn = { status: (typeof BOARD_STATUSES)[number]; cards: TaskCard[] };

export function toColumns(statuses: readonly (typeof BOARD_STATUSES)[number][], cards: TaskCard[]): BoardColumn[] {
  return statuses.map((status) => ({ status, cards: cards.filter((card) => card.status === status) }));
}

/**
 * Ô tìm trên Bảng (lọc ngay trên máy, không gọi API): khớp mã hoặc tiêu đề, không phân biệt hoa thường và dấu, nên gõ
 * "trien khai" vẫn ra "Triển khai". `text` rỗng thì giữ mọi thẻ.
 */
export function matchesCardSearch(card: Pick<TaskCard, "key" | "title">, text: string): boolean {
  const needle = foldText(text);
  if (!needle) return true;
  return foldText(card.key).includes(needle) || foldText(card.title).includes(needle);
}

export const BOARD_DUE_FILTERS = ["overdue", "soon", "noDue"] as const;
export type BoardDueFilter = (typeof BOARD_DUE_FILTERS)[number];

/** Khớp một lựa chọn trong mỗi nhóm và khớp tất cả các nhóm đang lọc. */
export function matchesBoardFilters(
  card: Pick<TaskCard, "key" | "title" | "priority" | "dueDate" | "status" | "overdue">,
  filters: { search: string; priorities: readonly TaskPriority[]; due: readonly BoardDueFilter[] },
  today: string,
): boolean {
  if (!matchesCardSearch(card, filters.search)) return false;
  if (filters.priorities.length && !filters.priorities.includes(card.priority)) return false;
  if (!filters.due.length) return true;
  const tone = dueTone(card, today) ?? "noDue";
  return filters.due.some((option) => option === tone);
}

/** Hạn còn từ chừng này ngày trở xuống thì chip hạn trên Board chuyển vàng cam. */
export const DUE_SOON_DAYS = 2;

export type DueTone = "done" | "overdue" | "soon" | "normal";

/** Chip hạn trên Board: xong = xanh lá, trễ = đỏ, còn ≤ 2 ngày = vàng cam, còn lại xám; không có hạn thì null. */
export function dueTone(card: Pick<TaskCard, "dueDate" | "status" | "overdue">, today: string): DueTone | null {
  if (!card.dueDate) return null;
  if (card.status === "DONE") return "done";
  if (card.overdue || card.dueDate < today) return "overdue";
  return daysBetween(today, card.dueDate) <= DUE_SOON_DAYS ? "soon" : "normal";
}

function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

/** Huy hiệu giờ trên thẻ: "đã log / ước lượng"; chưa ước lượng thì chỉ giờ đã log; chưa log gì thì không hiện. */
export function timeBadge(card: Pick<TaskCard, "loggedMinutes" | "estimateMinutes">): { text: string; over: boolean } | null {
  const { loggedMinutes: logged, estimateMinutes: estimate } = card;
  if (estimate != null && estimate > 0) {
    return { text: `${formatMinutes(logged)}/${formatMinutes(estimate)}`, over: logged > estimate };
  }
  return logged > 0 ? { text: formatMinutes(logged), over: false } : null;
}

export type WorkGroup = "overdue" | "thisWeek" | "later" | "noDue";

/** Gom việc của tôi theo hạn: quá hạn, tới Chủ nhật tuần này, sau đó, không có hạn. */
export function workGroup(dueDate: string | null, today: string, sunday: string): WorkGroup {
  if (!dueDate) return "noDue";
  if (dueDate < today) return "overdue";
  return dueDate <= sunday ? "thisWeek" : "later";
}

export function sundayOf(day: string): string {
  const date = new Date(`${day}T00:00:00Z`);
  const offset = (7 - date.getUTCDay()) % 7;
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

export function groupMyWork(tasks: MyWork["tasks"], today: string) {
  const sunday = sundayOf(today);
  const groups: Record<WorkGroup, MyWork["tasks"]> = { overdue: [], thisWeek: [], later: [], noDue: [] };
  for (const task of tasks) groups[workGroup(task.card.dueDate, today, sunday)].push(task);
  return groups;
}

export type LoadTone = "over" | "high" | "normal" | "low" | "notPlanned" | "off";

/** Màu ô năng lực: quá tải, gần đầy (từ 80%), bình thường, ít việc (dưới 20%), không có giờ làm. */
/**
 * Màu ô tuần của lưới năng lực theo vùng tải (workload bước 3): đỏ, vàng theo vùng; tuần xanh chưa có việc được xếp là
 * "chưa lên lịch" (không nói là rảnh); tải dưới 20% là "nhàn"; không có giờ làm (nghỉ, lễ) là "off".
 */
export function loadTone(cell: Pick<WeekCell, "capacityMinutes" | "loadMinutes" | "zone" | "flags">): LoadTone {
  if (cell.zone === "RED") return "over";
  if (cell.zone === "YELLOW") return "high";
  if (cell.capacityMinutes === 0) return "off";
  if (cell.flags.includes("NOT_PLANNED")) return "notPlanned";
  return cell.flags.includes("IDLE") ? "low" : "normal";
}

export function percent(part: number, whole: number): number {
  return whole <= 0 ? 0 : Math.min(100, Math.round((part / whole) * 100));
}

// ===== Nhóm công việc và ngày của việc (workload bước 1)

/** Phần form chịu ảnh hưởng khi chọn nhóm công việc. Cờ *Touched: PM đã tự sửa ô đó. */
export type CategoryDraft = {
  estimate: string;
  skills: TaskSkillInput[];
  estimateTouched: boolean;
  skillsTouched: boolean;
};

/** 480 → "8", 90 → "1.5": giờ để điền vào ô ước lượng. */
export function minutesToHoursText(minutes: number): string {
  return String(Math.round((minutes / MINUTES_PER_HOUR) * 100) / 100);
}

/** Giờ và kỹ năng gợi ý của nhóm, cùng dạng với form. */
export function categorySuggestion(category: Pick<WorkCategory, "defaultMinutes" | "skills">): { estimate: string; skills: TaskSkillInput[] } {
  return {
    estimate: minutesToHoursText(category.defaultMinutes),
    skills: category.skills.map((skill) => ({ skillId: skill.skillId, minLevel: skill.minLevel })),
  };
}

/** Cùng tập kỹ năng và cùng mức, không tính thứ tự. */
export function sameSkills(a: TaskSkillInput[], b: TaskSkillInput[]): boolean {
  if (a.length !== b.length) return false;
  const levels = new Map(a.map((skill) => [skill.skillId, skill.minLevel]));
  return b.every((skill) => levels.has(skill.skillId) && levels.get(skill.skillId) === skill.minLevel);
}

/** Giờ hoặc kỹ năng đang khác gợi ý của nhóm: hiện nút "Áp dụng gợi ý". */
export function differsFromSuggestion(draft: Pick<CategoryDraft, "estimate" | "skills">, category: WorkCategory): boolean {
  return parseHours(draft.estimate) !== category.defaultMinutes || !sameSkills(draft.skills, categorySuggestion(category).skills);
}

/**
 * Đổi nhóm công việc. Việc mới: điền giờ, kỹ năng của nhóm vào ô PM chưa tự sửa. Sửa việc: không tự ghi đè (PM bấm
 * "Áp dụng gợi ý" nếu muốn). Bỏ chọn nhóm: giữ nguyên.
 */
export function applyCategory(draft: CategoryDraft, category: WorkCategory | null, mode: "create" | "edit"): CategoryDraft {
  if (!category || mode === "edit") return draft;
  const suggestion = categorySuggestion(category);
  return {
    ...draft,
    estimate: draft.estimateTouched ? draft.estimate : suggestion.estimate,
    skills: draft.skillsTouched ? draft.skills : suggestion.skills,
  };
}

/** Nút "Áp dụng gợi ý": thay cả giờ và kỹ năng, coi như chưa tự sửa. */
export function applySuggestion(draft: CategoryDraft, category: WorkCategory): CategoryDraft {
  const suggestion = categorySuggestion(category);
  return { estimate: suggestion.estimate, skills: suggestion.skills, estimateTouched: false, skillsTouched: false };
}

/**
 * Nút "Áp dụng" của gợi ý AI (trợ lý phân bổ, phần A): có nhóm thì lấy giờ mặc định của nhóm; kỹ năng thay bằng kỹ
 * năng AI đoán. Kỹ năng coi như PM đã chọn (đổi nhóm sau đó không ghi đè), giờ coi như chưa tự sửa.
 * AI không đoán được kỹ năng nào thì không xoá trắng: có nhóm thì dùng kỹ năng của nhóm, không thì giữ kỹ năng đang có.
 */
export function applyAiProfile(
  draft: CategoryDraft,
  profile: {
    category: Pick<WorkCategory, "defaultMinutes" | "skills"> | null;
    skills: { skillId: string; minLevel: number | null }[];
  },
): CategoryDraft {
  const estimate = {
    estimate: profile.category ? minutesToHoursText(profile.category.defaultMinutes) : draft.estimate,
    estimateTouched: profile.category ? false : draft.estimateTouched,
  };
  if (profile.skills.length > 0) {
    return { ...estimate, skills: profile.skills.map((skill) => ({ skillId: skill.skillId, minLevel: skill.minLevel })), skillsTouched: true };
  }
  if (profile.category) {
    return { ...estimate, skills: categorySuggestion(profile.category).skills, skillsTouched: false };
  }
  return { ...estimate, skills: draft.skills, skillsTouched: draft.skillsTouched };
}

/** Ngày bắt đầu không sau hạn (chuỗi yyyy-MM-dd so sánh được trực tiếp). Thiếu một bên thì hợp lệ. */
export function dateRangeValid(start: string | null | undefined, due: string | null | undefined): boolean {
  return !start || !due || start <= due;
}

/** Ngày hiển thị của việc và ngày nào lấy theo sprint (việc để trống, backend điền theo sprint). */
export function scheduleInfo(card: Pick<TaskCard, "startDate" | "dueDate" | "scheduledStart" | "scheduledEnd">) {
  return {
    start: card.startDate ?? card.scheduledStart,
    end: card.dueDate ?? card.scheduledEnd,
    startFromSprint: !card.startDate && !!card.scheduledStart,
    endFromSprint: !card.dueDate && !!card.scheduledEnd,
  };
}

// ===== Tải khi giao việc (workload bước 3, backend README module project mục 7.2, 8.3)

/** Cảnh báo khi giao việc: null khi xanh, chưa có kết quả hoặc việc chưa lên lịch. Server không chặn. */
export type AssignWarning = { zone: "YELLOW" | "RED"; peak: LoadWeek | null; reasons: ZoneReason[] };

export function assignWarning(preview: AssignPreview | null | undefined): AssignWarning | null {
  const load = preview?.scheduled ? preview.load : null;
  if (!load || load.zone === "GREEN") return null;
  return { zone: load.zone, peak: load.peakWeek, reasons: load.reasons };
}

/** Đỏ: PM phải bấm xác nhận "Vẫn giao" trước khi lưu. Vàng chỉ cảnh báo. */
export function needsConfirm(preview: AssignPreview | null | undefined): boolean {
  return assignWarning(preview)?.zone === "RED";
}

/** 2880 → "48", 90 → "1,5": giờ để hiển thị trong câu (dấu phẩy thập phân). */
export function hoursText(minutes: number): string {
  return minutesToHoursText(minutes).replace(".", ",");
}

// ===== Gợi ý người (workload bước 4)

/** Một dòng lý do của người được gợi ý; nội dung chữ do component dịch. */
export type SuggestionLine =
  | { kind: "skills"; belowMin: boolean; unconfirmed: boolean; skills: SkillFit[] }
  | { kind: "peak"; week: LoadWeek }
  | { kind: "reason"; reason: SuggestionReason };

// Lý do phụ theo thứ tự ưu tiên. "Chưa ở dự án" không cần: danh sách đã chia nhóm trong / ngoài dự án.
const EXTRA_REASONS: SuggestionReasonCode[] = ["LEAVE_ON_DUE", "ENDS_BEFORE_START", "LEAVE_IN_RANGE", "UNSCHEDULED_WORK"];

/** Tối đa `max` dòng: kỹ năng → tuần nặng nhất → một lý do phụ (nghỉ đúng hạn, việc kết thúc trước, ngày nghỉ, việc chưa lên lịch). */
export function suggestionLines(candidate: SuggestionCandidate, max = 3): SuggestionLine[] {
  const lines: SuggestionLine[] = [];
  const codes = new Set(candidate.reasons.map((reason) => reason.code));
  if (candidate.skills.length > 0) {
    lines.push({
      kind: "skills",
      belowMin: codes.has("BELOW_MIN_LEVEL"),
      unconfirmed: codes.has("SKILL_UNCONFIRMED"),
      skills: candidate.skills,
    });
  }
  if (candidate.load.peakWeek) lines.push({ kind: "peak", week: candidate.load.peakWeek });
  for (const code of EXTRA_REASONS) {
    if (lines.length >= max) break;
    const reason = candidate.reasons.find((item) => item.code === code);
    if (reason) lines.push({ kind: "reason", reason });
  }
  return lines.slice(0, max);
}

/** "Java 3, SQL 2 (cần ≥ 3)": mức của từng kỹ năng yêu cầu; kỹ năng dưới mức ghi kèm mức tối thiểu. */
export function skillFitText(skills: SkillFit[], belowLabel: (min: number) => string): string {
  return skills
    .map((skill) => `${skill.skillName} ${skill.level}${skill.level < skill.minLevel ? ` ${belowLabel(skill.minLevel)}` : ""}`)
    .join(", ");
}

// ===== Trang quản lý nhóm công việc

export const CATEGORY_STATUSES = ["active", "inactive", "all"] as const;
export type CategoryStatus = (typeof CATEGORY_STATUSES)[number];

/** Số nhóm theo từng tab trạng thái. */
export function categoryCounts(categories: WorkCategory[]): Record<CategoryStatus, number> {
  const active = categories.filter((category) => category.active).length;
  return { active, inactive: categories.length - active, all: categories.length };
}

/** Lọc theo trạng thái và chữ (tên, mã, mô tả; không phân biệt hoa thường, dấu). */
export function filterCategories(categories: WorkCategory[], filter: { status: CategoryStatus; text: string }): WorkCategory[] {
  const needle = foldText(filter.text);
  return categories.filter((category) => {
    if (filter.status === "active" && !category.active) return false;
    if (filter.status === "inactive" && category.active) return false;
    if (!needle) return true;
    return [category.name, category.code, category.description ?? ""].some((text) => foldText(text).includes(needle));
  });
}

/** Gom theo giai đoạn đúng thứ tự vòng đời; trong giai đoạn: theo thứ tự hiển thị, nhóm ngừng dùng xuống cuối. */
export function groupByPhase(categories: WorkCategory[]): { phase: WorkPhase; items: WorkCategory[] }[] {
  return WORK_PHASES.map((phase) => ({
    phase,
    items: categories
      .filter((category) => category.phase === phase)
      .sort((a, b) => Number(b.active) - Number(a.active) || a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, "vi")),
  })).filter((group) => group.items.length > 0);
}

/** Nhóm mới đứng cuối giai đoạn của nó (danh sách luôn gom theo giai đoạn nên chỉ cần lớn hơn mọi thứ tự đang có). */
export function nextSortOrder(categories: WorkCategory[]): number {
  return Math.min(1000, categories.reduce((max, category) => Math.max(max, category.sortOrder), 0) + 1);
}

/** Giá trị form → thân request. Giờ đã kiểm ở form; kỹ năng trùng chỉ giữ một. */
export function toCategoryInput(values: {
  code: string;
  name: string;
  description: string;
  phase: WorkPhase;
  hours: string;
  skills: TaskSkillInput[];
  sortOrder?: number;
}): WorkCategoryInput {
  const seen = new Set<string>();
  return {
    code: values.code.trim().toUpperCase(),
    name: values.name.trim(),
    description: values.description.trim() || null,
    phase: values.phase,
    defaultMinutes: parseHours(values.hours) ?? 0,
    sortOrder: values.sortOrder,
    skills: values.skills
      .filter((skill) => !seen.has(skill.skillId) && seen.add(skill.skillId))
      .map((skill) => ({ skillId: skill.skillId, minLevel: skill.minLevel ?? 1 })),
  };
}

/**
 * Thời gian hoàn thành TB (giờ đồng hồ, tính cả đêm và ngày nghỉ, từ lúc bắt đầu làm tới lúc xong). Từ 24 giờ hiện theo
 * ngày lịch để khỏi đọc nhầm thành giờ làm việc.
 */
export function cycleDisplay(hours: number): { unit: "hours" | "days"; value: number } {
  return hours >= 24 ? { unit: "days", value: Math.round((hours / 24) * 10) / 10 } : { unit: "hours", value: Math.round(hours * 10) / 10 };
}

/** Sai số ước lượng = (giờ log − ước lượng) ÷ ước lượng. Lệch dưới 5% coi như khớp. */
export function estimateDirection(rate: number): "over" | "under" | "match" {
  if (Math.abs(rate) < 0.05) return "match";
  return rate > 0 ? "over" : "under";
}
