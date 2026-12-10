"use client";

import { useEffect, useRef, useState } from "react";
import { RotateCcwIcon, SendIcon, Trash2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { formatDateTime, formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { SuggestAssigneeDialog } from "../components/suggest-assignee-dialog";
import { TaskFormDialog } from "../components/task-form-dialog";
import type { Project } from "../types";
import type { Task } from "../work-types";
import type { SuggestionInitialCriteria } from "../components/suggest-assignee-dialog";
import { AssistantAnswerView, Examples } from "./assistant-answer";
import { AssistantAvatar, AssistantTurn, QuestionBubble, TypingDots } from "./chat-parts";
import { MAX_QUESTION_LENGTH, criteriaForCreated, criteriaForTask, needsAssignee, taskFromWork } from "./assistant-rules";
import { useAiErrorMessage, type useAssistantConversation } from "./hooks";
import type { Understood } from "./types";

type Conversation = ReturnType<typeof useAssistantConversation>;

/** Câu trả lời trong ngày chỉ ghi giờ; hôm trước (tab mở qua đêm) ghi cả ngày. */
function answeredTime(iso: string) {
  return new Date(iso).toDateString() === new Date().toDateString() ? formatTime(iso) : formatDateTime(iso);
}

/**
 * Bảng "Trợ lý AI" bên phải trang dự án (workload bước 6, phần B): PM hỏi bằng câu, trợ lý hiểu thành điều kiện rồi hiện
 * kết quả của lõi luật. Chỉ người điều phối dự án mở được (người gọi kiểm tra). Hội thoại do trang giữ và lưu trong
 * sessionStorage (`useAssistantConversation`): đóng mở lại, F5, sang trang khác rồi quay lại vẫn còn; đăng xuất thì xoá.
 *
 * @param task việc đang mở khi bấm "Hỏi trợ lý" trong task (ngữ cảnh "việc này"); null = cả dự án
 * @param onOpenPerson bấm một người ở câu "Ai còn trống": trang mở lịch của người đó trong dự án (from = ngày đầu đã hỏi)
 */
export function AssistantSheet({
  project,
  open,
  onOpenChange,
  conversation,
  task,
  onOpenTask,
  onOpenPerson,
}: {
  project: Project;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  conversation: Conversation;
  task: { id: string; key: string } | null;
  onOpenTask: (key: string) => void;
  onOpenPerson: (employeeId: string, from: string | null) => void;
}) {
  const t = useTranslations("AllocationAi.assistant");
  const errorMessage = useAiErrorMessage();
  const [text, setText] = useState("");
  const [suggesting, setSuggesting] = useState<Understood | null>(null);
  const [creating, setCreating] = useState<Understood | null>(null);
  // Việc vừa tạo từ "Tạo task với yêu cầu này": mở luôn "Gợi ý người" để giao (1 việc = 1 người)
  const [assigning, setAssigning] = useState<{ taskId: string; taskKey: string; criteria: SuggestionInitialCriteria } | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const { entries, pending, ask, retry, clear } = conversation;

  useEffect(() => {
    if (open) bottomRef.current?.scrollIntoView({ block: "end" });
  }, [entries, open]);

  function submit(question: string) {
    const trimmed = question.trim();
    if (!trimmed || trimmed.length > MAX_QUESTION_LENGTH || pending) return;
    ask(trimmed, task?.id ?? null);
    setText("");
  }

  const actions = {
    onOpenSuggest: (understood: Understood) => setSuggesting(understood),
    onCreateTask: (understood: Understood) => setCreating(understood),
    onOpenTask: (key: string) => {
      onOpenChange(false);
      onOpenTask(key);
    },
    onOpenPerson,
    onAsk: submit,
  };

  function created(task: Task, understood: Understood) {
    setCreating(null);
    if (!needsAssignee(task)) return;
    toast.success(t("created", { key: task.card.key }));
    setAssigning({ taskId: task.card.id, taskKey: task.card.key, criteria: criteriaForCreated(task, understood) });
  }

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent className="flex flex-col gap-0 p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-2xl">
          <SheetHeader className="border-b pr-20">
            <div className="flex items-start gap-3">
              <AssistantAvatar />
              <div className="grid min-w-0 flex-1 gap-0.5">
                <SheetTitle>{t("title")}</SheetTitle>
                <SheetDescription>
                  {task ? t("descriptionTask", { key: task.key }) : t("description", { code: project.code })}
                </SheetDescription>
              </div>
            </div>
          </SheetHeader>
          {/* Cùng hàng, cùng cỡ với nút đóng của Sheet (absolute top-3 right-3, icon-sm): đứng ngay bên trái nút X */}
          {entries.length > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="absolute top-3 right-11"
              disabled={pending}
              onClick={clear}
              aria-label={t("clear")}
              title={t("clear")}
            >
              <Trash2Icon />
            </Button>
          )}

          <section className="flex flex-1 flex-col gap-5 overflow-y-auto p-4" aria-live="polite">
            {entries.length === 0 ? (
              <div className="my-auto grid gap-5 py-4">
                <div className="grid justify-items-center gap-2 text-center">
                  <AssistantAvatar size="lg" />
                  <p className="font-heading text-base font-medium">{t("greeting")}</p>
                  <p className="text-sm text-muted-foreground">{t("intro")}</p>
                </div>
                <Examples onAsk={submit} disabled={pending} withTask={!!task} variant="cards" />
              </div>
            ) : (
              entries.map((entry) => (
                <div key={entry.id} className="grid gap-2">
                  <QuestionBubble>{entry.question}</QuestionBubble>
                  {entry.status === "pending" && (
                    <AssistantTurn>
                      <p className="flex items-center gap-2 justify-self-start rounded-xl border bg-card px-4 py-3 text-sm text-muted-foreground" role="status">
                        <TypingDots /> {t("thinking")}
                      </p>
                    </AssistantTurn>
                  )}
                  {entry.status === "interrupted" && (
                    <AssistantTurn>
                      <div className="grid gap-2 rounded-xl border bg-muted/40 p-3 text-sm">
                        <p className="text-muted-foreground">{t("interrupted")}</p>
                        <Button size="sm" variant="outline" className="justify-self-start" disabled={pending} onClick={() => retry(entry.id)}>
                          <RotateCcwIcon /> {t("retry")}
                        </Button>
                      </div>
                    </AssistantTurn>
                  )}
                  {entry.status === "error" && (
                    <AssistantTurn>
                      <div role="alert" className="grid gap-2 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm">
                        <p className="text-destructive">{errorMessage(entry.error)}</p>
                        <p className="text-xs text-muted-foreground">{t("fallback")}</p>
                        <Button size="sm" variant="outline" className="justify-self-start" disabled={pending} onClick={() => retry(entry.id)}>
                          <RotateCcwIcon /> {t("retry")}
                        </Button>
                      </div>
                    </AssistantTurn>
                  )}
                  {entry.status === "done" && entry.answer && (
                    <AssistantTurn footer={entry.answeredAt ? t("answeredAt", { time: answeredTime(entry.answeredAt) }) : undefined}>
                      <AssistantAnswerView answer={entry.answer} actions={actions} />
                    </AssistantTurn>
                  )}
                </div>
              ))
            )}
            <div ref={bottomRef} />
          </section>

          <form
            className="grid gap-1.5 border-t p-4"
            onSubmit={(event) => {
              event.preventDefault();
              submit(text);
            }}
          >
            <div className="flex items-end gap-2 rounded-xl border bg-background p-1.5 pl-1 focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/40">
              <Textarea
                value={text}
                onChange={(event) => setText(event.target.value)}
                onKeyDown={(event) => {
                  // Enter gửi, Shift + Enter xuống dòng; đang gõ bằng bộ gõ tiếng Việt (IME) thì Enter là chốt chữ
                  if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                    event.preventDefault();
                    submit(text);
                  }
                }}
                placeholder={t("placeholder")}
                aria-label={t("inputLabel")}
                maxLength={MAX_QUESTION_LENGTH}
                rows={2}
                className="min-h-12 resize-none border-0 bg-transparent shadow-none focus-visible:ring-0 dark:bg-transparent"
              />
              <Button type="submit" size="icon-sm" className="rounded-full" disabled={pending || !text.trim()} aria-label={t("send")}>
                <SendIcon />
              </Button>
            </div>
            <p className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
              <span>{t("privacy")}</span>
              {/* Bộ đếm chỉ hiện khi gần chạm giới hạn */}
              {text.length > MAX_QUESTION_LENGTH * 0.8 && (
                <span className={cn("shrink-0 tabular-nums", text.length > MAX_QUESTION_LENGTH * 0.9 && "text-destructive")}>
                  {text.length}/{MAX_QUESTION_LENGTH}
                </span>
              )}
            </p>
          </form>
        </SheetContent>
      </Sheet>

      {suggesting?.task && (
        <SuggestAssigneeDialog
          project={project}
          taskId={suggesting.task.id}
          taskKey={suggesting.task.key}
          initialCriteria={criteriaForTask(suggesting)}
          onClose={() => setSuggesting(null)}
        />
      )}
      {creating && (
        <TaskFormDialog
          project={project}
          initial={taskFromWork(creating)}
          onClose={() => setCreating(null)}
          onCreated={(task) => created(task, creating)}
        />
      )}
      {assigning && (
        <SuggestAssigneeDialog
          project={project}
          taskId={assigning.taskId}
          taskKey={assigning.taskKey}
          initialCriteria={assigning.criteria}
          onClose={() => setAssigning(null)}
        />
      )}
    </>
  );
}
