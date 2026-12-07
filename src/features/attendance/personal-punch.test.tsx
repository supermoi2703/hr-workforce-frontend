import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { formatTime } from "@/lib/format";
import messages from "../../../messages/vi.json";
import { listMyRemoteWork, punchWithMyFace } from "./api";
import { useFaceTracking } from "./blink-capture";
import { PersonalPunchDialog } from "./components/personal-punch-dialog";
import { attendanceKeys } from "./hooks";
import type { MyRemoteWorkRequest } from "./types";

const toasts = vi.hoisted(() => ({ success: vi.fn(), info: vi.fn() }));
vi.mock("sonner", () => ({ toast: toasts }));
vi.mock("@/lib/auth/auth-provider", () => ({ useCurrentUser: () => ({ user: { employeeId: "employee-an" } }) }));
vi.mock("@/components/ui/dialog", () => {
  const Wrapper = ({ children }: { children: ReactNode }) => <div>{children}</div>;
  return {
    Dialog: Wrapper, DialogContent: Wrapper, DialogDescription: Wrapper,
    DialogFooter: Wrapper, DialogHeader: Wrapper, DialogTitle: Wrapper,
  };
});
vi.mock("./camera", () => ({
  useCamera: () => ({ videoRef: { current: null }, status: "ready", error: null, start: vi.fn(), stop: vi.fn() }),
}));
vi.mock("./blink-capture", () => ({ useFaceTracking: vi.fn() }));
vi.mock("./hooks", async (importOriginal) => ({
  ...await importOriginal<typeof import("./hooks")>(),
  usePunchWithMyFace: () => ({
    mutateAsync, reset: vi.fn(), isPending: false, isError: punchError !== null, error: punchError,
  }),
}));

const fetchMock = vi.fn<typeof fetch>();
const instant = "2026-12-06T18:05:00Z"; // Đã sang 07/12 ở Việt Nam.
const workDate = "2026-12-07";
let punchError: unknown;
let client: QueryClient;

async function mutateAsync({ image, signal }: { image: Blob; signal: AbortSignal }) {
  try {
    return await punchWithMyFace(image, signal);
  } catch (error) {
    punchError = error;
    throw error;
  }
}

function render(onClose = vi.fn()) {
  return renderToStaticMarkup(
    <NextIntlClientProvider locale="vi" messages={messages} timeZone="Asia/Ho_Chi_Minh" now={new Date(instant)}>
      <QueryClientProvider client={client}><PersonalPunchDialog onClose={onClose} /></QueryClientProvider>
    </NextIntlClientProvider>,
  );
}

function response(data: unknown, status = 200, code = "OK") {
  return Response.json({ success: status < 400, code, message: code, data }, { status });
}

beforeEach(() => {
  vi.clearAllMocks();
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.useFakeTimers({ toFake: ["Date"] }).setSystemTime(new Date(instant));
  client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  punchError = null;
  vi.mocked(useFaceTracking).mockReturnValue({ status: "guide", face: { status: "none", box: null } });
});

afterEach(() => {
  client.clear();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it.each(["RECORDED", "DUPLICATE", "FACE_NOT_MATCHED"] as const)("F1-5 xử lý kết quả chấm %s", async (status) => {
  const onClose = vi.fn();
  render(onClose);
  fetchMock.mockResolvedValueOnce(status === "FACE_NOT_MATCHED"
    ? response(null, 422, status)
    : response({ status, score: 0.92, punch: { punchedAt: instant } }));
  const capture = vi.mocked(useFaceTracking).mock.lastCall?.[2].onCapture;
  expect(capture).toBeDefined();
  await capture?.(new Blob(["frame"]), new AbortController().signal);

  const time = formatTime(instant);
  if (status === "RECORDED") {
    expect(onClose).toHaveBeenCalledOnce();
    expect(toasts.success).toHaveBeenCalledExactlyOnceWith(`Đã chấm công lúc ${time} (khớp 92%)`);
    expect(toasts.info).not.toHaveBeenCalled();
  } else if (status === "DUPLICATE") {
    expect(onClose).toHaveBeenCalledOnce();
    expect(toasts.info).toHaveBeenCalledExactlyOnceWith(`Bạn vừa chấm lúc ${time}, không ghi thêm.`);
    expect(toasts.success).not.toHaveBeenCalled();
  } else {
    expect(onClose).not.toHaveBeenCalled();
    expect(toasts.success).not.toHaveBeenCalled();
    expect(toasts.info).not.toHaveBeenCalled();
    expect(render(onClose)).toMatch(/role="alert"[^>]*>[\s\S]*?<\/div>/);
    expect(render(onClose)).toContain(messages.Attendance.errors.notMatched);
  }
});

const approved: MyRemoteWorkRequest = { workDate, status: "APPROVED", cancelStatus: null };

it.each([
  { name: "đã duyệt hôm nay", data: [approved], warn: false },
  { name: "không có đơn", data: [], warn: true },
  { name: "đơn bị từ chối", data: [{ ...approved, status: "REJECTED" }], warn: true },
  { name: "hủy đã được duyệt", data: [{ ...approved, cancelStatus: "APPROVED" }], warn: true },
  { name: "đơn ngày mai", data: [{ ...approved, workDate: "2026-12-08" }], warn: true },
  { name: "lỗi API", data: null, warn: false },
  { name: "đang tải", data: undefined, warn: false },
])("F1-6 kiểm tra nhắc WFH khi $name", async ({ data, warn }) => {
  if (data !== undefined) {
    fetchMock.mockResolvedValueOnce(data === null ? response(null, 500, "INTERNAL_ERROR") : response(data));
    await client.fetchQuery({
      queryKey: attendanceKeys.myRemoteWork("employee-an"),
      queryFn: () => listMyRemoteWork(),
    }).catch(() => {});
    expect(fetchMock).toHaveBeenCalledWith("/api/remote-work-requests/me", expect.objectContaining({ method: "GET" }));
  }
  const markup = render();
  expect(markup.includes(messages.Attendance.personal.remoteWorkWarning)).toBe(warn);
  expect(markup).toContain(messages.Attendance.personal.capture);
  expect(markup).not.toContain('disabled=""');
});
