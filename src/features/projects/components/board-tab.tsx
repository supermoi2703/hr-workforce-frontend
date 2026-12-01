"use client";

import { useState, type DragEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { BanIcon, CalendarIcon, TimerIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ErrorState, LoadingState } from "@/components/shared/states";
import { UserAvatar } from "@/components/shared/user-avatar";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { transitionTask } from "../work-api";
import { useProjectMembers } from "../hooks";
import { useBoard, useWorkErrorMessage, useWorkMutation, useSprints } from "../work-hooks";
import { formatMinutes, toColumns } from "../work-rules";
import type { Project } from "../types";
import { BOARD_STATUSES, type TaskCard, type TaskStatus } from "../work-types";
import { PriorityIcon, StatusDot, TASK_STATUS_TONE, TypeIcon } from "./badges";
import { SimpleSelect } from "./simple-select";

const ALL_SPRINTS = "ALL";

/**
 * S5: bảng 4 cột. Kéo bằng HTML5, không cần thư viện; tự tải lại 3 giây nên trình duyệt khác thấy thay đổi. Đầu cột có dải
 * màu trạng thái (cùng bộ màu với chip); thẻ việc: mã + ưu tiên, tiêu đề, chip hạn (đỏ khi trễ), giờ còn lại, người làm.
 */
export function BoardTab({ project, onOpenTask }: { project: Project; onOpenTask: (key: string) => void }) {
  const t = useTranslations("ProjectWork");
  const errorMessage = useWorkErrorMessage();
  const queryClient = useQueryClient();
  const [assigneeId, setAssigneeId] = useState<string | undefined>();
  const [sprintChoice, setSprintChoice] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState<TaskStatus | null>(null);
  const members = useProjectMembers(project.id);
  const sprints = useSprints(project.id, project.sprintEnabled);
  const active = sprints.data?.find((sprint) => sprint.status === "ACTIVE");
  const sprint = sprintChoice ?? active?.id ?? ALL_SPRINTS;
  const filter = { assigneeId, sprintId: sprint === ALL_SPRINTS ? undefined : sprint };
  const board = useBoard(project.id, filter);
  const move = useWorkMutation(({ card, to }: { card: TaskCard; to: TaskStatus }) => transitionTask(card.id, to, card.version));

  function drop(event: DragEvent, to: TaskStatus) {
    event.preventDefault();
    setDragOver(null);
    const card = board.data?.find((item) => item.id === event.dataTransfer.getData("text/plain"));
    if (!card || card.status === to) return;
    // Đổi ngay trên màn hình cho mượt; lỗi thì tải lại dữ liệu thật.
    queryClient.setQueriesData<TaskCard[]>({ queryKey: ["projects", "work", "board", project.id] }, (cards) =>
      cards?.map((item) => (item.id === card.id ? { ...item, status: to } : item)),
    );
    move.mutate({ card, to }, { onError: (error) => toast.error(errorMessage(error)) });
  }

  if (board.isPending) return <LoadingState />;
  if (board.isError) return <ErrorState error={board.error} onRetry={() => board.refetch()} />;

  const people = (members.data ?? []).filter((member) => member.role !== "OBSERVER");
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-3">
        {/* Lọc theo người: bấm avatar để chỉ xem việc của người đó, bấm lại để bỏ */}
        <div className="flex items-center -space-x-1" role="group" aria-label={t("filterByPerson")}>
          {people.map((member) => {
            const selected = assigneeId === member.employee.id;
            return (
              <button
                key={member.employee.id}
                type="button"
                title={member.employee.fullName}
                aria-pressed={selected}
                className={cn(
                  "relative rounded-full ring-2 ring-background transition-[transform,opacity] hover:z-10 hover:-translate-y-0.5",
                  selected && "z-10 ring-primary",
                  assigneeId && !selected && "opacity-50 hover:opacity-100",
                )}
                onClick={() => setAssigneeId(selected ? undefined : member.employee.id)}
              >
                <UserAvatar name={member.employee.fullName} seed={member.employee.id} />
              </button>
            );
          })}
        </div>
        {project.sprintEnabled && (
          <SimpleSelect
            className="w-52"
            value={sprint}
            onChange={setSprintChoice}
            options={[
              { value: ALL_SPRINTS, label: t("allSprints") },
              ...(sprints.data ?? []).filter((item) => item.status !== "CLOSED").map((item) => ({ value: item.id, label: item.name })),
            ]}
          />
        )}
        <span className="ml-auto inline-flex items-center gap-1.5 text-xs text-muted-foreground">
          <span className="size-1.5 animate-pulse rounded-full bg-success" aria-hidden />
          {t("boardLive")}
        </span>
      </div>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {toColumns(BOARD_STATUSES, board.data).map((column) => (
          <section
            key={column.status}
            aria-label={t(`status.${column.status}`)}
            className={cn(
              "flex min-h-72 flex-col overflow-hidden rounded-xl border border-transparent bg-muted/50 transition-colors",
              dragOver === column.status && "border-dashed border-primary bg-primary/5",
            )}
            onDragOver={(event) => {
              event.preventDefault();
              setDragOver(column.status);
            }}
            onDragLeave={() => setDragOver(null)}
            onDrop={(event) => drop(event, column.status)}
          >
            <div className={cn("h-1", TASK_STATUS_TONE[column.status].dot)} aria-hidden />
            <h3 className="flex items-center gap-2 px-3 pt-2.5 pb-2 text-sm font-semibold">
              <StatusDot status={column.status} />
              {t(`status.${column.status}`)}
              <span className="ml-auto rounded-full bg-background px-2 text-xs font-semibold text-muted-foreground tabular-nums">
                {column.cards.length}
              </span>
            </h3>
            <div className="grid flex-1 content-start gap-2 px-2 pb-2">
              {column.cards.length === 0 && (
                <p className="rounded-lg border border-dashed px-3 py-6 text-center text-xs text-muted-foreground">
                  {project.can.createTask ? t("emptyColumn") : t("emptyColumnReadOnly")}
                </p>
              )}
              {column.cards.map((card) => (
                <BoardCard key={card.id} card={card} draggable={project.can.createTask} onOpen={() => onOpenTask(card.key)} />
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

function BoardCard({ card, draggable, onOpen }: { card: TaskCard; draggable: boolean; onOpen: () => void }) {
  const t = useTranslations("ProjectWork");
  const done = card.status === "DONE";
  return (
    <button
      type="button"
      draggable={draggable}
      onDragStart={(event) => event.dataTransfer.setData("text/plain", card.id)}
      onClick={onOpen}
      className={cn(
        "group/card grid gap-2 rounded-lg border bg-card p-3 text-left text-sm shadow-xs transition-[border-color,box-shadow,transform]",
        "hover:-translate-y-px hover:border-primary/40 hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
        card.blocked && "border-l-[3px] border-l-destructive",
      )}
    >
      <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <TypeIcon type={card.type} />
        <span className="font-mono group-hover/card:text-primary">{card.key}</span>
        <PriorityIcon priority={card.priority} />
        {card.blocked && (
          <span className="ml-auto inline-flex h-5 items-center gap-1 rounded-full bg-destructive/10 px-1.5 font-medium text-destructive">
            <BanIcon className="size-3" aria-hidden /> {t("blocked")}
          </span>
        )}
      </span>
      <span className={cn("line-clamp-2 font-medium", done && "text-muted-foreground")}>{card.title}</span>
      <span className="flex items-center gap-2 text-xs text-muted-foreground">
        {card.dueDate && (
          <span
            className={cn(
              "inline-flex h-5 items-center gap-1 rounded-full px-1.5 tabular-nums",
              card.overdue && !done ? "bg-destructive/10 font-medium text-destructive" : "bg-muted",
            )}
          >
            <CalendarIcon className="size-3" aria-hidden />
            {formatDate(card.dueDate)}
          </span>
        )}
        {card.remainingMinutes != null && !done && (
          <span className="inline-flex items-center gap-1 tabular-nums">
            <TimerIcon className="size-3" aria-hidden />
            {formatMinutes(card.remainingMinutes)}
          </span>
        )}
        <span className="ml-auto">
          {card.assignee ? (
            <UserAvatar name={card.assignee.fullName} seed={card.assignee.id} size="sm" />
          ) : (
            <span title={t("unassigned")} className="flex size-6 items-center justify-center rounded-full border border-dashed text-[10px]">
              ?
            </span>
          )}
        </span>
      </span>
    </button>
  );
}
