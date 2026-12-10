"use client";

import type { ReactNode } from "react";
import { SparklesIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { IconTile } from "@/components/shared/icon-tile";
import { cn } from "@/lib/utils";

// Mảnh giao diện chat của trợ lý phân bổ. Làm riêng, không dùng chung với hỏi đáp chính sách (chức năng của người khác,
// hai khung được phép khác nhau).

/** Avatar tròn của trợ lý: sm cạnh câu trả lời và tiêu đề, lg ở màn hình mở đầu. */
export function AssistantAvatar({ size = "sm" }: { size?: "sm" | "lg" }) {
  const t = useTranslations("AllocationAi.assistant");
  return (
    <span role="img" aria-label={t("avatar")} className="shrink-0">
      <IconTile
        icon={SparklesIcon}
        tone="project"
        className={cn("rounded-full", size === "lg" ? "size-12 [&>svg]:size-6" : "size-8")}
      />
    </span>
  );
}

/** Câu hỏi của người dùng, canh phải. */
export function QuestionBubble({ children }: { children: string }) {
  return (
    <div className="flex justify-end">
      <p className="max-w-[85%] rounded-2xl rounded-br-sm bg-primary px-4 py-2 text-sm break-words whitespace-pre-wrap text-primary-foreground">
        {children}
      </p>
    </div>
  );
}

/** Một lượt của trợ lý: avatar bên trái, nội dung bên phải; `footer` (giờ trả lời) thẳng hàng với nội dung. */
export function AssistantTurn({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="flex items-start gap-2.5">
      <AssistantAvatar />
      <div className="grid min-w-0 flex-1 gap-1.5">
        {children}
        {footer && <p className="text-xs text-muted-foreground">{footer}</p>}
      </div>
    </div>
  );
}

/** Ba chấm nhấp nháy lệch pha: trợ lý đang xử lý. */
export function TypingDots() {
  return (
    <span className="inline-flex items-center gap-1" aria-hidden>
      {[0, 1, 2].map((dot) => (
        <span key={dot} className="size-1.5 animate-pulse rounded-full bg-muted-foreground" style={{ animationDelay: `${dot * 200}ms` }} />
      ))}
    </span>
  );
}
