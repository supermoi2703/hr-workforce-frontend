"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createSpecialDays, deleteSpecialDays, listSpecialDays } from "./api";

const calendarKey = ["office-calendar"] as const;

export function useSpecialDays(year: string, officeId: string | null) {
  return useQuery({
    queryKey: [...calendarKey, year, officeId],
    queryFn: () => listSpecialDays(year, officeId),
    staleTime: Infinity,
  });
}

export function useCalendarChanges() {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: calendarKey });
  const create = useMutation({ mutationFn: createSpecialDays, onSuccess: refresh });
  const remove = useMutation({ mutationFn: deleteSpecialDays, onSuccess: refresh });
  return { create, remove };
}
