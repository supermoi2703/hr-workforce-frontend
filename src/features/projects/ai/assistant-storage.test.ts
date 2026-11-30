import { describe, expect, it } from "vitest";
import { MAX_SAVED_ENTRIES, assistantStorageKey, nextEntryId, parseEntries, serializeEntries } from "./assistant-storage";
import type { AssistantAnswer, AssistantEntry } from "./types";

const answer = { kind: "TEAM", understood: { intent: "TEAM_AVAILABILITY" } } as unknown as AssistantAnswer;

const done: AssistantEntry = {
  id: 1,
  question: "Ai còn trống tuần sau?",
  taskId: null,
  status: "done",
  answer,
  answeredAt: "2026-12-01T07:05:00.000Z",
};

describe("lưu hội thoại trợ lý", () => {
  it("khoá theo người dùng và dự án", () => {
    expect(assistantStorageKey("u1", "p1")).not.toBe(assistantStorageKey("u2", "p1"));
    expect(assistantStorageKey("u1", "p1")).not.toBe(assistantStorageKey("u1", "p2"));
  });

  it("lượt đã trả lời đọc lại y nguyên", () => {
    expect(parseEntries(serializeEntries([done]))).toEqual([done]);
  });

  it("lượt đang chờ hoặc lỗi khi tải lại thành 'interrupted', không giữ lỗi", () => {
    const pending: AssistantEntry = { id: 2, question: "Rủi ro?", taskId: "t1", status: "pending" };
    const failed: AssistantEntry = { id: 3, question: "Cần 2 người", taskId: null, status: "error", error: new Error("x") };
    const saved = serializeEntries([pending, failed]);
    expect(saved).not.toContain("error\":{");
    expect(parseEntries(saved)).toEqual([
      { id: 2, question: "Rủi ro?", taskId: "t1", status: "interrupted" },
      { id: 3, question: "Cần 2 người", taskId: null, status: "interrupted" },
    ]);
  });

  it(`chỉ giữ ${MAX_SAVED_ENTRIES} lượt gần nhất`, () => {
    const many = Array.from({ length: MAX_SAVED_ENTRIES + 5 }, (_, i) => ({ ...done, id: i + 1 }));
    const restored = parseEntries(serializeEntries(many));
    expect(restored).toHaveLength(MAX_SAVED_ENTRIES);
    expect(restored[0].id).toBe(6);
    expect(nextEntryId(restored)).toBe(MAX_SAVED_ENTRIES + 6);
  });

  it("dữ liệu hỏng, khác phiên bản hoặc sai dạng thì bỏ", () => {
    expect(parseEntries(null)).toEqual([]);
    expect(parseEntries("{")).toEqual([]);
    expect(parseEntries(JSON.stringify({ v: 99, entries: [done] }))).toEqual([]);
    expect(parseEntries(JSON.stringify({ v: 1, entries: [{ id: "1" }, done] }))).toEqual([done]);
    expect(parseEntries(JSON.stringify({ v: 1, entries: [{ ...done, answer: {} }] }))[0].status).toBe("interrupted");
  });

  it("chưa có lượt nào thì id bắt đầu từ 1", () => {
    expect(nextEntryId([])).toBe(1);
  });
});
