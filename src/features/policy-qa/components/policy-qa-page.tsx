"use client";

import { RotateCcwIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { usePolicyQaConversation } from "../conversation-provider";
import { ChatConversation } from "./chat-conversation";

/**
 * Trang hỏi đáp chính sách (AI-2), mở cho mọi vai trò từ 18/11. Vào từ nút "Mở toàn trang" của bảng trượt trên header;
 * hội thoại dùng chung với bảng đó.
 */
export function PolicyQaPage() {
  const t = useTranslations("PolicyQa");
  const { entries, busy, reset } = usePolicyQaConversation();

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={
          entries.length > 0 && (
            <Button variant="outline" size="sm" onClick={reset} disabled={busy}>
              <RotateCcwIcon />
              {t("newConversation")}
            </Button>
          )
        }
      />
      <ChatConversation variant="page" />
    </div>
  );
}
