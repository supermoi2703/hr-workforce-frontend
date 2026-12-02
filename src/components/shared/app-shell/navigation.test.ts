import { HouseIcon } from "lucide-react";
import { describe, expect, it } from "vitest";
import { findNavMatch, toMenuEntries, type NavItem } from "./navigation";

const item = (id: NavItem["id"], folder?: NavItem["folder"]): NavItem => ({
  id,
  href: `/${id}`,
  icon: HouseIcon,
  folder,
});

describe("toMenuEntries", () => {
  it("gom các mục liền nhau cùng mục cha", () => {
    const entries = toMenuEntries([
      item("attendance", "workdays"),
      item("timesheets", "workdays"),
      item("leave", "leaveOvertime"),
      item("overtime", "leaveOvertime"),
    ]);
    expect(entries).toEqual([
      { kind: "folder", id: "workdays", items: [item("attendance", "workdays"), item("timesheets", "workdays")] },
      { kind: "folder", id: "leaveOvertime", items: [item("leave", "leaveOvertime"), item("overtime", "leaveOvertime")] },
    ]);
  });

  it("mục cha chỉ còn một mục thì hiện thẳng mục đó", () => {
    const entries = toMenuEntries([item("kpiMine", "kpi"), item("payslips", "pay")]);
    expect(entries).toEqual([
      { kind: "item", item: item("kpiMine", "kpi") },
      { kind: "item", item: item("payslips", "pay") },
    ]);
  });

  it("mục không có mục cha giữ nguyên thứ tự", () => {
    const entries = toMenuEntries([item("home"), item("leave", "leaveOvertime"), item("overtime", "leaveOvertime"), item("dashboard")]);
    expect(entries.map((entry) => entry.kind)).toEqual(["item", "folder", "item"]);
  });
});

describe("menu Công & Lương", () => {
  it("mọi mục của nhóm đều thuộc một mục cha", () => {
    const match = findNavMatch("/timesheets/periods");
    expect(match?.group.id).toBe("timePay");
    expect(match?.item.folder).toBe("workdays");
    expect(match?.group.items.every((navItem) => navItem.folder)).toBe(true);
  });

  it("chấm điểm thành viên và duyệt KPI không hiện cho vai trò EMPLOYEE", () => {
    const ratings = findNavMatch("/kpi/ratings")?.item;
    const reviews = findNavMatch("/kpi/reviews")?.item;
    expect(ratings?.access?.roles).toEqual(["MANAGER", "HR"]);
    expect(reviews?.access?.roles).toEqual(["MANAGER", "HR"]);
  });
});
