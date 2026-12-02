"use client";

import { useEffect, useRef, useState, type Ref } from "react";
import {
  AlertCircleIcon,
  ClipboardCheckIcon,
  ClockIcon,
  HouseIcon,
  InfoIcon,
  MessageSquareTextIcon,
  SendIcon,
  TreePalmIcon,
  type LucideIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { IconTile, type DomainTone } from "@/components/shared/icon-tile";
import { cn } from "@/lib/utils";
import { isValidQuestion, MAX_QUESTION_LENGTH } from "../conversation";
import { usePolicyQaConversation } from "../conversation-provider";
import { usePolicyQaStatus } from "../hooks";
import { AnswerCard, AssistantAvatar, QuestionBubble } from "./answer-card";

/** Câu hỏi gợi ý: icon và màu theo chủ đề (nghỉ phép, WFH, giờ làm, duyệt đơn). */
const SUGGESTIONS: { key: "leave" | "remote" | "lunch" | "approval"; icon: LucideIcon; tone: DomainTone }[] = [
  { key: "leave", icon: TreePalmIcon, tone: "leave" },
  { key: "remote", icon: HouseIcon, tone: "leave" },
  { key: "lunch", icon: ClockIcon, tone: "time" },
  { key: "approval", icon: ClipboardCheckIcon, tone: "approval" },
];

type ChatConversationProps = {
  /** "page": cuộn cùng trang, ô nhập dính đáy. "panel": vùng tin nhắn cuộn riêng trong bảng trượt. */
  variant: "page" | "panel";
  inputRef?: Ref<HTMLTextAreaElement>;
};

/** Phần hỏi đáp dùng chung: trạng thái trợ lý, câu gợi ý, các lượt hỏi đáp và ô nhập. */
export function ChatConversation({ variant, inputRef }: ChatConversationProps) {
  const t = useTranslations("PolicyQa");
  const status = usePolicyQaStatus();
  const { entries, busy, ask, retry } = usePolicyQaConversation();
  const [text, setText] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  const panel = variant === "panel";
  const disabled = status.data ? !status.data.enabled : false;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [entries.length]);

  function submit(question: string) {
    if (disabled) return;
    if (ask(question)) setText("");
  }

  return (
    <div className={cn("flex flex-col gap-4", panel && "min-h-0 flex-1 gap-0")}>
      <div className={cn("flex flex-col gap-4", panel && "min-h-0 flex-1 overflow-y-auto p-4")}>
        {disabled && (
          <Alert variant="destructive">
            <AlertCircleIcon />
            <AlertDescription>{t("status.disabled")}</AlertDescription>
          </Alert>
        )}
        {status.data?.enabled && status.data.mode !== "HYBRID" && (
          <Alert>
            <InfoIcon />
            <AlertDescription>{t("status.keywordOnly")}</AlertDescription>
          </Alert>
        )}

        <section className={cn("flex flex-col gap-4", !panel && "min-h-64")} aria-live="polite">
          {entries.length === 0 ? (
            <div className="flex flex-col items-center gap-5 rounded-xl border bg-card px-4 py-8 text-center">
              <IconTile icon={MessageSquareTextIcon} tone="project" className="size-12 rounded-xl [&>svg]:size-6" />
              <div className="space-y-1">
                <p className="font-heading text-base font-medium">{t("emptyTitle")}</p>
                <p className="text-sm text-muted-foreground">{t("emptyDescription")}</p>
              </div>
              <div className="w-full space-y-2">
                <p className="text-xs font-medium text-muted-foreground">{t("suggestionsTitle")}</p>
                {/* Bảng trượt hẹp: một cột; trang đầy đủ: hai cột. */}
                <div className={cn("grid gap-2 text-left", !panel && "sm:grid-cols-2")}>
                  {SUGGESTIONS.map(({ key, icon, tone }) => (
                    <button
                      key={key}
                      type="button"
                      disabled={disabled}
                      onClick={() => submit(t(`suggestions.${key}`))}
                      className="flex items-center gap-3 rounded-lg border bg-card p-3 text-sm transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-50"
                    >
                      <IconTile icon={icon} tone={tone} className="size-8" />
                      <span>{t(`suggestions.${key}`)}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            entries.map((entry) => (
              <div key={entry.id} className="space-y-2">
                <QuestionBubble>{entry.question}</QuestionBubble>
                <div className="flex items-start gap-2.5">
                  <AssistantAvatar />
                  <div className="min-w-0 flex-1">
                    <AnswerCard entry={entry} onRetry={retry} />
                  </div>
                </div>
              </div>
            ))
          )}
          <div ref={bottomRef} />
        </section>
      </div>

      <form
        className={cn(
          "space-y-2",
          panel ? "border-t p-4" : "sticky bottom-0 bg-background/95 pt-2 pb-1 backdrop-blur",
        )}
        onSubmit={(event) => {
          event.preventDefault();
          submit(text);
        }}
      >
        <div className="flex items-end gap-2">
          <Textarea
            ref={inputRef}
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              // Enter gửi, Shift + Enter xuống dòng; đang gõ tiếng Việt bằng bộ gõ (IME) thì Enter là chốt chữ, không gửi
              if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                submit(text);
              }
            }}
            placeholder={t("placeholder")}
            aria-label={t("inputLabel")}
            maxLength={MAX_QUESTION_LENGTH}
            rows={2}
            className="min-h-14 resize-none"
            disabled={disabled}
          />
          <Button type="submit" disabled={busy || disabled || !isValidQuestion(text)}>
            <SendIcon />
            {t("ask")}
          </Button>
        </div>
        <p className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>{t("hint")}</span>
          <span className={cn(text.length > MAX_QUESTION_LENGTH * 0.9 && "text-destructive")}>
            {text.length}/{MAX_QUESTION_LENGTH}
          </span>
        </p>
      </form>
    </div>
  );
}
