"use client";

import { createContext, useContext, useRef, useState, type ReactNode } from "react";
import { useCurrentUser } from "@/lib/auth/auth-provider";
import {
  addEntry,
  EMPTY_CONVERSATION,
  entriesOf,
  isValidQuestion,
  removeEntry,
  toHistory,
  updateEntry,
} from "./conversation";
import { useAskPolicyQa } from "./hooks";
import type { PolicyQaEntry } from "./types";

type PolicyQaConversationValue = {
  entries: PolicyQaEntry[];
  /** Đang chờ trả lời: không gửi thêm câu mới. */
  busy: boolean;
  /** Trả false nếu không gửi (câu không hợp lệ hoặc đang chờ). */
  ask: (question: string) => boolean;
  retry: (entry: PolicyQaEntry) => void;
  reset: () => void;
};

const PolicyQaConversationContext = createContext<PolicyQaConversationValue | null>(null);

/**
 * Giữ một cuộc hỏi đáp dùng chung cho bảng trượt trên header và trang đầy đủ. Đặt ở layout nên chuyển trang hay đóng
 * bảng không mất hội thoại, câu đang chờ vẫn nhận được trả lời. Tải lại trang hoặc đăng xuất thì mất. Mỗi câu hỏi gửi
 * kèm vài lượt đã được trả lời gần nhất để hiểu câu hỏi nối tiếp.
 */
export function PolicyQaConversationProvider({ children }: { children: ReactNode }) {
  const { user } = useCurrentUser();
  const userId = user?.id;
  const { mutate } = useAskPolicyQa();
  const [conversation, setConversation] = useState(EMPTY_CONVERSATION);
  const nextId = useRef(0);

  const entries = entriesOf(conversation, userId);
  const busy = entries.some((entry) => entry.state === "pending");

  function send(raw: string, previous: PolicyQaEntry[]): boolean {
    const question = raw.trim();
    if (!userId || busy || !isValidQuestion(question)) return false;
    const id = String(nextId.current++);
    setConversation((current) => addEntry(current, userId, { id, question, state: "pending" }));
    mutate(
      { question, history: toHistory(previous) },
      {
        onSuccess: (answer) => setConversation((current) => updateEntry(current, id, { state: "done", answer })),
        onError: (error) => setConversation((current) => updateEntry(current, id, { state: "error", error })),
      },
    );
    return true;
  }

  const value: PolicyQaConversationValue = {
    entries,
    busy,
    ask: (question) => send(question, entries),
    retry: (entry) => {
      if (busy) return;
      setConversation((current) => removeEntry(current, entry.id));
      send(
        entry.question,
        entries.filter((item) => item.id !== entry.id),
      );
    },
    reset: () => setConversation(EMPTY_CONVERSATION),
  };

  return <PolicyQaConversationContext.Provider value={value}>{children}</PolicyQaConversationContext.Provider>;
}

export function usePolicyQaConversation(): PolicyQaConversationValue {
  const value = useContext(PolicyQaConversationContext);
  if (!value) throw new Error("usePolicyQaConversation requires PolicyQaConversationProvider");
  return value;
}
