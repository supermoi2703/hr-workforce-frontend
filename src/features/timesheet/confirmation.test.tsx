import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it, vi } from "vitest";
import messages from "../../../messages/vi.json";
import { ConfirmationCard } from "./components/confirmation-card";
import { PeriodConfirmations } from "./components/period-confirmations";
import type { MyConfirmation, PeriodConfirmationSummary, TimesheetDispute } from "./types";

const mocks = vi.hoisted(() => ({ mine: vi.fn() }));

vi.mock("@/lib/auth/auth-provider", () => ({ useCurrentUser: () => ({ user: { employeeId: "hr-1" } }) }));
vi.mock("./hooks", () => ({
  useMyConfirmation: mocks.mine,
  useRespondTimesheet: () => ({ isPending: false }),
  useTimesheetErrorMessage: () => String,
}));

const render = (node: ReactNode) => renderToStaticMarkup(
  <NextIntlClientProvider locale="vi" messages={messages} timeZone="Asia/Ho_Chi_Minh">{node}</NextIntlClientProvider>,
);

// docs/06 B5 bước 3: nhân viên bấm "Xác nhận" hoặc "Thắc mắc" trước khi chốt; thắc mắc không chặn chốt.
describe("nhân viên trả lời bảng công tháng", () => {
  const mine: MyConfirmation = {
    month: "2026-11", status: "OPEN", canRespond: true, paidUnits: 21, changed: false, confirmation: null,
  };
  const confirmed: MyConfirmation["confirmation"] = {
    kind: "CONFIRM", note: null, respondedPaidUnits: 21, respondedAt: "2026-12-02T02:00:00Z", handledNote: null, handledAt: null,
  };
  const card = (data?: MyConfirmation) => {
    mocks.mine.mockReturnValue({ data });
    return render(<ConfirmationCard month="2026-11" />);
  };

  it("hiện tổng công và hai nút khi chưa trả lời", () => {
    const html = card(mine);
    expect(html).toContain("21 công");
    expect(html).toContain("Xác nhận</button>");
    expect(html).toContain("Thắc mắc</button>");
  });

  it("không hiện gì khi chưa có dữ liệu, hoặc kỳ đã chốt mà chưa từng trả lời", () => {
    expect(card()).toBe("");
    expect(card({ ...mine, status: "LOCKED", canRespond: false })).toBe("");
  });

  it("đã xác nhận: cho đổi khi kỳ còn mở, khóa lại khi kỳ đã chốt", () => {
    expect(card({ ...mine, confirmation: confirmed })).toContain("Đổi câu trả lời");
    const locked = card({ ...mine, status: "LOCKED", canRespond: false, confirmation: confirmed });
    expect(locked).toContain("Bạn đã xác nhận 21 công");
    expect(locked).not.toContain("<button");
  });

  it("báo khi tổng công đổi sau lúc xác nhận", () => {
    expect(card({ ...mine, paidUnits: 20, changed: true, confirmation: confirmed })).toContain("tổng hiện tại là 20 công");
  });

  it("thắc mắc: chờ HR, rồi hiện câu trả lời của HR", () => {
    const dispute = { ...confirmed!, kind: "DISPUTE" as const, note: "Thiếu công ngày 10" };
    expect(card({ ...mine, confirmation: dispute })).toContain("đang chờ HR xử lý");
    const handled = card({ ...mine, confirmation: { ...dispute, handledNote: "Đã bù công", handledAt: "2026-12-03T02:00:00Z" } });
    expect(handled).toContain("HR đã xử lý");
    expect(handled).toContain("Đã bù công");
  });
});

describe("HR xem thắc mắc của kỳ", () => {
  const dispute: TimesheetDispute = {
    id: "d1", employeeId: "e1", employeeCode: "NV001", name: "Nguyễn Văn An", officeId: "office-1", officeName: "Hà Nội", note: "Thiếu công ngày 10", respondedPaidUnits: 20,
    paidUnits: 21, respondedAt: "2026-12-02T02:00:00Z", handledNote: null, handledByName: null, handledAt: null,
  };
  const summary: PeriodConfirmationSummary = {
    month: "2026-11", employees: 30, confirmed: 12, changed: 0, disputed: 1, openDisputes: 1, offices: [], disputes: [dispute],
  };
  const panel = (data: PeriodConfirmationSummary) => render(
    <PeriodConfirmations endDate="2026-11-30" query={{ data, isError: false, error: null, refetch: vi.fn() }}
      officeId="" onOfficeChange={vi.fn()} onReview={vi.fn()} />,
  );

  it("hiện số người đã trả lời và nút xử lý thắc mắc còn chờ", () => {
    const html = panel(summary);
    expect(html).toContain("12 đã xác nhận, 1 thắc mắc, trên tổng số 30 nhân viên");
    expect(html).toContain("Chờ xử lý");
    expect(html).toContain("20 → 21");
    expect(html).toContain("Xử lý</button>");
    expect(html).toContain("<table");
  });

  it("không cho tự xử lý thắc mắc của mình, và ẩn nút khi đã xử lý", () => {
    expect(panel({ ...summary, disputes: [{ ...dispute, employeeId: "hr-1" }] })).not.toContain("<button");
    const handled = {
      ...dispute, paidUnits: 20, handledNote: "Đã bù công", handledByName: "Trần Chi", handledAt: "2026-12-03T02:00:00Z",
    };
    const html = panel({ ...summary, openDisputes: 0, offices: [], disputes: [handled] });
    expect(html).toContain("Trần Chi trả lời: Đã bù công");
    expect(html).toMatch(/>20<\/td>/);
    expect(html).not.toContain("20 → 20");
    expect(html).not.toContain("<button");
  });

  it("hiện cảnh báo đổi công và câu báo khi không có thắc mắc", () => {
    const html = panel({ ...summary, changed: 1, disputed: 0, openDisputes: 0, offices: [], disputes: [] });
    expect(html).toContain("1 người có tổng công thay đổi sau khi xác nhận.");
    expect(html).toContain("Chưa có thắc mắc.");
    expect(html).not.toContain("<table");
  });

  it("HR nhiều văn phòng: có bộ lọc và cột văn phòng; HR một văn phòng thì không", () => {
    const hanoi = { officeId: "office-1", officeName: "Hà Nội", disputed: 1, openDisputes: 1 };
    const company = panel({ ...summary, offices: [hanoi, { officeId: "office-2", officeName: "Đà Nẵng", disputed: 2, openDisputes: 2 }] });
    expect(company).toContain('aria-label="Văn phòng"');
    expect(company).toMatch(/<td\b[^>]*>Hà Nội<\/td>/);
    const single = panel({ ...summary, offices: [hanoi] });
    expect(single).not.toContain('aria-label="Văn phòng"');
    expect(single).not.toContain("Hà Nội");
  });
});
