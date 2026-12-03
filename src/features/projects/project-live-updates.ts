import type { QueryClient } from "@tanstack/react-query";
import type { RealtimeStatus } from "@/lib/realtime/realtime-provider";
import { projectKeys } from "./hooks";

const BATCH_MS = 500;

export function boardLiveMessageKey(status: RealtimeStatus) {
  return status === "connected" ? "boardLiveConnected" : "boardLive";
}

export function createProjectLiveUpdates(queryClient: QueryClient, projectId: string) {
  const [scope, detail, detailId] = projectKeys.detail(projectId);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let missedUpdates = false;

  function cancelPending() {
    clearTimeout(timer);
    timer = undefined;
  }

  function refresh() {
    cancelPending();
    void queryClient.invalidateQueries({
      predicate: ({ queryKey, state: { data } }) => {
        if (queryKey[0] !== scope) return false;
        if (queryKey[1] === "work") return queryKey[3] === projectId;
        if (queryKey[1] !== detail) return false;
        // Chi tiết mở bằng mã dự án thì UUID nằm trong dữ liệu cache.
        return queryKey[2] === detailId ||
          (typeof data === "object" && data !== null && "id" in data && data.id === projectId);
      },
    });
  }

  return {
    onSignal(body: unknown) {
      if (typeof body !== "object" || body === null || !("projectId" in body) || body.projectId !== projectId) return;
      if (timer === undefined) timer = setTimeout(refresh, BATCH_MS);
    },
    onStatus(status: RealtimeStatus) {
      if (status === "disconnected") missedUpdates = true;
      if (status === "connected" && missedUpdates) {
        missedUpdates = false;
        refresh();
      }
    },
    cancelPending,
  };
}
