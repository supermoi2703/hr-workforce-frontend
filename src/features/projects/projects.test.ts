import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api/errors";
import { getProjectError, isStaleProjectError } from "./error-messages";
import {
  allocatedEmployeeIds,
  canCreateProject,
  cardProgress,
  creatableDepartments,
  currentManager,
  deadlineState,
  filtersFromSearchParams,
  filtersToSearchParams,
  hasHiddenLoad,
  PROJECT_CODE_PATTERN,
} from "./rules";
import type { ProjectMember, ProjectRole } from "./types";

const ID = "01a139a9-0000-7000-8000-000000000001";
/** minutes: giờ mỗi tuần ở dự án (phút); null = không được xem. */
const member = (role: ProjectRole, id: string, minutes: number | null, toDate: string | null = null): ProjectMember => ({
  employee: { id, employeeCode: id, fullName: id },
  role,
  projectMinutesPerWeek: minutes,
  zone: minutes === null ? null : "GREEN",
  fromDate: "2026-01-01",
  toDate,
});

describe("PROJECT_CODE_PATTERN", () => {
  it("khớp luật mã dự án của backend", () => {
    expect(PROJECT_CODE_PATTERN.test("HRM")).toBe(true);
    expect(PROJECT_CODE_PATTERN.test("hiring2026")).toBe(true);
    expect(PROJECT_CODE_PATTERN.test("A")).toBe(false);
    expect(PROJECT_CODE_PATTERN.test("1ABC")).toBe(false);
    expect(PROJECT_CODE_PATTERN.test("ABCDEFGHIJK")).toBe(false);
    expect(PROJECT_CODE_PATTERN.test("A-B")).toBe(false);
  });
});

describe("bộ lọc trên URL", () => {
  it("đọc rồi ghi lại không đổi", () => {
    const query = `mine=1&q=hrm&stage=ENDING_SOON&type=ODC&departmentId=${ID}`;
    expect(filtersToSearchParams(filtersFromSearchParams(new URLSearchParams(query))).toString()).toBe(query);
  });
  it("bỏ qua giá trị lạ thay vì để backend trả 400", () => {
    const filters = filtersFromSearchParams(new URLSearchParams("stage=ACTIVE&type=Y&departmentId=abc&officeId=1&mine=0"));
    expect(filtersToSearchParams(filters).toString()).toBe("");
  });
});

describe("deadlineState", () => {
  const today = "2026-11-06";
  const active = (startDate: string, endDate: string | null) => ({ status: "ACTIVE" as const, startDate, endDate });

  it("chưa bắt đầu", () => {
    expect(deadlineState(active("2026-12-01", "2027-01-01"), today)).toBe("notStarted");
  });
  it("sắp hết hạn trong 14 ngày, tính cả hôm nay", () => {
    expect(deadlineState(active("2026-01-01", "2026-11-20"), today)).toBe("endingSoon");
    expect(deadlineState(active("2026-01-01", today), today)).toBe("endingSoon");
    expect(deadlineState(active("2026-01-01", "2026-11-21"), today)).toBeNull();
  });
  it("quá hạn khi đã qua ngày kết thúc mà chưa đóng", () => {
    expect(deadlineState(active("2026-01-01", "2026-11-05"), today)).toBe("overdue");
  });
  it("không có ngày kết thúc thì không cảnh báo", () => {
    expect(deadlineState(active("2026-01-01", null), today)).toBeNull();
  });
  it("dự án đã đóng không cảnh báo", () => {
    expect(deadlineState({ status: "CLOSED", startDate: "2026-01-01", endDate: "2026-02-01" }, today)).toBeNull();
  });
});

describe("phạm vi tạo dự án", () => {
  const units = [
    { id: "a", code: "A", name: "A" },
    { id: "b", code: "B", name: "B" },
  ];
  it("không có phòng nào thì không tạo được", () => {
    expect(canCreateProject(undefined)).toBe(false);
    expect(canCreateProject({ allDepartments: false, departmentIds: [] })).toBe(false);
    expect(canCreateProject({ allDepartments: false, departmentIds: ["a"] })).toBe(true);
    expect(canCreateProject({ allDepartments: true, departmentIds: [] })).toBe(true);
  });
  it("trưởng phòng chỉ chọn phòng mình, giám đốc chọn mọi phòng", () => {
    expect(creatableDepartments({ allDepartments: false, departmentIds: ["b"] }, units)).toEqual([units[1]]);
    expect(creatableDepartments({ allDepartments: true, departmentIds: [] }, units)).toEqual(units);
    expect(creatableDepartments(undefined, units)).toEqual([]);
  });
});

describe("người tham gia", () => {
  it("PM hiện tại là dòng chưa kết thúc", () => {
    const rows = [member("PM", "old", 40, "2026-08-31"), member("PM", "new", 60)];
    expect(currentManager(rows)?.employee.id).toBe("new");
  });
  it("chỉ thành viên có phân bổ bị chặn làm PM, người quan sát thì không", () => {
    expect(allocatedEmployeeIds([member("MEMBER", "m", 50), member("OBSERVER", "o", null), member("PM", "p", 50)])).toEqual(["m"]);
  });
  it("người quan sát không có tải nên không tính là bị ẩn", () => {
    expect(hasHiddenLoad([member("OBSERVER", "o", null), member("PM", "p", 50)])).toBe(false);
    expect(hasHiddenLoad([member("MEMBER", "m", null)])).toBe(true);
  });
});

describe("lỗi dự án", () => {
  const t = ((key: string) => key) as never;
  const tErrors = ((key: string) => key) as never;
  const apiError = (code: string, message: string) => new ApiError({ status: 409, code, message });

  it("nối mã nhân viên backend liệt kê vào câu dịch", () => {
    const error = apiError("PROJECT_MEMBER_OUTSIDE_DATES", "End these allocations first: NV00013, NV00014");
    expect(getProjectError(error, t, tErrors)).toBe("memberOutsideDates NV00013, NV00014");
  });
  it("vượt 100%: nối người, tổng % và ngày bắt đầu vượt", () => {
    const error = apiError("ALLOCATION_OVER_LIMIT", "Employee NV00013 would be allocated 110% from 2026-12-01");
    expect(getProjectError(error, t, tErrors)).toBe("allocationOverLimit NV00013: 110% (01/12/2026)");
    expect(getProjectError(apiError("ALLOCATION_OVER_LIMIT", "other"), t, tErrors)).toBe("allocationOverLimit");
  });
  it("dữ liệu cũ thì cần tải lại", () => {
    expect(isStaleProjectError(apiError("STALE_VERSION", "x"))).toBe(true);
    expect(isStaleProjectError(apiError("PROJECT_CODE_EXISTS", "x"))).toBe(false);
  });
});

describe("cardProgress (project list cards)", () => {
  it("hides progress when the viewer may not see project numbers", () => {
    expect(cardProgress({ taskSummary: null, status: "ACTIVE" })).toBeNull();
  });

  it("has no health without tasks", () => {
    expect(cardProgress({ taskSummary: { total: 0, done: 0, overdue: 0 }, status: "ACTIVE" })).toEqual({
      total: 0,
      done: 0,
      overdue: 0,
      percent: 0,
      health: null,
    });
  });

  it("rates health from overdue among open tasks, like the project banner", () => {
    expect(cardProgress({ taskSummary: { total: 24, done: 15, overdue: 0 }, status: "ACTIVE" })).toMatchObject({
      percent: 63,
      health: "ON_TRACK",
    });
    expect(cardProgress({ taskSummary: { total: 24, done: 15, overdue: 2 }, status: "ACTIVE" })?.health).toBe("AT_RISK");
    expect(cardProgress({ taskSummary: { total: 24, done: 15, overdue: 3 }, status: "ACTIVE" })?.health).toBe("OFF_TRACK");
  });

  it("keeps the numbers but drops health once the project is closed", () => {
    expect(cardProgress({ taskSummary: { total: 10, done: 8, overdue: 2 }, status: "CLOSED" })).toMatchObject({
      percent: 80,
      health: null,
    });
  });
});
