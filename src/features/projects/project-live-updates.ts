import type { QueryClient } from "@tanstack/react-query";
import type { RealtimeStatus } from "@/lib/realtime/realtime-provider";

// Gộp các tín hiệu dồn dập (vd kéo nhiều thẻ liên tiếp) thành một lần tải lại.
export const BATCH_MS = 300;

export function boardLiveMessageKey(status: RealtimeStatus) {
  return status === "connected" ? "boardLiveConnected" : "boardLive";
}

/*
 Tín hiệu chỉ đến từ thay đổi việc, nên chỉ tải lại dữ liệu công việc của đúng dự án này (board, tổng quan,
 rủi ro, timeline...), không tải lại chi tiết dự án hay thành viên.
 Bỏ qua query đã có dữ liệu mới hơn tín hiệu cuối hoặc bắt đầu tải sau tín hiệu: người vừa kéo thẻ đã tự làm
 mới sau khi ghi, tải thêm chỉ tốn request. Query đang tải dở LÚC nhận tín hiệu thì vẫn tải lại (lần đó có thể
 đã đọc dữ liệu trước thay đổi).
*/
export function createProjectLiveUpdates(queryClient: QueryClient, projectId: string) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let signalAt = 0;
  // queryHash của các query đang tải dở lúc nhận tín hiệu trong đợt gộp hiện tại.
  let inFlightAtSignal = new Set<string>();
  let missedUpdates = false;

  function cancelPending() {
    clearTimeout(timer);
    timer = undefined;
  }

  const isProjectWork = (queryKey: readonly unknown[]) =>
    queryKey[0] === "projects" && queryKey[1] === "work" && queryKey[3] === projectId;

  function refresh(since: number, inFlight: ReadonlySet<string>) {
    cancelPending();
    void queryClient.invalidateQueries({
      predicate: ({ queryKey, queryHash, state }) => {
        if (!isProjectWork(queryKey)) return false;
        if (inFlight.has(queryHash)) return true;
        return state.fetchStatus !== "fetching" && state.dataUpdatedAt < since;
      },
    });
  }

  function rememberInFlight() {
    for (const query of queryClient.getQueryCache().findAll({ fetchStatus: "fetching" })) {
      if (isProjectWork(query.queryKey)) inFlightAtSignal.add(query.queryHash);
    }
  }

  return {
    onSignal(body: unknown) {
      if (typeof body !== "object" || body === null || !("projectId" in body) || body.projectId !== projectId) return;
      signalAt = Date.now();
      rememberInFlight();
      if (timer !== undefined) return;
      timer = setTimeout(() => {
        const inFlight = inFlightAtSignal;
        inFlightAtSignal = new Set();
        refresh(signalAt, inFlight);
      }, BATCH_MS);
    },
    onStatus(status: RealtimeStatus) {
      if (status === "disconnected") missedUpdates = true;
      if (status === "connected" && missedUpdates) {
        missedUpdates = false;
        refresh(Date.now(), new Set());
      }
    },
    cancelPending,
  };
}
