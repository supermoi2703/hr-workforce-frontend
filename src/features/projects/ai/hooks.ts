"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { isApiError } from "@/lib/api/errors";
import { readSessionData, writeSessionData } from "@/lib/auth/session-data";
import { useWorkErrorMessage } from "../work-hooks";
import { askAssistant, getAssistantStatus, getTaskProfile } from "./api";
import { historyFor } from "./assistant-rules";
import { assistantStorageKey, nextEntryId, parseEntries, serializeEntries } from "./assistant-storage";
import type { AssistantEntry, AssistantTurn, TaskProfileInput } from "./types";

/** Trợ lý đang bật không. Lỗi khi hỏi trạng thái thì coi như tắt (ẩn nút), không báo lỗi. */
export function useAssistantStatus() {
  const query = useQuery({
    queryKey: ["allocation-assistant", "status"],
    queryFn: getAssistantStatus,
    staleTime: 60_000,
    retry: false,
  });
  return query.data?.enabled === true;
}

/** Không lưu vào cache của React Query: backend đã giữ kết quả theo nội dung việc, gọi lại không tốn hạn mức. */
export const useTaskProfile = (projectId: string) =>
  useMutation({ mutationFn: (input: TaskProfileInput) => getTaskProfile(projectId, input) });

const AI_ERRORS = { FEATURE_DISABLED: "disabled", AI_SERVICE_UNAVAILABLE: "unavailable" } as const;

/**
 * Lỗi riêng của trợ lý (tắt, không gọi được AI, quá giới hạn); còn lại như các thao tác khác của dự án.
 *
 * 429 có hai nguồn cùng mã (5 lần / người và giới hạn chung của cả hệ thống), nên câu không nói "bạn đã hết lượt";
 * có `Retry-After` thì nói rõ số giây, không có thì dùng câu chung.
 */
export function useAiErrorMessage() {
  const t = useTranslations("AllocationAi.errors");
  const fallback = useWorkErrorMessage();
  return useCallback(
    (error: unknown) => {
      if (isApiError(error) && error.code in AI_ERRORS) return t(AI_ERRORS[error.code as keyof typeof AI_ERRORS]);
      if (isApiError(error) && error.status === 429 && error.retryAfterSeconds && error.retryAfterSeconds > 0) {
        return t("rateLimited", { seconds: Math.ceil(error.retryAfterSeconds) });
      }
      return fallback(error);
    },
    [t, fallback],
  );
}

/**
 * Hội thoại với trợ lý phân bổ của một dự án. Mỗi câu hỏi gửi kèm điều kiện 2 lượt trả lời gần nhất để hỏi nối tiếp.
 *
 * Lưu trong sessionStorage theo người dùng + dự án: F5, sang trang khác (bấm một người để xem phân bổ) rồi quay lại vẫn
 * còn; đăng xuất hoặc hết phiên thì xoá (`clearSessionData` trong auth-provider), đóng tab cũng mất.
 *
 * @param userId người đang đăng nhập; null = không lưu
 */
export function useAssistantConversation(projectId: string, userId: string | null) {
  const key = userId ? assistantStorageKey(userId, projectId) : null;
  const [state, setState] = useState(() => load(key));
  // Đổi dự án / người dùng mà trang không dựng lại: đọc hội thoại của khoá mới
  if (state.key !== key) setState(load(key));
  const { entries } = state;
  const nextId = useRef(nextEntryId(entries));
  const pending = entries.some((entry) => entry.status === "pending");

  useEffect(() => {
    if (state.key) writeSessionData(state.key, serializeEntries(state.entries));
  }, [state]);

  /** Chỉ sửa hội thoại của khoá đã gửi câu hỏi (câu trả lời về muộn sau khi đổi dự án thì bỏ). */
  const update = useCallback((forKey: string | null, change: (list: AssistantEntry[]) => AssistantEntry[]) => {
    setState((current) => (current.key === forKey ? { ...current, entries: change(current.entries) } : current));
  }, []);

  const run = useCallback(
    (id: number, question: string, taskId: string | null, history: AssistantTurn[]) => {
      askAssistant(projectId, { question, taskId, history }).then(
        (answer) =>
          update(key, (list) =>
            list.map((entry) =>
              entry.id === id ? { ...entry, status: "done", answer, answeredAt: new Date().toISOString() } : entry,
            ),
          ),
        (error: unknown) =>
          update(key, (list) => list.map((entry) => (entry.id === id ? { ...entry, status: "error", error } : entry))),
      );
    },
    [projectId, key, update],
  );

  const ask = useCallback(
    (question: string, taskId: string | null) => {
      const id = Math.max(nextId.current, nextEntryId(entries));
      nextId.current = id + 1;
      const history = historyFor(entries);
      update(key, (list) => [...list, { id, question, taskId, status: "pending" }]);
      run(id, question, taskId, history);
    },
    [entries, key, run, update],
  );

  const retry = useCallback(
    (id: number) => {
      const entry = entries.find((item) => item.id === id);
      if (!entry) return;
      const history = historyFor(entries.slice(0, entries.indexOf(entry)));
      update(key, (list) => list.map((item) => (item.id === id ? { ...item, status: "pending", error: undefined } : item)));
      run(id, entry.question, entry.taskId, history);
    },
    [entries, key, run, update],
  );

  const clear = useCallback(() => update(key, () => []), [key, update]);
  return { entries, pending, ask, retry, clear };
}

function load(key: string | null): { key: string | null; entries: AssistantEntry[] } {
  return { key, entries: key ? parseEntries(readSessionData(key)) : [] };
}
