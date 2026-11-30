import type { AssistantEntry } from "./types";

/** Số lượt giữ lại cho mỗi dự án (bỏ lượt cũ nhất). */
export const MAX_SAVED_ENTRIES = 20;
const VERSION = 1;

/** Khoá theo người dùng + dự án: đổi tài khoản trên cùng tab không thấy hội thoại của người trước. */
export const assistantStorageKey = (userId: string, projectId: string) => `allocation-assistant:${userId}:${projectId}`;

/** Chuỗi lưu vào sessionStorage. Lỗi (đối tượng Error) không chuyển được thành JSON nên không lưu. */
export function serializeEntries(entries: AssistantEntry[]): string {
  const saved = entries
    .slice(-MAX_SAVED_ENTRIES)
    .map(({ id, question, taskId, status, answer, answeredAt }) => ({ id, question, taskId, status, answer, answeredAt }));
  return JSON.stringify({ v: VERSION, entries: saved });
}

function isEntry(value: unknown): value is AssistantEntry {
  if (typeof value !== "object" || value === null) return false;
  const entry = value as Record<string, unknown>;
  return (
    typeof entry.id === "number" &&
    typeof entry.question === "string" &&
    (entry.taskId === null || typeof entry.taskId === "string") &&
    typeof entry.status === "string"
  );
}

/**
 * Đọc lại hội thoại đã lưu. Lượt đã có câu trả lời giữ nguyên; lượt đang chờ hoặc lỗi lúc tải lại trang thành
 * "interrupted" (request cũ đã mất, không tự gửi lại để khỏi tốn hạn mức Gemini). Dữ liệu hỏng hoặc khác phiên bản: bỏ.
 */
export function parseEntries(raw: string | null): AssistantEntry[] {
  if (!raw) return [];
  try {
    const data: unknown = JSON.parse(raw);
    if (typeof data !== "object" || data === null) return [];
    const { v, entries } = data as { v?: unknown; entries?: unknown };
    if (v !== VERSION || !Array.isArray(entries)) return [];
    return entries.filter(isEntry).map((entry) =>
      entry.status === "done" && entry.answer?.understood
        ? entry
        : { id: entry.id, question: entry.question, taskId: entry.taskId, status: "interrupted" as const },
    );
  } catch {
    return [];
  }
}

/** Id cho lượt tiếp theo, sau các lượt đã khôi phục. */
export const nextEntryId = (entries: AssistantEntry[]) => entries.reduce((max, entry) => Math.max(max, entry.id), 0) + 1;
