import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";
import messages from "../../../messages/vi.json";
import { monthParam } from "@/lib/calendar";
import { DecideMissingOutDialog } from "./components/decide-missing-out-dialog";
import { DisputeReview } from "./components/dispute-review";
import { PeriodCheck } from "./components/period-check";
import { PeriodConfirmations } from "./components/period-confirmations";
import { PeriodOfficeActionDialog } from "./components/period-office-action-dialog";
import { PeriodsPage } from "./components/periods-page";
import type { EmployeeTimesheet, LockBlocker, LockCheck, PendingDecisionDay, PeriodOffice, PeriodStatus, TimesheetDispute } from "./types";

const mocks = vi.hoisted(() => ({
  periods: vi.fn(), check: vi.fn(), late: vi.fn(), confirmations: vi.fn(), sheet: vi.fn(), offices: vi.fn(),
  pending: vi.fn(), query: vi.fn(), periodOffices: vi.fn(),
}));

vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(mocks.query()) }));

vi.mock("@/lib/auth/auth-provider", () => ({
  useCurrentUser: () => ({ user: { employeeId: "hr-1" }, hasPermission: () => true }),
}));
vi.mock("./hooks", () => ({
  useTimesheetPeriods: mocks.periods,
  useLockCheck: mocks.check,
  useLateChanges: mocks.late,
  usePeriodConfirmations: mocks.confirmations,
  usePeriodOffices: mocks.periodOffices,
  useEmployeeTimesheet: mocks.sheet,
  useAttendanceOffices: mocks.offices,
  usePendingDecisions: mocks.pending,
  useDecideMissingOutBatch: () => ({ isPending: false }),
  useLockPeriod: () => ({ isPending: false }),
  useClosePeriodOffice: () => ({ isPending: false }),
  useReopenPeriodOffice: () => ({ isPending: false }),
  useHandleDispute: () => ({ isPending: false }),
  useTimesheetErrorMessage: () => String,
}));
vi.mock("@/components/ui/dialog", () => {
  const content = ({ children }: { children?: ReactNode }) => children;
  return {
    Dialog: content, DialogContent: content, DialogHeader: content,
    DialogTitle: content, DialogDescription: content, DialogFooter: content,
  };
});

const render = (node: ReactNode) => renderToStaticMarkup(
  <NextIntlClientProvider locale="vi" messages={messages} timeZone="Asia/Ho_Chi_Minh">{node}</NextIntlClientProvider>,
);

const period = (month: string, status: PeriodStatus) => ({
  month, status, startDate: `${month}-01`, endDate: `${month}-30`,
  lockedAt: status === "LOCKED" ? "2026-11-04T03:00:00Z" : null, lockedByName: status === "LOCKED" ? "Trần Chi" : null,
  canLock: status === "OPEN", blockerCount: 0,
});
const blocker = (name: string, reason: string): LockBlocker => ({
  employeeId: name, employeeCode: "NV001", name, officeId: "office-1", date: "2026-11-10", reason,
});
const missingDay = (employeeId: string, fullName: string, day: number): PendingDecisionDay => ({
  employeeId, employeeCode: `MA-${employeeId}`, fullName, officeId: "office-1", workDate: `2026-11-${String(day).padStart(2, "0")}`,
  firstIn: "2026-11-10T01:40:00Z", lateMinutes: 10, outsideOffice: false,
});
const lockCheck = (blockers: LockBlocker[], total = blockers.length): LockCheck => ({
  month: "2026-11", status: "OPEN", canLock: true, scope: "COMPANY", blockers, blockerTotal: total,
  warnings: { pendingExplanations: 2, pendingLeaveRequests: 0, absentUnexplained: 0, employeesWithoutRows: 0 },
  unclosedOffices: [],
});

const office = (overrides: Partial<PeriodOffice> = {}): PeriodOffice => ({
  officeId: "office-1", officeName: "Hà Nội", employees: 56, closedEmployees: 0, status: "OPEN",
  missingOut: 0, openDisputes: 0, pendingOvertime: 0, notResponded: 0,
  closedAt: null, closedByName: null, reopenedAt: null, reopenedByName: null, reopenReason: null,
  canClose: true, canReopen: false,
  ...overrides,
});
const closedAt = "2026-12-03T03:00:00Z";
const closedOffice = office({ status: "CLOSED", closedEmployees: 56, closedAt, closedByName: "Trần Chi", canClose: false });
const officeCheck = { ...lockCheck([]), scope: "OFFICE", canLock: false } as const;

function page(month: string, status: PeriodStatus, check = lockCheck([]), openDisputes = 0, tab = "") {
  mocks.periods.mockReturnValue({ data: [period(month, status)] });
  mocks.check.mockReturnValue({ data: { ...check, month, status } });
  mocks.late.mockReturnValue({ data: [] });
  mocks.confirmations.mockReturnValue({
    data: { month, employees: 30, confirmed: 12, changed: 0, disputed: openDisputes, openDisputes, offices: [], disputes: [] },
  });
  mocks.query.mockReturnValue({ month, ...(tab && { tab }) });
  return render(<PeriodsPage />);
}
const lockButton = /<button\b([^>]*)>Chốt kỳ<\/button>/;
const officeCloseButton = /<button\b([^>]*)>Chốt công văn phòng<\/button>/;
const tabs = (html: string) => [...html.matchAll(/<button\b([^>]*\brole="tab"[^>]*)>(.*?)<\/button>/g)];
const footer = (html: string) => html.match(/<footer\b.*?<\/footer>/)?.[0];

beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers({ now: new Date("2026-12-14T03:00:00Z"), toFake: ["Date"] });
  mocks.offices.mockReturnValue({ data: [{ id: "office-1", name: "Văn phòng Hà Nội" }] });
  mocks.pending.mockReturnValue({ data: [] });
  mocks.periodOffices.mockReturnValue({ data: [closedOffice] });
  return () => vi.useRealTimers();
});

// Nhân viên xác nhận, HR xử lý từng văn phòng rồi chốt kỳ toàn công ty.
describe("luồng chốt kỳ công", () => {
  it("P1-1 vẫn hiện xác nhận, kiểm tra và nút Chốt kỳ ở chân hộp", () => {
    const html = page("2026-11", "OPEN", lockCheck([]), 3);
    const renderedTabs = tabs(html);
    expect(renderedTabs[1][2]).toContain("Xác nhận của nhân viên");
    expect(renderedTabs[1][2]).toContain("3 thắc mắc chờ xử lý");
    expect(renderedTabs[2][2]).toContain("Kiểm tra trước khi chốt");
    expect(html).toContain("Kỳ công tháng 11/2026");
    expect(html).toContain("01/11/2026 – 30/11/2026");
    expect(html).toMatch(/<button\b[^>]*aria-haspopup="dialog"[^>]*>2026-11<\/button>/);
    expect(footer(html)).toMatch(lockButton);
  });

  it("P1-2 hiện kết luận chặn, đơn làm thêm giờ có link đúng tháng và tên văn phòng toàn công ty", () => {
    const check = lockCheck([
      ...Array.from({ length: 50 }, (_, i) => blocker(`Nguyễn Văn An ${i + 1}`, "MISSING_OUT_UNDECIDED")),
      blocker("Lê Thị Bình", "PENDING_OVERTIME"), blocker("Lê Thị Bình", "PENDING_OVERTIME"),
    ]);
    const html = page("2026-11", "OPEN", check);
    expect(html).toContain("Chưa chốt được: còn 52 mục phải xử lý");
    expect(tabs(html)[2][2]).toContain("52 mục chặn chốt kỳ");
    expect(html.match(lockButton)?.[1]).toContain('disabled=""');

    const panel = render(<PeriodCheck check={check} />);
    expect(panel).toContain("Đơn làm thêm giờ đang chờ: 2 đơn");
    expect(panel).toContain('href="/overtime/manage?month=2026-11"');
    expect(panel).toContain("Văn phòng Hà Nội");
    expect(panel).toContain("Cảnh báo (vẫn chốt được)");
    expect(panel).toContain("NV001");
  });

  it("chỉ hiện nhóm có mục chặn, và báo phần chưa liệt kê hết", () => {
    const html = render(<PeriodCheck check={lockCheck([blocker("Lê Thị Bình", "PENDING_OVERTIME")], 5)} />);
    expect(html).not.toContain("Thiếu giờ ra, chưa quyết công");
    expect(html).toContain("Và 4 mục nữa.");
  });

  it("P1-3 mọi văn phòng đã chốt và hết mục chặn thì mở nút chốt dù vẫn có cảnh báo", () => {
    const html = page("2026-11", "OPEN");
    const button = html.match(lockButton);
    expect(button).not.toBeNull();
    expect(button?.[1]).not.toContain('disabled=""');
    expect(html).toContain("Không còn mục nào chặn chốt kỳ.");
    const panel = render(<PeriodCheck check={lockCheck([])} />);
    expect(panel).toContain("Không còn mục nào chặn chốt kỳ.");
    expect(panel).not.toContain("<table");
  });

  it("phạm vi một văn phòng ẩn cột văn phòng trong bảng kiểm tra", () => {
    const check = { ...officeCheck, blockers: [blocker("Lê Thị Bình", "PENDING_OVERTIME")], blockerTotal: 1 };
    const html = page("2026-11", "OPEN", check);
    expect(html).toContain("Bạn chỉ thấy phần của văn phòng mình.");
    expect(render(<PeriodCheck check={check} />)).not.toContain("Văn phòng");
    expect(mocks.offices).toHaveBeenCalledWith(false);
  });

  it("quyết công ngày thiếu giờ ra ngay trong kỳ công, không có link sang trang khác", () => {
    mocks.pending.mockReturnValue({ data: [missingDay("e1", "Nguyễn Văn An", 3), missingDay("e2", "Lê Thị Bình", 4)] });
    const html = render(<PeriodCheck check={lockCheck([blocker("Nguyễn Văn An", "MISSING_OUT_UNDECIDED"), blocker("Lê Thị Bình", "MISSING_OUT_UNDECIDED")])} />);
    expect(mocks.pending).toHaveBeenCalledWith("2026-11-01", "2026-11-30");
    expect(html).toContain("Thiếu giờ ra, chưa quyết công: 2 ngày");
    expect(html).toContain("08:40 · muộn 10 phút");
    expect(html).toContain("Văn phòng Hà Nội");
    expect(html.match(/<button\b[^>]*>Quyết công<\/button>/g)).toHaveLength(2);
    expect(html).toMatch(/<button\b[^>]*disabled=""[^>]*>Quyết công ngày đã chọn<\/button>/);
    expect(html).not.toContain("/attendance/missing-out");
  });

  it("HR không quyết được ngày của chính mình", () => {
    mocks.pending.mockReturnValue({ data: [missingDay("hr-1", "Trần Chi", 3)] });
    const html = render(<PeriodCheck check={lockCheck([blocker("Trần Chi", "MISSING_OUT_UNDECIDED")])} />);
    expect(html).toContain("Ngày của bạn, HR khác quyết");
    expect(html).not.toMatch(/<button\b[^>]*>Quyết công<\/button>/);
  });

  it("quyết nhiều ngày một lần dùng chung cách tính và lý do", () => {
    const html = render(<DecideMissingOutDialog onClose={vi.fn()}
      rows={[missingDay("e1", "Nguyễn Văn An", 3), missingDay("e1", "Nguyễn Văn An", 4), missingDay("e2", "Lê Thị Bình", 4)]} />);
    expect(html).toContain("3 ngày của 2 nhân viên");
    expect(html).toContain("Lý do (bắt buộc)");
  });

  it("quay lại trang thì mở đúng kỳ và tab đang xem; tab lạ thì về mặc định", () => {
    const activeTab = (tab: string) => tabs(page("2026-11", "OPEN", lockCheck([]), 0, tab))
      .find((entry) => entry[1].includes('aria-selected="true"'))?.[2];
    expect(activeTab("check")).toContain("Kiểm tra trước khi chốt");
    expect(activeTab("lateChanges")).toContain("Văn phòng");
  });

  it("P1-4 chưa hết tháng mặc định mở tab kiểm tra và không tải xác nhận", () => {
    const renderedTabs = tabs(page("2026-12", "OPEN"));
    expect(renderedTabs[0][1]).toContain('aria-selected="false"');
    expect(renderedTabs[1][1]).toContain('aria-selected="true"');
    expect(renderedTabs[1][2]).toContain("Kiểm tra trước khi chốt");
    expect(mocks.confirmations).not.toHaveBeenCalled();
    expect(mocks.periodOffices).toHaveBeenCalledWith("2026-12", false);
    expect(render(<PeriodConfirmations endDate="2026-12-30" officeId="" onOfficeChange={vi.fn()} onReview={vi.fn()} />)).toContain("sau ngày 30/12/2026");
  });

  it("P1-5 kỳ đã chốt mở tab thay đổi sau khi chốt và không có chân chốt kỳ", () => {
    const html = page("2026-10", "LOCKED");
    const renderedTabs = tabs(html);
    expect(renderedTabs).toHaveLength(2);
    expect(renderedTabs[0][2]).toContain("Thay đổi sau khi chốt");
    expect(renderedTabs[0][1]).toContain('aria-selected="true"');
    expect(renderedTabs[1][2]).toContain("Xác nhận của nhân viên");
    expect(html).toContain("Chốt lúc");
    expect(html).toContain(" · Trần Chi");
    expect(html).toContain("Chưa có thay đổi nào sau khi chốt.");
    expect(html).not.toContain("Kiểm tra trước khi chốt");
    expect(html).not.toMatch(lockButton);
    expect(mocks.periodOffices).toHaveBeenCalledWith("2026-10", false);
  });
});

describe("chốt công hai cấp", () => {
  it("P4-1 tab Văn phòng đứng đầu và mặc định cho COMPANY, HR một văn phòng không có tab", () => {
    mocks.periodOffices.mockReturnValue({ data: [office()] });
    const companyTabs = tabs(page("2026-11", "OPEN"));
    expect(companyTabs).toHaveLength(3);
    expect(companyTabs[0][1]).toContain('aria-selected="true"');
    expect(companyTabs[0][2]).toContain("Văn phòng");
    expect(companyTabs[0][2]).toContain("1 văn phòng chưa chốt công");
    expect(mocks.periodOffices).toHaveBeenCalledWith("2026-11", true);

    const scopedTabs = tabs(page("2026-11", "OPEN", officeCheck, 0, "offices"));
    expect(scopedTabs).toHaveLength(2);
    expect(scopedTabs[0][2]).toContain("Xác nhận của nhân viên");
    expect(scopedTabs[0][1]).toContain('aria-selected="true"');
  });

  it("P4-1 hiện tab khi nhận nhiều văn phòng, vẫn giữ quyền chốt kỳ theo phạm vi COMPANY", () => {
    mocks.periodOffices.mockReturnValue({ data: [office(), office({ officeId: "office-2", officeName: "Đà Nẵng" })] });
    const html = page("2026-11", "OPEN", officeCheck);
    expect(tabs(html)[0][2]).toContain("2 văn phòng chưa chốt công");
    expect(html).not.toMatch(lockButton);
  });

  it("P4-2 bảng hiện ba trạng thái, việc còn lại và lịch sử chốt hoặc trả lại", () => {
    mocks.periodOffices.mockReturnValue({ data: [
      office({ missingOut: 18, openDisputes: 2, canClose: false, reopenReason: "Bổ sung giấy nghỉ",
        reopenedAt: closedAt, reopenedByName: "Lê Chi" }),
      office({ officeId: "office-2", officeName: "Đà Nẵng", status: "PARTIAL", closedEmployees: 42, closedAt, closedByName: "Nguyễn Hoa" }),
      { ...closedOffice, officeId: "office-3", officeName: "Hồ Chí Minh" },
    ] });
    const html = page("2026-11", "OPEN");
    expect(tabs(html)[0][2]).toContain("2 văn phòng chưa chốt công");
    expect(html).toContain("56 nhân viên");
    expect(html).toContain("18 ngày thiếu giờ ra, 2 thắc mắc");
    expect(html).not.toContain("0 đơn làm thêm giờ đang chờ");
    expect(html).toContain(">Không còn</p>");
    expect(html).toMatch(/data-variant="warning"[^>]*>Đang xử lý</);
    expect(html).toMatch(/data-variant="warning"[^>]*>Cần chốt bổ sung</);
    expect(html).toMatch(/data-variant="success"[^>]*>Đã chốt</);
    expect(html).toContain("Trả lại: Bổ sung giấy nghỉ");
    expect(html).toContain("Lê Chi · ");
    expect(html).toContain(" · Trần Chi");
    const closeButtons = [...html.matchAll(/<button\b([^>]*)>Chốt công<\/button>/g)];
    expect(closeButtons).toHaveLength(2);
    expect(closeButtons[0][1]).toContain('disabled=""');
    expect(closeButtons[1][1]).not.toContain('disabled=""');
  });

  it("P4-3a HR văn phòng còn việc thấy chi tiết và nút chốt bị khóa", () => {
    mocks.periodOffices.mockReturnValue({ data: [office({ missingOut: 18, openDisputes: 2, canClose: false })] });
    const html = page("2026-11", "OPEN", officeCheck);
    expect(footer(html)).toContain("Còn 18 ngày thiếu giờ ra, 2 thắc mắc phải xử lý");
    expect(footer(html)?.match(officeCloseButton)?.[1]).toContain('disabled=""');
    expect(html).not.toMatch(lockButton);
  });

  it("P4-3b HR văn phòng hết việc có thể chốt dù còn người chưa xác nhận", () => {
    mocks.periodOffices.mockReturnValue({ data: [office({ notResponded: 4 })] });
    const html = page("2026-11", "OPEN", officeCheck);
    expect(footer(html)).toContain("Không còn mục nào phải xử lý.");
    expect(footer(html)).toMatch(officeCloseButton);
    expect(footer(html)?.match(officeCloseButton)?.[1]).not.toContain('disabled=""');
    expect(html).not.toMatch(lockButton);
  });

  it("P4-3c văn phòng đã chốt hiện giờ và người chốt, ẩn nút chốt và Quyết công", () => {
    mocks.pending.mockReturnValue({ data: [missingDay("e1", "Nguyễn Văn An", 3)] });
    const html = page("2026-11", "OPEN", officeCheck, 0, "check");
    expect(footer(html)).toContain("Văn phòng đã chốt lúc");
    expect(footer(html)).toContain(" · Trần Chi. Chờ HR toàn công ty chốt kỳ.");
    expect(footer(html)).not.toContain("<button");
    expect(html).not.toContain("Quyết công");
    expect(mocks.pending).not.toHaveBeenCalled();
  });

  it("P4-3d văn phòng được trả lại hiện lý do và có thể chốt lại khi đã hết việc", () => {
    mocks.periodOffices.mockReturnValue({ data: [office({ reopenReason: "Sửa công ngày 12" })] });
    const html = page("2026-11", "OPEN", officeCheck);
    expect(footer(html)).toContain("Được trả lại: Sửa công ngày 12");
    expect(footer(html)).toMatch(officeCloseButton);
    expect(footer(html)?.match(officeCloseButton)?.[1]).not.toContain('disabled=""');
    expect(html).not.toMatch(lockButton);
  });

  it("P4-4 COMPANY chưa chốt được kỳ và thấy tên từng văn phòng chưa chốt", () => {
    const unclosedOffices = [office(), office({ officeId: "office-2", officeName: "Đà Nẵng", status: "PARTIAL" })];
    mocks.periodOffices.mockReturnValue({ data: unclosedOffices });
    const html = page("2026-11", "OPEN", { ...lockCheck([]), canLock: false, unclosedOffices });
    expect(footer(html)).toContain("Chưa chốt được kỳ: Hà Nội, Đà Nẵng chưa chốt công.");
    expect(footer(html)?.match(lockButton)?.[1]).toContain('disabled=""');
  });

  it("P4-5 chỉ văn phòng có canReopen mới hiện nút Trả lại", () => {
    mocks.periodOffices.mockReturnValue({ data: [
      closedOffice,
      { ...closedOffice, officeId: "office-2", officeName: "Đà Nẵng", canReopen: true },
    ] });
    const html = page("2026-11", "OPEN");
    const rows = [...html.matchAll(/<tr\b[^>]*>(.*?)<\/tr>/g)];
    expect(rows.find((row) => row[1].includes("Hà Nội"))?.[1]).not.toMatch(/>Trả lại<\/button>/);
    expect(rows.find((row) => row[1].includes("Đà Nẵng"))?.[1]).toMatch(/>Trả lại<\/button>/);
    expect(html).not.toMatch(/>Chốt công<\/button>/);
  });

  it("P4-6 xác nhận chốt nêu văn phòng, tháng và số người chưa xác nhận", () => {
    const dialog = (notResponded: number) => render(
      <PeriodOfficeActionDialog month="2026-11" office={office({ notResponded })} kind="close" onClose={vi.fn()} />,
    );
    expect(dialog(3)).toContain("Chốt công tháng 11/2026 của văn phòng Hà Nội?");
    expect(dialog(3)).toContain("Còn 3 nhân viên chưa xác nhận bảng công, vẫn chốt được.");
    expect(dialog(0)).not.toContain("chưa xác nhận");
  });

  it("P4-7 lý do trả lại bắt buộc và giới hạn 1000 ký tự", () => {
    const html = render(<PeriodOfficeActionDialog month="2026-11" office={{ ...closedOffice, canReopen: true }}
      kind="reopen" onClose={vi.fn()} />);
    expect(html).toContain("Trả lại bảng công tháng 11/2026 của văn phòng Hà Nội?");
    const textarea = html.match(/<textarea\b[^>]*>/)?.[0];
    expect(textarea).toContain('required=""');
    expect(textarea).toContain('maxLength="1000"');
    expect(html.match(/<button\b([^>]*)>Trả lại<\/button>/)?.[1]).toContain('disabled=""');
  });
});

describe("HR xử lý thắc mắc", () => {
  const dispute: TimesheetDispute = {
    id: "d1", employeeId: "e1", employeeCode: "NV001", name: "Nguyễn Văn An", officeId: "office-1", officeName: "Hà Nội", note: "Thiếu công ngày 10", respondedPaidUnits: 20,
    paidUnits: 20, respondedAt: "2026-12-02T02:00:00Z", handledNote: null, handledByName: null, handledAt: null,
  };
  const sheet: EmployeeTimesheet = {
    employee: { id: "e1", employeeCode: "NV001", fullName: "Nguyễn Văn An" },
    days: [{
      workDate: "2026-11-10", dayType: "WORKING_DAY", status: "WORK", scheduleSource: "OFFICE", scheduledStart: "08:30",
      scheduledEnd: "17:30", firstIn: null, lastOut: null, lateMinutes: 0, earlyMinutes: 0, workedMinutes: 480, paidUnits: 1,
      leavePart: null, leaveTypeCode: null, remotePart: null, outsideOffice: false, currentAdjustmentId: null,
    }],
    summary: {
      paidUnits: 21, lateCount: 0, lateMinutes: 0, earlyCount: 0, earlyMinutes: 0,
      absentCount: 0, missingOutCount: 0, leaveDays: 0, remoteDays: 0, outsideOfficeCount: 0,
    },
  };
  function dialog(status: PeriodStatus) {
    mocks.periods.mockReturnValue({ data: [period("2026-11", status)] });
    mocks.sheet.mockReturnValue({ data: sheet });
    return render(<DisputeReview month="2026-11" dispute={dispute} isSending={false} onBack={vi.fn()} onReply={vi.fn()} />);
  }

  it("P1-6 hiện đúng bảng công của nhân viên và tháng, nội dung thắc mắc và công hiện tại", () => {
    const html = dialog("OPEN");
    expect(mocks.sheet).toHaveBeenCalledWith("e1", "2026-11-01", "2026-11-30");
    expect(html).toContain("Thiếu công ngày 10");
    expect(html).toContain("Bảng công của Nguyễn Văn An");
    expect(html).toContain("Thắc mắc của Nguyễn Văn An");
    expect(html).toContain("← Danh sách thắc mắc");
    expect(html).toContain("10/11");
    expect(html).toContain("lúc gửi 20 công, hiện tại 21 công");
  });

  it("P1-6 chỉ mời sửa công khi kỳ còn mở, kỳ đã chốt báo không sửa được", () => {
    expect(dialog("OPEN")).toContain("sửa công.");
    const locked = dialog("LOCKED");
    expect(locked).toContain("Kỳ đã chốt nên không sửa được công");
  });
});

describe("monthParam", () => {
  it("chỉ nhận tháng YYYY-MM hợp lệ", () => {
    expect(monthParam("2026-11")).toBe("2026-11");
    for (const bad of ["2026-13", "2026-1", "x", undefined, ["2026-11"]]) expect(monthParam(bad)).toBeUndefined();
  });
});
