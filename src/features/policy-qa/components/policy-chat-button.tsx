"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Maximize2Icon, MessageSquareTextIcon, RotateCcwIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button, buttonVariants } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useCurrentUser } from "@/lib/auth/auth-provider";
import { usePolicyQaConversation } from "../conversation-provider";
import { POLICY_QA_PATH, POLICY_QA_PERMISSION } from "../hooks";
import { ChatConversation } from "./chat-conversation";

/**
 * Nút trên header mở bảng hỏi đáp chính sách (AI-2). Chỉ hiện khi có quyền (backend vẫn tự kiểm tra), ẩn ở trang đầy đủ
 * vì trang đó đã là khung hỏi đáp. Trạng thái trợ lý chỉ được gọi khi bảng mở.
 */
export function PolicyChatButton() {
  const t = useTranslations("PolicyQa");
  const { can } = useCurrentUser();
  const pathname = usePathname();
  const { entries, busy, reset } = usePolicyQaConversation();
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  if (!can({ permissions: [POLICY_QA_PERMISSION] }) || pathname === POLICY_QA_PATH) return null;

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger render={<Button variant="ghost" size="icon" aria-label={t("panel.open")} />}>
        <MessageSquareTextIcon />
      </SheetTrigger>
      <SheetContent
        className="w-full gap-0 sm:max-w-lg"
        initialFocus={inputRef}
        // Bấm link trong bảng (mở bài đăng, mở toàn trang) thì đóng bảng để thấy trang vừa mở
        onClick={(event) => {
          if ((event.target as HTMLElement).closest("a[href]")) setOpen(false);
        }}
      >
        <SheetHeader className="border-b pr-12">
          <SheetTitle>{t("title")}</SheetTitle>
          <SheetDescription>{t("description")}</SheetDescription>
          <div className="mt-2 flex flex-wrap gap-2">
            <Link
              href={POLICY_QA_PATH}
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              <Maximize2Icon />
              {t("panel.openFullPage")}
            </Link>
            {entries.length > 0 && (
              <Button variant="ghost" size="sm" onClick={reset} disabled={busy}>
                <RotateCcwIcon />
                {t("newConversation")}
              </Button>
            )}
          </div>
        </SheetHeader>
        <ChatConversation variant="panel" inputRef={inputRef} />
      </SheetContent>
    </Sheet>
  );
}
