import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import en from "../../../messages/en.json";
import vi from "../../../messages/vi.json";
import { CountedTasks, ReviewScores } from "./components/review-content";
import type { ReviewRow, ReviewTask } from "./types";

const messages = { en: { Kpi: en.Kpi }, vi: { Kpi: vi.Kpi } };

const review: ReviewRow = {
  id: "review-1",
  employeeId: "employee-1",
  employeeCode: "NV01",
  employeeName: "An",
  status: "LOCKED",
  onTimeScore: 0.95,
  onTimeMinutes: 2280,
  taskMinutes: 2400,
  attendanceScore: 0.995,
  paidUnits: 21.9,
  standardDays: 22,
  ratingScore: 0.96,
  ratingProjects: 2,
  ratedProjects: 1,
  pmNotRated: true,
  machineCoefficient: 0.97,
  adjustedCoefficient: null,
  adjustReason: null,
  adjustedByName: null,
  finalCoefficient: 0.97,
  lockedAt: null,
  lockedByName: null,
  canAdjust: false,
  canLock: false,
  canUnlock: false,
};

function renderKpi(locale: keyof typeof messages, content: ReactNode) {
  return renderToStaticMarkup(
    <NextIntlClientProvider locale={locale} messages={messages[locale]} timeZone="Asia/Ho_Chi_Minh">
      {content}
    </NextIntlClientProvider>,
  );
}

describe("P5 KPI review wording and presentation", () => {
  it("P5-1 highlights only the KPI coefficient and shows all three components with their basis", () => {
    const markup = renderKpi("vi", <ReviewScores review={review} />);

    expect(markup).toMatch(/>Hệ số KPI<\/dt><dd[^>]*text-3xl[^>]*font-bold[^>]*>0,97<\/dd>/);
    expect(markup.match(/\b(?:text-xl|text-3xl|font-semibold|font-bold)\b/g)).toEqual(["text-3xl", "font-bold"]);
    for (const text of [
      "Đúng hạn", "38/40 giờ công việc xong đúng hạn", "0,95",
      "Chuyên cần", "21,9/22 ngày công", "0,995",
      "Điểm PM", "Đã chấm 1/2 dự án", "0,96",
      "Hệ số KPI tính từ ba thành phần trên, thành phần chưa có điểm thì không tính vào.",
    ]) {
      expect(markup).toContain(`>${text}<`);
    }
  });

  it.each([
    ["vi", "1,3/1,5 giờ công việc xong đúng hạn", "Giờ dự kiến", "1,3", "Hạn", "Dùng ước lượng"],
    ["en", "1.3/1.5 hours of work completed on time", "Estimated hours", "1.3", "Due date", "Using estimate"],
  ] as const)("P5-1 rounds hours to one decimal and formats them for %s", (locale, basis, hours, value, due, estimate) => {
    const task: ReviewTask = {
      taskId: "task-1",
      taskKey: "HR-1",
      projectCode: "HR",
      baselineMinutes: 76,
      noBaseline: true,
      baselineDueDate: "2026-11-12",
      completedAt: null,
      onTime: true,
    };
    const scores = renderKpi(locale, <ReviewScores review={{ ...review, onTimeMinutes: 76, taskMinutes: 90 }} />);
    const table = renderKpi(locale, <CountedTasks tasks={[task]} />);

    expect(scores).toContain(basis);
    for (const text of [hours, value, due, estimate]) {
      expect(table).toContain(`>${text}<`);
    }
  });

  it("P5-2 shows system and manager values and the reason only when a coefficient was adjusted", () => {
    const adjustment = { adjustReason: "Bổ sung kết quả", adjustedByName: "Quản lý A" };
    const unadjusted = renderKpi("vi", <ReviewScores review={{ ...review, ...adjustment }} />);
    const adjusted = renderKpi("vi", <ReviewScores review={{
      ...review, ...adjustment, adjustedCoefficient: 1.05, finalCoefficient: 1.05,
    }} />);

    expect(unadjusted).not.toMatch(/Hệ thống tính|quản lý chỉnh|Lý do chỉnh hệ số|Bổ sung kết quả|Quản lý A/i);
    expect(adjusted).toContain("Hệ thống tính 0,97, quản lý chỉnh thành 1,05.");
    expect(adjusted).toContain("Lý do chỉnh hệ số: Bổ sung kết quả · Quản lý A");
  });

  it("P5-3 describes missing work and projects and displays a dash for each missing score", () => {
    const markup = renderKpi("vi", <ReviewScores review={{
      ...review,
      onTimeMinutes: 0,
      taskMinutes: 0,
      onTimeScore: null,
      attendanceScore: null,
      ratingScore: null,
      ratingProjects: 0,
      ratedProjects: 0,
      pmNotRated: false,
    }} />);

    expect(markup).toContain("Không có công việc được tính");
    expect(markup).toContain("Không có dự án cần chấm");
    expect(markup.match(/>–<\/dd>/g)).toHaveLength(3);
    expect(markup).not.toContain("0/0");
  });

  it("P5-4 removes the old terminology from the KPI catalogs", () => {
    expect(JSON.stringify(vi.Kpi)).not.toMatch(/phút mốc|hệ số máy|tổng số dòng|dòng kpi/i);
    expect(JSON.stringify(en.Kpi)).not.toMatch(/baseline minutes|final coefficient|total reviews/i);
  });
});
