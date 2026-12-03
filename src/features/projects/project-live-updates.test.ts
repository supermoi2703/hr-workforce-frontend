import { QueryClient } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import en from "../../../messages/en.json";
import viMessages from "../../../messages/vi.json";
import { projectKeys } from "./hooks";
import { BATCH_MS, boardLiveMessageKey, createProjectLiveUpdates } from "./project-live-updates";
import { livePollMs } from "./work-hooks";

const projectA = "00000000-0000-4000-8000-00000000000a";
const projectB = "00000000-0000-4000-8000-00000000000b";

describe("project board realtime", () => {
  let client: QueryClient;

  beforeEach(() => {
    vi.useFakeTimers();
    client = new QueryClient();
  });

  afterEach(() => {
    client.clear();
    vi.useRealTimers();
  });

  it("RF-1 coalesces three project signals within 200 ms into one invalidation", () => {
    const invalidate = vi.spyOn(client, "invalidateQueries");
    const updates = createProjectLiveUpdates(client, projectA);

    updates.onSignal({ projectId: projectA });
    vi.advanceTimersByTime(100);
    updates.onSignal({ projectId: projectA });
    vi.advanceTimersByTime(100);
    updates.onSignal({ projectId: projectA });

    vi.advanceTimersByTime(BATCH_MS - 200 - 1);
    expect(invalidate).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(invalidate).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(500);
    expect(invalidate).toHaveBeenCalledTimes(1);
  });

  it("RF-2 marks only project A work queries stale, not project details", () => {
    const updates = createProjectLiveUpdates(client, projectA);
    const workKeys = (id: string) => [
      ["projects", "work", "overview", id],
      ["projects", "work", "metrics", id],
      ["projects", "work", "timeline", id, "2026-12-03"],
      ["projects", "work", "board", id, { sprintId: "s1" }],
      ["projects", "work", "board", id, { sprintId: "s2" }],
    ];
    const detailKeys = (id: string, code: string) => [projectKeys.detail(id), projectKeys.detail(code)];
    const queriesA = workKeys(projectA).map((key) => ({ key, id: projectA }));
    const otherQueries = [
      // Việc đổi không làm đổi chi tiết dự án: không tải lại.
      ...detailKeys(projectA, "PROJ-A").map((key) => ({ key, id: projectA })),
      ...[...workKeys(projectB), ...detailKeys(projectB, "PROJ-B")].map((key) => ({ key, id: projectB })),
      { key: ["projects", "work", "team-load", { projectId: projectA }], id: projectA },
      { key: ["projects", "members", projectA, "current"], id: projectA },
    ];

    for (const { key, id } of [...queriesA, ...otherQueries]) {
      client.setQueryData(key, { id });
    }
    const isStale = (key: readonly unknown[]) => client.getQueryCache().find({ queryKey: key })?.isStaleByTime(Infinity);
    vi.advanceTimersByTime(1_000); // dữ liệu có trước tín hiệu

    updates.onSignal({ projectId: projectB });
    vi.advanceTimersByTime(BATCH_MS);
    for (const { key } of [...queriesA, ...otherQueries]) expect(isStale(key)).toBe(false);

    updates.onSignal({ projectId: projectA });
    vi.advanceTimersByTime(BATCH_MS);
    for (const { key } of queriesA) expect(isStale(key)).toBe(true);
    for (const { key } of otherQueries) expect(isStale(key)).toBe(false);
  });

  it("RF-6 skips queries refreshed or started after the signal, reloads ones in flight at the signal", () => {
    const updates = createProjectLiveUpdates(client, projectA);
    const board = ["projects", "work", "board", projectA, {}];
    const overview = ["projects", "work", "overview", projectA];
    const timeline = ["projects", "work", "timeline", projectA, "2026-12-03"];
    const risks = ["projects", "work", "risks", projectA];
    client.setQueryData(board, []);
    client.setQueryData(overview, {});
    vi.advanceTimersByTime(1_000);
    // Lần tải này bắt đầu trước thay đổi: có thể mang dữ liệu cũ.
    void client.fetchQuery({ queryKey: timeline, queryFn: () => new Promise(() => undefined) }).catch(() => undefined);

    updates.onSignal({ projectId: projectA });
    vi.advanceTimersByTime(100);
    client.setQueryData(board, [1]); // người kéo thẻ đã tự làm mới sau khi ghi
    void client.fetchQuery({ queryKey: risks, queryFn: () => new Promise(() => undefined) }).catch(() => undefined); // bắt đầu sau tín hiệu
    vi.advanceTimersByTime(BATCH_MS);

    const invalidated = (key: readonly unknown[]) => client.getQueryCache().find({ queryKey: key })?.state.isInvalidated;
    expect(invalidated(board)).toBe(false);
    expect(invalidated(risks)).toBe(false);
    expect(invalidated(overview)).toBe(true);
    expect(invalidated(timeline)).toBe(true);
  });

  it("RF-3 uses 60 seconds when connected and 15/30 seconds otherwise", () => {
    expect(livePollMs("board", "connected")).toBe(60_000);
    expect(livePollMs("overview", "connected")).toBe(60_000);
    for (const status of ["disconnected", "disabled", "connecting"] as const) {
      expect(livePollMs("board", status)).toBe(15_000);
      expect(livePollMs("overview", status)).toBe(30_000);
    }
  });

  it("RF-4 refreshes once after reconnecting and skips the initial connection", () => {
    const invalidate = vi.spyOn(client, "invalidateQueries");
    const updates = createProjectLiveUpdates(client, projectA);

    updates.onStatus("disabled");
    updates.onStatus("connecting");
    updates.onStatus("connected");
    expect(invalidate).not.toHaveBeenCalled();

    updates.onSignal({ projectId: projectA });
    updates.onStatus("disconnected");
    updates.onStatus("connecting");
    expect(invalidate).not.toHaveBeenCalled();
    updates.onStatus("connected");
    expect(invalidate).toHaveBeenCalledTimes(1);
    updates.onStatus("connected");
    vi.advanceTimersByTime(500);
    expect(invalidate).toHaveBeenCalledTimes(1);
  });

  it("RF-5 selects the connected and fallback board messages in Vietnamese and English", () => {
    const connectedKey = boardLiveMessageKey("connected");
    expect(viMessages.ProjectWork[connectedKey]).toBe("Cập nhật tức thì");
    expect(en.ProjectWork[connectedKey]).toBe("Live updates");

    for (const status of ["disconnected", "disabled", "connecting"] as const) {
      const fallbackKey = boardLiveMessageKey(status);
      expect(viMessages.ProjectWork[fallbackKey]).toBe("Tự cập nhật mỗi 15 giây");
      expect(en.ProjectWork[fallbackKey]).toBe("Updates every 15 seconds");
    }
  });
});
