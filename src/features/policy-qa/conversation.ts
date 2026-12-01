import type { PolicyQaEntry, PolicyQaTurn } from "./types";

/** Khớp backend (`app.ai.policy-qa.max-question-length`, mặc định 500). Backend vẫn kiểm tra lại. */
export const MAX_QUESTION_LENGTH = 500;

/** Số lượt gần nhất gửi kèm để hiểu câu hỏi nối tiếp (backend cũng chỉ giữ chừng này). */
export const HISTORY_TURNS = 3;

/** Câu hỏi hợp lệ để gửi: có chữ, không quá dài. */
export function isValidQuestion(text: string): boolean {
  const trimmed = text.trim();
  return trimmed.length > 0 && trimmed.length <= MAX_QUESTION_LENGTH;
}

/**
 * Lịch sử gửi kèm: các lượt gần nhất ĐÃ được trả lời. Câu bị từ chối, đang chờ hoặc lỗi không có câu trả lời để nhớ nên
 * bỏ qua.
 */
export function toHistory(entries: PolicyQaEntry[], turns: number = HISTORY_TURNS): PolicyQaTurn[] {
  return entries
    .filter((entry) => entry.state === "done" && entry.answer?.answered)
    .slice(-turns)
    .map((entry) => ({ question: entry.question, answer: entry.answer?.answer ?? "" }));
}

/** Hội thoại chỉ giữ trong bộ nhớ, gắn với người hỏi: đổi người dùng thì không thấy hội thoại cũ. */
export type PolicyQaConversation = { ownerId: string | null; entries: PolicyQaEntry[] };

export const EMPTY_CONVERSATION: PolicyQaConversation = { ownerId: null, entries: [] };

export function entriesOf(conversation: PolicyQaConversation, userId: string | undefined): PolicyQaEntry[] {
  return userId && conversation.ownerId === userId ? conversation.entries : EMPTY_CONVERSATION.entries;
}

/** Thêm một câu hỏi của `userId`; hội thoại của người khác bị bỏ. */
export function addEntry(
  conversation: PolicyQaConversation,
  userId: string,
  entry: PolicyQaEntry,
): PolicyQaConversation {
  return { ownerId: userId, entries: [...entriesOf(conversation, userId), entry] };
}

export function updateEntry(
  conversation: PolicyQaConversation,
  id: string,
  patch: Partial<PolicyQaEntry>,
): PolicyQaConversation {
  return {
    ...conversation,
    entries: conversation.entries.map((entry) => (entry.id === id ? { ...entry, ...patch } : entry)),
  };
}

export function removeEntry(conversation: PolicyQaConversation, id: string): PolicyQaConversation {
  return { ...conversation, entries: conversation.entries.filter((entry) => entry.id !== id) };
}

/** "true"/"false" của tham số kiểu BOOLEAN; mọi giá trị khác giữ nguyên (số, giờ, khoảng thời gian ISO). */
export function booleanOf(value: string): boolean | null {
  if (value === "true") return true;
  if (value === "false") return false;
  return null;
}
