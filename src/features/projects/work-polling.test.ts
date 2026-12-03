import { focusManager, QueryClient, QueryObserver } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import en from "../../../messages/en.json";
import viMessages from "../../../messages/vi.json";
import { BOARD_POLL_MS, boardQuery, INSIGHT_POLL_MS, overviewQuery } from "./work-hooks";

// Không có window thì query-core coi là server và tắt refetchInterval: giả lập trình duyệt.
vi.hoisted(() => {
  (globalThis as { window?: unknown }).window ??= globalThis;
});

// Trang dự án mở tab Board: băng đầu trang + số đếm cạnh tab cùng đọc /overview, tab Board đọc /board.
// Đếm số lần gọi API trong một phút để giữ nhịp tải lại nhẹ cho server free.

let client: QueryClient;
const unsubscribers: Array<() => void> = [];

type PollOptions = { queryKey: readonly unknown[]; refetchInterval?: unknown; refetchIntervalInBackground?: boolean };

// Dùng đúng key và nhịp của hook thật, chỉ thay hàm gọi API.
function observe({ queryKey, refetchInterval, refetchIntervalInBackground }: PollOptions, queryFn: () => Promise<unknown>) {
  const observer = new QueryObserver(client, {
    queryKey,
    queryFn,
    refetchInterval: refetchInterval as number | false | undefined,
    refetchIntervalInBackground,
  });
  unsubscribers.push(observer.subscribe(() => undefined));
}

beforeEach(() => {
  vi.useFakeTimers();
  client = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: false } } });
});

afterEach(() => {
  unsubscribers.splice(0).forEach((stop) => stop());
  client.clear();
  focusManager.setFocused(undefined);
  vi.useRealTimers();
});

describe("polling trên trang chi tiết dự án", () => {
  it("polls the board every 15 seconds and the overview every 30 seconds", () => {
    expect(BOARD_POLL_MS).toBe(15_000);
    expect(INSIGHT_POLL_MS).toBe(30_000);
  });

  it("fetches the overview once per interval however many places show it", async () => {
    const getOverview = vi.fn().mockResolvedValue({ byStatus: {} });
    // Băng đầu trang, số đếm cạnh tab và tab Tổng quan mount lệch nhau một chút.
    observe(overviewQuery("p1"), getOverview);
    await vi.advanceTimersByTimeAsync(700);
    observe(overviewQuery("p1"), getOverview);
    await vi.advanceTimersByTimeAsync(1_300);
    observe(overviewQuery("p1"), getOverview);

    await vi.advanceTimersByTimeAsync(60_000 - 2_000);

    expect(getOverview).toHaveBeenCalledTimes(1 + 60_000 / INSIGHT_POLL_MS);
  });

  it("reloads the board once per interval, even when the filter object is rebuilt", async () => {
    const getBoard = vi.fn().mockResolvedValue([]);
    observe(boardQuery("p1", { sprintId: "s1" }), getBoard);
    await vi.advanceTimersByTimeAsync(500);
    // Mỗi lần render tạo object bộ lọc mới nhưng cùng nội dung: vẫn một query, không tải thêm.
    observe(boardQuery("p1", { sprintId: "s1", assigneeId: undefined }), getBoard);

    await vi.advanceTimersByTimeAsync(60_000 - 500);

    expect(getBoard).toHaveBeenCalledTimes(1 + 60_000 / BOARD_POLL_MS);
  });

  it("stops polling the board while the browser tab is hidden", async () => {
    const getBoard = vi.fn().mockResolvedValue([]);
    observe(boardQuery("p1", {}), getBoard);
    await vi.advanceTimersByTimeAsync(0);
    focusManager.setFocused(false);

    await vi.advanceTimersByTimeAsync(60_000);

    expect(getBoard).toHaveBeenCalledTimes(1);
  });

  it("tells users the same refresh interval the board uses", () => {
    const seconds = String(BOARD_POLL_MS / 1000);
    expect(viMessages.ProjectWork.boardLive).toContain(seconds);
    expect(en.ProjectWork.boardLive).toContain(seconds);
  });
});
