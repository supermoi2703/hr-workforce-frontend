import { describe, expect, it } from "vitest";
import {
  attentionCounts,
  availableTabs,
  benchByDepartment,
  byAttention,
  billableSplit,
  change,
  filtersFromSearchParams,
  filtersToSearchParams,
  foldParts,
  heatLevel,
  leaveParts,
  lastTwo,
  resolveTab,
  resourceRange,
  visibleDepartments,
  visibleProjects,
  weekAverage,
  weekDays,
  withSeriesColors,
} from "./rules";
import type { BenchPerson, DepartmentLoad, PersonUtilization, ProjectLoad } from "./types";

const OFFICE = "0193a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b";

describe("bộ lọc trên URL", () => {
  it("đọc giá trị hợp lệ, bỏ giá trị lạ", () => {
    expect(filtersFromSearchParams(new URLSearchParams(`officeId=${OFFICE}&departmentId=abc&weeks=12`))).toEqual({
      officeId: OFFICE,
      departmentId: undefined,
      weeks: 12,
    });
    expect(filtersFromSearchParams(new URLSearchParams("weeks=7")).weeks).toBe(8);
  });

  it("không ghi giá trị mặc định", () => {
    expect(filtersToSearchParams({ weeks: 8 }).toString()).toBe("");
    expect(filtersToSearchParams({ officeId: OFFICE, weeks: 4 }).toString()).toBe(`officeId=${OFFICE}&weeks=4`);
  });
});

describe("khoảng ngày", () => {
  it("bắt đầu từ thứ Hai của tuần, đủ số tuần", () => {
    // 13/11/2026 là thứ Sáu
    expect(resourceRange("2026-11-13", 8)).toEqual({ from: "2026-11-09", to: "2027-01-03" });
    // Chủ nhật thuộc tuần bắt đầu thứ Hai trước đó
    expect(resourceRange("2026-11-15", 4)).toEqual({ from: "2026-11-09", to: "2026-12-06" });
  });

  it("liệt kê 7 ngày của tuần, qua được ranh giới tháng", () => {
    expect(weekDays("2026-11-30")).toEqual([
      "2026-11-30",
      "2026-12-01",
      "2026-12-02",
      "2026-12-03",
      "2026-12-04",
      "2026-12-05",
      "2026-12-06",
    ]);
  });
});

describe("biểu đồ", () => {
  it("bậc màu heatmap theo % và trần", () => {
    expect([null, 0, 30, 70, 90, 100, 120].map((value) => heatLevel(value, 100))).toEqual([null, 0, 1, 2, 3, 4, "over"]);
  });

  it("thanh tính phí luôn cộng đủ 100", () => {
    expect(billableSplit(70, 50)).toEqual({ billable: 50, nonBillable: 20, free: 30 });
    expect(billableSplit(120, 80)).toEqual({ billable: 80, nonBillable: 20, free: 0 });
    expect(billableSplit(0, 0)).toEqual({ billable: 0, nonBillable: 0, free: 100 });
  });
});

describe("tab", () => {
  it("nhân viên chỉ có Của tôi; người quản lý có Tổng quan ở đầu", () => {
    expect(availableTabs(["ME"])).toEqual(["me"]);
    expect(availableTabs(["ME", "TEAM", "RESOURCES"])).toEqual(["overview", "resources", "team", "me"]);
    expect(availableTabs(["ME", "HR", "RESOURCES"])).toEqual(["overview", "resources", "hr", "me"]);
  });

  it("tab trên URL không được xem thì về tab đầu", () => {
    expect(resolveTab("hr", ["overview", "team", "me"])).toBe("overview");
    expect(resolveTab("team", ["overview", "team", "me"])).toBe("team");
    expect(resolveTab(undefined, ["me"])).toBe("me");
  });

  it("đọc / ghi tab trên URL", () => {
    expect(filtersFromSearchParams(new URLSearchParams("tab=hr")).tab).toBe("hr");
    expect(filtersFromSearchParams(new URLSearchParams("tab=x")).tab).toBeUndefined();
    expect(filtersToSearchParams({ tab: "team", weeks: 8 }).toString()).toBe("tab=team");
  });
});

describe("so sánh và donut", () => {
  it("chênh lệch có hướng; thiếu số thì null", () => {
    expect(change(5, 8)).toEqual({ value: 3, direction: "up" });
    expect(change(8, 5)).toEqual({ value: -3, direction: "down" });
    expect(change(4, 4)).toEqual({ value: 0, direction: "flat" });
    expect(change(null, 4)).toBeNull();
    expect(lastTwo([1, 2, 3])).toEqual({ previous: 2, current: 3 });
    expect(lastTwo([7])).toEqual({ previous: null, current: 7 });
  });

  it("màu gắn theo nhóm, không đổi khi nhóm khác bằng 0", () => {
    const parts = withSeriesColors([
      { key: "a", label: "A", value: 0 },
      { key: "b", label: "B", value: 3 },
    ]);
    expect(foldParts(parts, 6, "Khác")).toEqual([{ key: "b", label: "B", value: 3, color: "var(--chart-3)" }]);
  });

  it("quá số phần thì gộp phần nhỏ thành Khác, giữ thứ tự gốc", () => {
    const parts = withSeriesColors(
      [5, 1, 4, 2, 3].map((value, index) => ({ key: `k${index}`, label: `K${index}`, value })),
    );
    expect(foldParts(parts, 3, "Khác").map((part) => [part.key, part.value])).toEqual([
      ["k0", 5],
      ["k2", 4],
      ["other", 6],
    ]);
  });
});

describe("weekAverage", () => {
  it("bỏ tuần null, làm tròn", () => {
    expect(weekAverage([null, 50, 75, null, 76])).toBe(67);
    expect(weekAverage([null, null])).toBeNull();
  });
});

describe("leaveParts", () => {
  it("bốn đoạn cộng lại đủ phép cả năm", () => {
    const parts = leaveParts({ annualDays: 12, accrued: 11, used: 2, held: 1, available: 8 });
    expect(parts).toEqual([
      { key: "used", days: 2 },
      { key: "held", days: 1 },
      { key: "available", days: 8 },
      { key: "notYet", days: 1 },
    ]);
    expect(parts.reduce((sum, part) => sum + part.days, 0)).toBe(12);
  });

  it("còn dùng được không âm", () => {
    expect(leaveParts({ annualDays: 12, accrued: 12, used: 13, held: 0, available: -1 })[2].days).toBe(0);
  });
});

describe("byAttention / attentionCounts", () => {
  const member = (id: string, plannedPercent: number, zone: PersonUtilization["zone"], bench = false) =>
    ({ person: { id }, plannedPercent, zone, bench }) as PersonUtilization;
  const members = [
    member("bench", 0, "GREEN", true),
    member("busy", 95, "GREEN"),
    member("yellow", 110, "YELLOW"),
    member("light", 40, "GREEN"),
    member("red", 80, "RED"),
  ];

  it("quá tải trước, rồi cần thỏa thuận, rồi % kế hoạch giảm dần", () => {
    expect(byAttention(members).map((m) => m.person.id)).toEqual(["red", "yellow", "busy", "light", "bench"]);
    expect(members[0].person.id).toBe("bench"); // không đổi mảng gốc
  });

  it("đếm theo nhãn", () => {
    expect(attentionCounts(members)).toEqual({ overloaded: 1, needsAgreement: 1, bench: 1 });
  });
});

describe("visibleProjects / visibleDepartments", () => {
  const project = (code: string, fte: number): ProjectLoad => ({ projectId: code, code, name: code, billable: true, people: 1, fte });
  const department = (name: string, plannedPercent: number, actualPercent: number | null): DepartmentLoad => ({
    department: { id: name, code: name, name },
    people: 1,
    plannedPercent,
    actualPercent,
    weeks: [],
  });

  it("bỏ dự án FTE 0", () => {
    expect(visibleProjects([project("A", 0.4), project("B", 0)]).map((p) => p.code)).toEqual(["A"]);
  });

  it("bỏ phòng kế hoạch và thực tế đều 0, đếm số phòng bị bỏ", () => {
    const { shown, zero } = visibleDepartments([
      department("KD", 0, null),
      department("PT", 3, 5),
      department("KT", 0, 4),
      department("BGD", 0, 0),
    ]);
    expect(shown.map((row) => row.department?.name)).toEqual(["PT", "KT"]);
    expect(zero).toBe(2);
  });
});

describe("benchByDepartment", () => {
  const person = (id: string, department: string | null): BenchPerson => ({
    person: {
      id,
      employeeCode: id,
      fullName: id,
      department: department ? { id: department, code: department, name: department } : null,
      office: null,
    },
    skills: [],
    unscheduledMinutes: 0,
  });

  it("đếm theo phòng, nhiều trước, phòng trống gộp một nhóm", () => {
    const groups = benchByDepartment(
      [person("1", "Kế toán"), person("2", "Kinh doanh"), person("3", "Kinh doanh"), person("4", null)],
      "Chưa có phòng",
    );
    expect(groups).toEqual([
      { key: "Kinh doanh", label: "Kinh doanh", count: 2 },
      { key: "none", label: "Chưa có phòng", count: 1 },
      { key: "Kế toán", label: "Kế toán", count: 1 },
    ]);
  });
});
