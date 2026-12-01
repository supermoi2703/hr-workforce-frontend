"use client";

import { useEffect, useRef, useState, type Ref } from "react";
import { AlertCircleIcon, InfoIcon, SendIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { isValidQuestion, MAX_QUESTION_LENGTH } from "../conversation";
import { usePolicyQaConversation } from "../conversation-provider";
import { usePolicyQaStatus } from "../hooks";
import { AnswerCard, QuestionBubble } from "./answer-card";

const SUGGESTIONS = ["leave", "remote", "lunch", "approval"] as const;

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
            <div className="space-y-3 rounded-xl border border-dashed p-6">
              <p className="text-sm font-medium">{t("suggestionsTitle")}</p>
              <div className="flex flex-wrap gap-2">
                {SUGGESTIONS.map((key) => (
                  <Button
                    key={key}
                    variant="outline"
                    size="sm"
                    className="h-auto py-1.5 text-left whitespace-normal"
                    disabled={disabled}
                    onClick={() => submit(t(`suggestions.${key}`))}
                  >
                    {t(`suggestions.${key}`)}
                  </Button>
                ))}
              </div>
            </div>
          ) : (
            entries.map((entry) => (
              <div key={entry.id} className="space-y-2">
                <QuestionBubble>{entry.question}</QuestionBubble>
                <AnswerCard entry={entry} onRetry={retry} />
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
