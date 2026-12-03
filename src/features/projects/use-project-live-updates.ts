"use client";

import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useRealtimeStatus, useRealtimeSubscription } from "@/lib/realtime/realtime-provider";
import { createProjectLiveUpdates } from "./project-live-updates";

export function useProjectLiveUpdates(projectId: string) {
  const queryClient = useQueryClient();
  const status = useRealtimeStatus();
  const updates = useRef<ReturnType<typeof createProjectLiveUpdates> | null>(null);

  useEffect(() => {
    const current = createProjectLiveUpdates(queryClient, projectId);
    updates.current = current;
    return () => {
      updates.current = null;
      current.cancelPending();
    };
  }, [queryClient, projectId]);

  useRealtimeSubscription(`/topic/projects/${projectId}/board`, (body) => updates.current?.onSignal(body));

  useEffect(() => {
    updates.current?.onStatus(status);
  }, [queryClient, projectId, status]);
}
