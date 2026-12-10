import { describe, expect, it } from "vitest";
import {
  cycleDisplay,
  estimateDirection,
  groupSkillOptions,
  categoryCounts,
  filterCategories,
  groupByPhase,
  nextSortOrder,
  toCategoryInput,
  applyAiProfile,
  assignWarning,
  hoursText,
  needsConfirm,
  applyCategory,
  applySuggestion,
  dateRangeValid,
  differsFromSuggestion,
  dueTone,
  formatMinutes,
  groupMyWork,
  loadTone,
  matchesBoardFilters,
  matchesCardSearch,
  minutesToHoursText,
  parseHours,
  worklogMinutesIssue,
  percent,
  scheduleInfo,
  skillFitText,
  suggestionLines,
  sundayOf,
  timeBadge,
  toColumns,
  workGroup,
  type CategoryDraft,
} from "./work-rules";
import {
  BOARD_STATUSES,
  type AssignPreview,
  type LoadSummary,
  type MyWork,
  type SuggestionCandidate,
  type TaskCard,
  type SkillOption,
  type WorkCategory,
} from "./work-types";

describe("formatMinutes", () => {
  it("hiện giờ và phút", () => {
    expect(formatMinutes(480)).toBe("8h");
    expect(formatMinutes(90)).toBe("1h30");
    expect(formatMinutes(-60)).toBe("-1h");
    expect(formatMinutes(null)).toBe("—");
  });
});

describe("parseHours", () => {
  it("nhận nhiều cách nhập", () => {
    expect(parseHours("8")).toBe(480);
    expect(parseHours("1.5")).toBe(90);
    expect(parseHours("1,5")).toBe(90);
    expect(parseHours("1:30")).toBe(90);
  });
  it("trả null khi sai", () => {
    expect(parseHours("")).toBeNull();
    expect(parseHours("abc")).toBeNull();
    expect(parseHours("-1")).toBeNull();
  });
});

describe("worklogMinutesIssue", () => {
  it("bước 15 phút, từ 15 phút đến 16 giờ", () => {
    expect(worklogMinutesIssue(60)).toBeNull();
    expect(worklogMinutesIssue(75)).toBeNull();
    expect(worklogMinutesIssue(960)).toBeNull();
    expect(worklogMinutesIssue(66)).toBe("step");
    expect(worklogMinutesIssue(0)).toBe("range");
    expect(worklogMinutesIssue(975)).toBe("range");
  });
});

describe("gom việc theo hạn", () => {
  // 06/11/2026 là thứ Sáu, Chủ nhật tuần đó là 08/11.
  it("tìm Chủ nhật", () => {
    expect(sundayOf("2026-11-06")).toBe("2026-11-08");
    expect(sundayOf("2026-11-08")).toBe("2026-11-08");
  });
  it("xếp đúng nhóm", () => {
    expect(workGroup(null, "2026-11-06", "2026-11-08")).toBe("noDue");
    expect(workGroup("2026-11-05", "2026-11-06", "2026-11-08")).toBe("overdue");
    expect(workGroup("2026-11-08", "2026-11-06", "2026-11-08")).toBe("thisWeek");
    expect(workGroup("2026-11-09", "2026-11-06", "2026-11-08")).toBe("later");
  });
  it("gom cả danh sách", () => {
    const task = (dueDate: string | null) => ({ card: { dueDate } }) as MyWork["tasks"][number];
    const groups = groupMyWork([task("2026-11-01"), task(null)], "2026-11-06");
    expect(groups.overdue).toHaveLength(1);
    expect(groups.noDue).toHaveLength(1);
  });
});

describe("loadTone", () => {
  it("theo tỉ lệ tải", () => {
    expect(loadTone({ capacityMinutes: 1920, loadMinutes: 2600, zone: "RED", flags: ["OVERLOADED"] })).toBe("over");
    expect(loadTone({ capacityMinutes: 2400, loadMinutes: 2880, zone: "YELLOW", flags: ["OVERLOADED"] })).toBe("high");
    expect(loadTone({ capacityMinutes: 2400, loadMinutes: 1000, zone: "GREEN", flags: [] })).toBe("normal");
    expect(loadTone({ capacityMinutes: 2400, loadMinutes: 100, zone: "GREEN", flags: ["IDLE"] })).toBe("low");
    // Sau hạn xa nhất của các việc đã lên lịch: chưa lên lịch, không phải rảnh
    expect(loadTone({ capacityMinutes: 2400, loadMinutes: 0, zone: "GREEN", flags: ["NOT_PLANNED"] })).toBe("notPlanned");
    expect(loadTone({ capacityMinutes: 0, loadMinutes: 0, zone: "GREEN", flags: ["ON_LEAVE"] })).toBe("off");
    expect(loadTone({ capacityMinutes: 0, loadMinutes: 60, zone: "RED", flags: ["OVERLOADED"] })).toBe("over");
  });
});

describe("cột board", () => {
  it("chia thẻ theo trạng thái", () => {
    const cards = [{ status: "TODO" }, { status: "DONE" }] as TaskCard[];
    const columns = toColumns(BOARD_STATUSES, cards);
    expect(columns).toHaveLength(4);
    expect(columns[0].cards).toHaveLength(1);
    expect(columns[1].cards).toHaveLength(0);
  });
});

describe("dueTone", () => {
  const card = (dueDate: string | null, status: TaskCard["status"] = "TODO", overdue = false) => ({ dueDate, status, overdue });
  it("tô chip hạn theo trạng thái và số ngày còn lại", () => {
    expect(dueTone(card(null), "2026-12-01")).toBeNull();
    expect(dueTone(card("2026-11-20", "DONE", true), "2026-12-01")).toBe("done");
    expect(dueTone(card("2026-11-30"), "2026-12-01")).toBe("overdue");
    expect(dueTone(card("2026-12-01"), "2026-12-01")).toBe("soon");
    expect(dueTone(card("2026-12-03"), "2026-12-01")).toBe("soon");
    expect(dueTone(card("2026-12-04"), "2026-12-01")).toBe("normal");
  });
});

describe("timeBadge", () => {
  it("hiện giờ đã log trên ước lượng, báo vượt", () => {
    expect(timeBadge({ loggedMinutes: 240, estimateMinutes: 480 })).toEqual({ text: "4h/8h", over: false });
    expect(timeBadge({ loggedMinutes: 540, estimateMinutes: 480 })).toEqual({ text: "9h/8h", over: true });
    expect(timeBadge({ loggedMinutes: 90, estimateMinutes: null })).toEqual({ text: "1h30", over: false });
    expect(timeBadge({ loggedMinutes: 0, estimateMinutes: null })).toBeNull();
  });
});

describe("percent", () => {
  it("không vượt 100 và không chia cho 0", () => {
    expect(percent(50, 200)).toBe(25);
    expect(percent(300, 200)).toBe(100);
    expect(percent(1, 0)).toBe(0);
  });
});

const API: WorkCategory = {
  id: "c1",
  code: "API",
  name: "API nghiệp vụ",
  description: null,
  phase: "DEVELOPMENT",
  defaultMinutes: 480,
  sortOrder: 4,
  active: true,
  skills: [
    { skillId: "java", minLevel: 2 },
    { skillId: "sql", minLevel: 2 },
  ],
  taskCount: 0,
};
const EMPTY: CategoryDraft = { estimate: "", skills: [], estimateTouched: false, skillsTouched: false };

describe("work categories", () => {
  it("fills hours and skills of a new task", () => {
    const next = applyCategory(EMPTY, API, "create");
    expect(next.estimate).toBe("8");
    expect(next.skills).toEqual([
      { skillId: "java", minLevel: 2 },
      { skillId: "sql", minLevel: 2 },
    ]);
  });

  it("keeps what the PM typed", () => {
    const typed = { ...EMPTY, estimate: "40", estimateTouched: true };
    const next = applyCategory(typed, API, "create");
    expect(next.estimate).toBe("40");
    expect(next.skills).toHaveLength(2);
  });

  it("never overwrites an existing task, only offers the suggestion", () => {
    const existing = { ...EMPTY, estimate: "16", skills: [{ skillId: "java", minLevel: 3 }] };
    expect(applyCategory(existing, API, "edit")).toEqual(existing);
    expect(differsFromSuggestion(existing, API)).toBe(true);
    const applied = applySuggestion(existing, API);
    expect(differsFromSuggestion(applied, API)).toBe(false);
  });

  it("compares skills regardless of order", () => {
    const draft = { estimate: "8", skills: [{ skillId: "sql", minLevel: 2 }, { skillId: "java", minLevel: 2 }] };
    expect(differsFromSuggestion(draft, API)).toBe(false);
    expect(differsFromSuggestion({ ...draft, skills: [{ skillId: "sql", minLevel: 2 }, { skillId: "java", minLevel: null }] }, API)).toBe(true);
  });

  it("applies an AI profile: category hours, AI skills, and later category changes keep those skills", () => {
    const typed = { ...EMPTY, estimate: "40", estimateTouched: true, skills: [{ skillId: "sql", minLevel: 3 }] };
    const profile = {
      category: { ...API, defaultMinutes: 720 },
      skills: [
        { skillId: "react", minLevel: 3 },
        { skillId: "ts", minLevel: null },
      ],
    };
    const next = applyAiProfile(typed, profile);
    expect(next.estimate).toBe("12");
    expect(next.estimateTouched).toBe(false);
    expect(next.skills).toEqual([
      { skillId: "react", minLevel: 3 },
      { skillId: "ts", minLevel: null },
    ]);
    expect(applyCategory(next, API, "create").skills).toEqual(next.skills);
  });

  it("an AI profile without a category keeps the estimate the PM typed", () => {
    const typed = { ...EMPTY, estimate: "6", estimateTouched: true };
    const next = applyAiProfile(typed, { category: null, skills: [{ skillId: "java", minLevel: 2 }] });
    expect(next.estimate).toBe("6");
    expect(next.estimateTouched).toBe(true);
    expect(next.skills).toEqual([{ skillId: "java", minLevel: 2 }]);
  });

  it("an AI profile with a category but no skills uses the category skills instead of clearing them", () => {
    const typed = { ...EMPTY, skills: [{ skillId: "react", minLevel: 2 }], skillsTouched: true };
    const next = applyAiProfile(typed, { category: API, skills: [] });
    expect(next.estimate).toBe("8");
    expect(next.skills).toEqual([
      { skillId: "java", minLevel: 2 },
      { skillId: "sql", minLevel: 2 },
    ]);
    expect(next.skillsTouched).toBe(false);
  });

  it("an AI profile with neither category nor skills keeps the current skills", () => {
    const typed = { ...EMPTY, estimate: "6", estimateTouched: true, skills: [{ skillId: "react", minLevel: 2 }], skillsTouched: true };
    expect(applyAiProfile(typed, { category: null, skills: [] })).toEqual(typed);
  });

  it("writes hours for the estimate box", () => {
    expect(minutesToHoursText(480)).toBe("8");
    expect(minutesToHoursText(90)).toBe("1.5");
  });
});

describe("task dates", () => {
  it("rejects a start after the due date", () => {
    expect(dateRangeValid("2026-04-10", "2026-04-08")).toBe(false);
    expect(dateRangeValid("2026-04-08", "2026-04-08")).toBe(true);
    expect(dateRangeValid(null, "2026-04-08")).toBe(true);
  });

  it("tells which dates come from the sprint", () => {
    expect(scheduleInfo({ startDate: null, dueDate: "2026-04-09", scheduledStart: "2026-04-06", scheduledEnd: "2026-04-09" })).toEqual({
      start: "2026-04-06",
      end: "2026-04-09",
      startFromSprint: true,
      endFromSprint: false,
    });
    expect(scheduleInfo({ startDate: null, dueDate: null, scheduledStart: null, scheduledEnd: null })).toEqual({
      start: null,
      end: null,
      startFromSprint: false,
      endFromSprint: false,
    });
  });
});

describe("cảnh báo tải khi giao việc", () => {
  const load = (zone: LoadSummary["zone"]): LoadSummary => ({
    zone,
    reasons: zone === "GREEN" ? [] : ["WEEK_OVER_CAPACITY"],
    peakWeek: { weekStart: "2026-11-23", capacityMinutes: 2400, loadMinutes: zone === "GREEN" ? 1920 : 2880, percent: zone === "GREEN" ? 80 : 120, zone },
    unscheduledMinutes: 0,
    weeks: [],
  });
  const preview = (zone: LoadSummary["zone"]): AssignPreview => ({ scheduled: true, load: load(zone) });

  it("xanh, chưa có kết quả hoặc việc chưa lên lịch thì không cảnh báo", () => {
    expect(assignWarning(preview("GREEN"))).toBeNull();
    expect(assignWarning(undefined)).toBeNull();
    expect(assignWarning({ scheduled: false, load: null })).toBeNull();
  });

  it("vàng chỉ cảnh báo, đỏ phải xác nhận; server không chặn", () => {
    expect(assignWarning(preview("YELLOW"))).toMatchObject({ zone: "YELLOW", peak: { percent: 120 } });
    expect(needsConfirm(preview("YELLOW"))).toBe(false);
    expect(needsConfirm(preview("RED"))).toBe(true);
    expect(needsConfirm(null)).toBe(false);
  });

  it("giờ hiển thị dùng dấu phẩy thập phân", () => {
    expect(hoursText(2880)).toBe("48");
    expect(hoursText(90)).toBe("1,5");
  });
});

describe("suggestionLines", () => {
  const peak = { weekStart: "2026-04-06", capacityMinutes: 2400, loadMinutes: 840, percent: 35, zone: "GREEN" as const };
  const candidate = (overrides: Partial<SuggestionCandidate> = {}): SuggestionCandidate => ({
    person: { id: "an", employeeCode: "AN", fullName: "An" },
    officeId: null,
    member: false,
    load: { zone: "GREEN", reasons: [], peakWeek: peak, unscheduledMinutes: 0, weeks: [] },
    skills: [{ skillId: "java", skillName: "Java", level: 3, minLevel: 2, confirmed: true }],
    reasons: [
      { code: "SKILLS_MATCH", taskKey: null, date: null, amount: null },
      { code: "ENDS_BEFORE_START", taskKey: null, date: "2026-04-03", amount: null },
      { code: "NOT_MEMBER", taskKey: null, date: null, amount: null },
    ],
    leaveDays: 0,
    leaveOnDue: false,
    ...overrides,
  });

  it("kỹ năng, tuần nặng nhất rồi một lý do phụ; không lặp 'chưa ở dự án'", () => {
    const lines = suggestionLines(candidate());
    expect(lines.map((line) => line.kind)).toEqual(["skills", "peak", "reason"]);
    expect(lines[2]).toMatchObject({ kind: "reason", reason: { code: "ENDS_BEFORE_START", date: "2026-04-03" } });
  });

  it("nghỉ đúng ngày hạn được ưu tiên hơn việc kết thúc trước", () => {
    const lines = suggestionLines(
      candidate({
        reasons: [
          { code: "SKILLS_MATCH", taskKey: null, date: null, amount: null },
          { code: "ENDS_BEFORE_START", taskKey: "CRM-3", date: "2026-04-03", amount: null },
          { code: "LEAVE_ON_DUE", taskKey: null, date: null, amount: null },
        ],
      }),
    );
    expect(lines[2]).toMatchObject({ reason: { code: "LEAVE_ON_DUE" } });
  });

  it("đánh dấu dưới mức và tự khai; việc không khai kỹ năng thì bỏ dòng kỹ năng", () => {
    const below = suggestionLines(
      candidate({
        reasons: [
          { code: "BELOW_MIN_LEVEL", taskKey: null, date: null, amount: null },
          { code: "SKILL_UNCONFIRMED", taskKey: null, date: null, amount: null },
        ],
      }),
    );
    expect(below[0]).toMatchObject({ kind: "skills", belowMin: true, unconfirmed: true });
    expect(suggestionLines(candidate({ skills: [], reasons: [] })).map((line) => line.kind)).toEqual(["peak"]);
  });

  it("ghi mức tối thiểu cạnh kỹ năng dưới mức", () => {
    const text = skillFitText(
      [
        { skillId: "java", skillName: "Java", level: 3, minLevel: 2, confirmed: true },
        { skillId: "sql", skillName: "SQL", level: 1, minLevel: 3, confirmed: false },
      ],
      (min) => `(cần ≥ ${min})`,
    );
    expect(text).toBe("Java 3, SQL 1 (cần ≥ 3)");
  });
});

describe("trang quản lý nhóm công việc", () => {
  const make = (patch: Partial<WorkCategory>): WorkCategory => ({ ...API, ...patch });
  const list = [
    make({ id: "a", code: "API", name: "API nghiệp vụ", sortOrder: 4 }),
    make({ id: "b", code: "TESTING", name: "Kiểm thử", phase: "TESTING_OPERATIONS", sortOrder: 8 }),
    make({ id: "c", code: "OLD", name: "Màn hình cũ", sortOrder: 1, active: false }),
    make({ id: "d", code: "REQUIREMENT", name: "Phân tích yêu cầu", phase: "ANALYSIS_DESIGN", sortOrder: 1, description: "Viết đặc tả" }),
    make({ id: "e", code: "MEETING", name: "Họp", phase: "MANAGEMENT_SUPPORT", sortOrder: 0 }),
  ];

  it("đếm theo trạng thái", () => {
    expect(categoryCounts(list)).toEqual({ active: 4, inactive: 1, all: 5 });
  });

  it("lọc theo trạng thái và chữ không dấu, cả mô tả", () => {
    expect(filterCategories(list, { status: "inactive", text: "" }).map((c) => c.id)).toEqual(["c"]);
    expect(filterCategories(list, { status: "all", text: "kiem thu" }).map((c) => c.id)).toEqual(["b"]);
    expect(filterCategories(list, { status: "active", text: "dac ta" }).map((c) => c.id)).toEqual(["d"]);
    expect(filterCategories(list, { status: "active", text: "old" })).toEqual([]);
  });

  it("gom theo giai đoạn đúng vòng đời, nhóm ngừng dùng cuối giai đoạn, bỏ giai đoạn trống", () => {
    const groups = groupByPhase(list);
    expect(groups.map((g) => g.phase)).toEqual(["ANALYSIS_DESIGN", "DEVELOPMENT", "TESTING_OPERATIONS", "MANAGEMENT_SUPPORT"]);
    expect(groups[1].items.map((c) => c.id)).toEqual(["a", "c"]);
    expect(groupByPhase([list[1]]).map((g) => g.phase)).toEqual(["TESTING_OPERATIONS"]);
  });

  it("nhóm mới xếp sau mọi nhóm đang có, không quá 1000", () => {
    expect(nextSortOrder(list)).toBe(9);
    expect(nextSortOrder([])).toBe(1);
    expect(nextSortOrder([make({ sortOrder: 1000 })])).toBe(1000);
  });

  it("đổi form thành request: mã viết hoa, giờ ra phút, mô tả rỗng thành null, bỏ kỹ năng trùng", () => {
    expect(
      toCategoryInput({
        code: " mobile_screen ",
        name: " Màn hình di động ",
        description: "  ",
        phase: "DEVELOPMENT",
        hours: "1:30",
        sortOrder: 11,
        skills: [
          { skillId: "java", minLevel: 3 },
          { skillId: "java", minLevel: 2 },
          { skillId: "react", minLevel: null },
        ],
      }),
    ).toEqual({
      code: "MOBILE_SCREEN",
      name: "Màn hình di động",
      description: null,
      phase: "DEVELOPMENT",
      defaultMinutes: 90,
      sortOrder: 11,
      skills: [
        { skillId: "java", minLevel: 3 },
        { skillId: "react", minLevel: 1 },
      ],
    });
  });
});

describe("ô thêm kỹ năng", () => {
  const skill = (id: string, name: string, category: string, active = true): SkillOption => ({ id, name, category, active });
  const options = [
    skill("1", "Spring Boot", "FRAMEWORK"),
    skill("2", "Java", "PROGRAMMING_LANGUAGE"),
    skill("3", "React", "FRAMEWORK"),
    skill("4", "Tiếng Anh", "FOREIGN_LANGUAGE"),
    skill("5", "COBOL", "PROGRAMMING_LANGUAGE", false),
    skill("6", "Lạ", "NEW_KIND"),
  ];

  it("gom theo loại theo thứ tự trang Kỹ năng, loại lạ cuối, trong loại theo tên; bỏ kỹ năng ngừng dùng", () => {
    const groups = groupSkillOptions(options, new Set(), "");
    expect(groups.map((g) => g.category)).toEqual(["PROGRAMMING_LANGUAGE", "FRAMEWORK", "FOREIGN_LANGUAGE", "NEW_KIND"]);
    expect(groups[0].items.map((o) => o.name)).toEqual(["Java"]);
    expect(groups[1].items.map((o) => o.name)).toEqual(["React", "Spring Boot"]);
  });

  it("bỏ kỹ năng đã chọn, lọc theo tên không dấu, không khớp thì rỗng", () => {
    expect(groupSkillOptions(options, new Set(["3"]), "").find((g) => g.category === "FRAMEWORK")?.items.map((o) => o.id)).toEqual(["1"]);
    expect(groupSkillOptions(options, new Set(), "tieng").flatMap((g) => g.items.map((o) => o.id))).toEqual(["4"]);
    expect(groupSkillOptions(options, new Set(), " JAV ").flatMap((g) => g.items.map((o) => o.id))).toEqual(["2"]);
    expect(groupSkillOptions(options, new Set(), "xyz")).toEqual([]);
  });
});

describe("ô tìm trên Bảng", () => {
  const card = { key: "CLKYC-125", title: "Triển khai: thanh toán" };

  it("giữ mọi thẻ khi ô tìm trống hoặc chỉ có khoảng trắng", () => {
    expect(matchesCardSearch(card, "")).toBe(true);
    expect(matchesCardSearch(card, "   ")).toBe(true);
  });

  it("khớp tiêu đề không dấu, không phân biệt hoa thường", () => {
    expect(matchesCardSearch(card, "trien KHAI")).toBe(true);
    expect(matchesCardSearch(card, "thanh toán")).toBe(true);
  });

  it("khớp mã việc", () => {
    expect(matchesCardSearch(card, "clkyc-125")).toBe(true);
  });

  it("không khớp thì bỏ thẻ", () => {
    expect(matchesCardSearch(card, "phân quyền")).toBe(false);
  });
});

describe("bộ lọc trên Bảng", () => {
  const today = "2026-12-08";
  const card = {
    key: "CLKYC-125", title: "Triển khai", priority: "HIGH", dueDate: "2026-12-10", status: "TODO", overdue: false,
  } satisfies Pick<TaskCard, "key" | "title" | "priority" | "dueDate" | "status" | "overdue">;
  const empty = { search: "", priorities: [], due: [] };

  it("giữ thẻ khi chưa chọn bộ lọc", () => {
    expect(matchesBoardFilters(card, empty, today)).toBe(true);
  });

  it("khớp một lựa chọn trong mỗi nhóm và phải khớp cả ô tìm", () => {
    const filters = { search: "trien khai", priorities: ["URGENT", "HIGH"], due: ["overdue", "soon"] } as const;
    expect(matchesBoardFilters(card, filters, today)).toBe(true);
    expect(matchesBoardFilters({ ...card, priority: "LOW" }, filters, today)).toBe(false);
    expect(matchesBoardFilters({ ...card, dueDate: null }, filters, today)).toBe(false);
    expect(matchesBoardFilters({ ...card, title: "Thanh toán" }, filters, today)).toBe(false);
  });

  it("lọc quá hạn theo ngày hoặc cờ quá hạn có sẵn", () => {
    const filters = { ...empty, due: ["overdue"] } as const;
    expect(matchesBoardFilters({ ...card, dueDate: "2026-12-07" }, filters, today)).toBe(true);
    expect(matchesBoardFilters({ ...card, overdue: true }, filters, today)).toBe(true);
    expect(matchesBoardFilters(card, filters, today)).toBe(false);
  });

  it("khớp hạn hôm nay và trong hai ngày tới, bỏ việc đã xong có hạn", () => {
    const filters = { ...empty, due: ["soon", "overdue"] } as const;
    expect(matchesBoardFilters({ ...card, dueDate: today }, filters, today)).toBe(true);
    expect(matchesBoardFilters(card, filters, today)).toBe(true);
    expect(matchesBoardFilters({ ...card, dueDate: "2026-12-11" }, filters, today)).toBe(false);
    expect(matchesBoardFilters({ ...card, status: "DONE", overdue: true }, filters, today)).toBe(false);
  });

  it("chỉ khớp việc thiếu ngày khi lọc không có hạn, kể cả việc đã xong", () => {
    const filters = { ...empty, due: ["noDue"] } as const;
    expect(matchesBoardFilters({ ...card, status: "DONE", dueDate: null }, filters, today)).toBe(true);
    expect(matchesBoardFilters({ ...card, status: "DONE" }, filters, today)).toBe(false);
  });
});

describe("chỉ số giao việc", () => {
  it("shows cycle time in calendar days from one day up", () => {
    expect(cycleDisplay(235.4)).toEqual({ unit: "days", value: 9.8 });
    expect(cycleDisplay(24)).toEqual({ unit: "days", value: 1 });
    expect(cycleDisplay(7.25)).toEqual({ unit: "hours", value: 7.3 });
  });

  it("reads the estimate error as more, less or about the same as estimated", () => {
    expect(estimateDirection(9.09)).toBe("over");
    expect(estimateDirection(-0.2)).toBe("under");
    expect(estimateDirection(0.04)).toBe("match");
    expect(estimateDirection(-0.049)).toBe("match");
  });
});
