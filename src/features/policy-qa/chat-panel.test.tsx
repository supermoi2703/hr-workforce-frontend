import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { findNavMatch } from "@/components/shared/app-shell/navigation";
import en from "../../../messages/en.json";
import viMessages from "../../../messages/vi.json";
import { ChatConversation } from "./components/chat-conversation";
import { PolicyChatButton } from "./components/policy-chat-button";
import { addEntry, EMPTY_CONVERSATION, entriesOf, removeEntry, updateEntry } from "./conversation";
import { PolicyQaConversationProvider } from "./conversation-provider";
import { POLICY_QA_PATH } from "./hooks";
import type { PolicyQaEntry } from "./types";

const state = vi.hoisted(() => ({ allowed: true, pathname: "/" }));

vi.mock("@/lib/auth/auth-provider", () => ({
  useCurrentUser: () => ({ user: { id: "u1" }, can: () => state.allowed }),
}));
vi.mock("next/navigation", () => ({ usePathname: () => state.pathname }));

const pending = (id: string, question: string): PolicyQaEntry => ({ id, question, state: "pending" });

function render(children: ReactNode) {
  return renderToStaticMarkup(
    <NextIntlClientProvider locale="vi" messages={viMessages} timeZone="Asia/Ho_Chi_Minh">
      <QueryClientProvider client={new QueryClient()}>
        <PolicyQaConversationProvider>{children}</PolicyQaConversationProvider>
      </QueryClientProvider>
    </NextIntlClientProvider>,
  );
}

beforeEach(() => {
  state.allowed = true;
  state.pathname = "/";
});

describe("hội thoại dùng chung", () => {
  const first = addEntry(EMPTY_CONVERSATION, "u1", pending("0", "Q1"));

  it("chỉ chủ hội thoại thấy các lượt hỏi", () => {
    expect(entriesOf(first, "u1").map((entry) => entry.question)).toEqual(["Q1"]);
    expect(entriesOf(first, "u2")).toEqual([]);
    expect(entriesOf(first, undefined)).toEqual([]);
  });

  it("người khác hỏi thì hội thoại cũ bị bỏ", () => {
    const next = addEntry(first, "u2", pending("1", "Q2"));

    expect(entriesOf(next, "u2").map((entry) => entry.question)).toEqual(["Q2"]);
    expect(entriesOf(next, "u1")).toEqual([]);
  });

  it("câu trả lời về muộn của hội thoại đã bỏ không ảnh hưởng hội thoại mới", () => {
    const next = addEntry(first, "u2", pending("1", "Q2"));

    expect(updateEntry(next, "0", { state: "done" })).toEqual(next);
  });

  it("cập nhật và xóa đúng một mục", () => {
    const two = addEntry(first, "u1", pending("1", "Q2"));

    expect(updateEntry(two, "1", { state: "error" }).entries.map((entry) => entry.state)).toEqual([
      "pending",
      "error",
    ]);
    expect(removeEntry(two, "0").entries.map((entry) => entry.id)).toEqual(["1"]);
  });
});

describe("nút hỏi đáp trên header", () => {
  const label = viMessages.PolicyQa.panel.open;

  it("hiện khi có quyền", () => {
    expect(render(<PolicyChatButton />)).toContain(`aria-label="${label}"`);
  });

  it("ẩn khi không có quyền", () => {
    state.allowed = false;

    expect(render(<PolicyChatButton />)).toBe("");
  });

  it("ẩn ở trang hỏi đáp đầy đủ", () => {
    state.pathname = POLICY_QA_PATH;

    expect(render(<PolicyChatButton />)).toBe("");
  });
});

describe("khung hỏi đáp", () => {
  it.each(["page", "panel"] as const)("kiểu %s hiện gợi ý và ô nhập khi chưa hỏi gì", (variant) => {
    const html = render(<ChatConversation variant={variant} />);

    expect(html).toContain(viMessages.PolicyQa.suggestions.leave);
    expect(html).toContain(`aria-label="${viMessages.PolicyQa.inputLabel}"`);
  });
});

describe("menu", () => {
  it("không còn mục hỏi đáp chính sách và hỏi đáp dữ liệu", () => {
    expect(findNavMatch(POLICY_QA_PATH)).toBeNull();
    expect(findNavMatch("/lab/data-qa")).toBeNull();
  });

  it("chữ của breadcrumb và nút có ở cả hai ngôn ngữ", () => {
    for (const messages of [en, viMessages]) {
      expect(messages.Shell.policyQa).toBeTruthy();
      expect(messages.PolicyQa.panel.openFullPage).toBeTruthy();
    }
  });
});
