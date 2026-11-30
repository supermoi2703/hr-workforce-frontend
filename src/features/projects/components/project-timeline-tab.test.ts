import { describe, expect, it } from "vitest";
import type { ProjectTimeline, TimelinePerson, TimelineTask } from "../work-types";
import { groupByPerson } from "./project-timeline-tab";

const person = (id: string) => ({ person: { id, fullName: id }, role: "MEMBER", zone: null, openTaskCount: 0, remainingMinutes: 0 }) as unknown as TimelinePerson;
const task = (id: string, assigneeId: string | null, status = "TODO") => ({ id, key: id, assigneeId, status }) as unknown as TimelineTask;

const data = {
  people: [person("a"), person("b")],
  tasks: [task("1", "a"), task("2", "b"), task("3", null), task("4", "a", "DONE")],
} as unknown as ProjectTimeline;

describe("lịch dự án: nhóm theo người", () => {
  it("cả dự án: mỗi người một nhóm, việc chưa giao ở cuối", () => {
    expect(groupByPerson(data, true).map((g) => [g.key, g.tasks.map((t) => t.id)])).toEqual([
      ["a", ["1", "4"]],
      ["b", ["2"]],
      ["unassigned", ["3"]],
    ]);
  });

  it("lọc một người (mở từ trợ lý): chỉ nhóm của người đó, bỏ việc chưa giao", () => {
    expect(groupByPerson(data, false, "a").map((g) => [g.key, g.tasks.map((t) => t.id)])).toEqual([["a", ["1"]]]);
  });

  it("người không có trong lịch: không nhóm nào", () => {
    expect(groupByPerson(data, true, "x")).toEqual([]);
  });
});
