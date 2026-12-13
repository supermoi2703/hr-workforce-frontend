import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";
import messages from "../../../messages/vi.json";
import { ConfirmationCard } from "./components/confirmation-card";
import { PeriodConfirmations } from "./components/period-confirmations";
import type { MyConfirmation, PeriodConfirmationSummary, TimesheetDispute } from "./types";

const mocks = vi.hoisted(() => ({ mine: vi.fn(), period: vi.fn() }));

vi.mock("@/lib/auth/auth-provider", () => ({ useCurrentUser: () => ({ user: { employeeId: "hr-1" } }) }));
vi.mock("./hooks", () => ({
  useMyConfirmation: mocks.mine,
  usePeriodConfirmations: mocks.period,
  useRespondTimesheet: () => ({ isPending: false }),
  useHandleDispute: () => ({ isPending: false }),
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
    id: "d1", employeeId: "e1", employeeCode: "NV001", name: "Nguyễn Văn An", note: "Thiếu công ngày 10", respondedPaidUnits: 20,
    paidUnits: 21, respondedAt: "2026-12-02T02:00:00Z", handledNote: null, handledByName: null, handledAt: null,
  };
  const summary: PeriodConfirmationSummary = {
    month: "2026-11", employees: 30, confirmed: 12, changed: 0, disputed: 1, openDisputes: 1, disputes: [dispute],
  };
  const panel = (data: PeriodConfirmationSummary) => {
    mocks.period.mockReturnValue({ isPending: false, isError: false, data });
    return render(<PeriodConfirmations month="2026-11" />);
  };

  beforeEach(() => mocks.period.mockReset());

  it("hiện số người đã trả lời và nút xử lý thắc mắc còn chờ", () => {
    const html = panel(summary);
    expect(html).toContain("12 đã xác nhận, 1 thắc mắc, trên tổng số 30 nhân viên");
    expect(html).toContain("không chặn chốt kỳ");
    expect(html).toContain("Xử lý</button>");
  });

  it("không cho tự xử lý thắc mắc của mình, và ẩn nút khi đã xử lý", () => {
    expect(panel({ ...summary, disputes: [{ ...dispute, employeeId: "hr-1" }] })).not.toContain("<button");
    const handled = { ...dispute, handledNote: "Đã bù công", handledByName: "Trần Chi", handledAt: "2026-12-03T02:00:00Z" };
    const html = panel({ ...summary, openDisputes: 0, disputes: [handled] });
    expect(html).toContain("Trần Chi trả lời: Đã bù công");
    expect(html).not.toContain("<button");
  });
});
