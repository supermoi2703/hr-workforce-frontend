"use client";

import { useState, type CSSProperties, type DragEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { BanIcon, CalendarIcon, ChevronsLeftRightIcon, ChevronsRightLeftIcon, PlusIcon, TimerIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ErrorState, LoadingState } from "@/components/shared/states";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Button } from "@/components/ui/button";
import { formatDate, todayIsoDate } from "@/lib/format";
import { useRealtimeStatus } from "@/lib/realtime/realtime-provider";
import { cn } from "@/lib/utils";
import { boardLiveMessageKey } from "../project-live-updates";
import { transitionTask } from "../work-api";
import { useProjectMembers } from "../hooks";
import { useBoard, useWorkCategories, useWorkErrorMessage, useWorkMutation, useSprints } from "../work-hooks";
import { dueTone, formatMinutes, timeBadge, toColumns, type DueTone } from "../work-rules";
import { phaseColor } from "../timeline/timeline-colors";
import type { Project } from "../types";
import { BOARD_STATUSES, type TaskCard, type TaskStatus, type WorkCategory } from "../work-types";
import { PriorityIcon, StatusDot, TASK_STATUS_TONE, TypeIcon } from "./badges";
import { SimpleSelect } from "./simple-select";
import { TaskFormDialog } from "./task-form-dialog";

const ALL_SPRINTS = "ALL";
/** Cột đang thu gọn: nhớ theo trình duyệt của từng người xem (chỉ là tiện ích, mất cũng không sao). */
const COLLAPSED_KEY = "projects.board.collapsed";

function readCollapsed(): TaskStatus[] {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(COLLAPSED_KEY) ?? "[]");
    if (!Array.isArray(value)) return [];
    return BOARD_STATUSES.filter((status) => value.includes(status));
  } catch {
    return [];
  }
}

function saveCollapsed(statuses: TaskStatus[]) {
  try {
    window.localStorage.setItem(COLLAPSED_KEY, JSON.stringify(statuses));
  } catch {
    // Trình duyệt chặn lưu trữ: vẫn thu gọn được trong lần xem này.
  }
}

/** Chip hạn: nền nhạt + chữ cùng tông, giống chip trạng thái. */
const DUE_CHIP: Record<DueTone, string> = {
  done: "bg-success/10 text-success",
  overdue: "bg-destructive/10 font-medium text-destructive",
  soon: "bg-pending/20 font-medium text-warning",
  normal: "bg-muted",
};

/**
 * S5: bảng 4 cột. Kéo bằng HTML5, không cần thư viện. Đầu cột có dải
 * màu trạng thái (cùng bộ màu với chip), nút thu gọn; cột cuộn riêng nên đầu cột luôn thấy. Thẻ việc (kiểu Trello, 1/12):
 * nhãn màu giai đoạn (cùng màu tab Lịch), mã + ưu tiên, tiêu đề, chip hạn 4 tông, giờ đã log / ước lượng, người làm.
 * "+ Thêm việc" cuối cột Chưa làm (backend chỉ tạo việc ở trạng thái này), vào luôn sprint đang lọc.
 */
export function BoardTab({ project, onOpenTask }: { project: Project; onOpenTask: (key: string) => void }) {
  const t = useTranslations("ProjectWork");
  const realtime = useRealtimeStatus();
  const errorMessage = useWorkErrorMessage();
  const queryClient = useQueryClient();
  const [assigneeId, setAssigneeId] = useState<string | undefined>();
  const [sprintChoice, setSprintChoice] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState<TaskStatus | null>(null);
  const [collapsed, setCollapsed] = useState<TaskStatus[]>(() => (typeof window === "undefined" ? [] : readCollapsed()));
  const [creating, setCreating] = useState(false);
  const members = useProjectMembers(project.id);
  const categories = useWorkCategories();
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

  function toggleCollapsed(status: TaskStatus) {
    const next = collapsed.includes(status) ? collapsed.filter((item) => item !== status) : [...collapsed, status];
    setCollapsed(next);
    saveCollapsed(next);
  }

  if (board.isPending) return <LoadingState />;
  if (board.isError) return <ErrorState error={board.error} onRetry={() => board.refetch()} />;

  const people = (members.data ?? []).filter((member) => member.role !== "OBSERVER");
  const categoryById = new Map((categories.data ?? []).map((category) => [category.id, category]));
  const today = todayIsoDate();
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
          {t(boardLiveMessageKey(realtime))}
        </span>
      </div>
      {/* Từ xl: hàng ngang để cột thu gọn chỉ còn dải hẹp; nhỏ hơn: lưới, cột thu gọn chỉ còn đầu cột. */}
      <div className="grid gap-3 md:grid-cols-2 xl:flex">
        {toColumns(BOARD_STATUSES, board.data).map((column) => {
          const folded = collapsed.includes(column.status);
          const title = t(`status.${column.status}`);
          const toggleLabel = folded ? t("expandColumn") : t("collapseColumn");
          return (
            <section
              key={column.status}
              aria-label={title}
              className={cn(
                "flex flex-col overflow-hidden rounded-xl border border-transparent bg-muted/50 transition-colors",
                folded ? "xl:w-12 xl:flex-none" : "min-h-72 xl:min-w-0 xl:flex-1",
                dragOver === column.status && "border-dashed border-primary bg-primary/5",
              )}
              onDragOver={(event) => {
                event.preventDefault();
                setDragOver(column.status);
              }}
              onDragLeave={() => setDragOver(null)}
              onDrop={(event) => drop(event, column.status)}
            >
              <div className={cn("h-1 shrink-0", TASK_STATUS_TONE[column.status].dot)} aria-hidden />
              <h3
                className={cn(
                  // Nền nhạt + chữ cùng tông với chip trạng thái; cột Chưa làm giữ chữ thường cho dễ đọc.
                  "flex shrink-0 items-center gap-2 px-3 py-2 text-sm font-semibold",
                  TASK_STATUS_TONE[column.status].chip,
                  column.status === "TODO" && "text-foreground",
                  folded && "flex-1 xl:flex-col xl:px-0 xl:pt-1.5",
                )}
              >
                <Button
                  variant="ghost"
                  size="icon-xs"
                  className={cn("order-last text-muted-foreground", folded && "xl:order-first")}
                  title={toggleLabel}
                  aria-label={`${toggleLabel}: ${title}`}
                  aria-expanded={!folded}
                  onClick={() => toggleCollapsed(column.status)}
                >
                  {folded ? <ChevronsLeftRightIcon /> : <ChevronsRightLeftIcon />}
                </Button>
                <StatusDot status={column.status} />
                <span className={cn(folded && "xl:order-last xl:[writing-mode:vertical-rl]")}>{title}</span>
                <span
                  className={cn(
                    "ml-auto rounded-full bg-background/70 px-2 text-xs font-semibold text-muted-foreground tabular-nums",
                    folded && "xl:ml-0",
                  )}
                >
                  {column.cards.length}
                </span>
              </h3>
              {!folded && (
                <>
                  {/* Cột cuộn riêng (từ md) để đầu cột và nút thêm việc luôn thấy khi cột dài. */}
                  <div className="grid flex-1 content-start gap-2 p-2 md:max-h-[calc(100dvh-20rem)] md:min-h-40 md:overflow-y-auto">
                    {column.cards.length === 0 && (
                      <p className="rounded-lg border border-dashed px-3 py-6 text-center text-xs text-muted-foreground">
                        {project.can.createTask ? t("emptyColumn") : t("emptyColumnReadOnly")}
                      </p>
                    )}
                    {column.cards.map((card) => (
                      <BoardCard
                        key={card.id}
                        card={card}
                        category={card.workCategoryId ? categoryById.get(card.workCategoryId) : undefined}
                        today={today}
                        draggable={project.can.createTask}
                        onOpen={() => onOpenTask(card.key)}
                      />
                    ))}
                  </div>
                  {column.status === "TODO" && project.can.createTask && (
                    <div className="shrink-0 px-2 pb-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="w-full justify-start text-muted-foreground hover:bg-background hover:text-foreground"
                        onClick={() => setCreating(true)}
                      >
                        <PlusIcon /> {t("addTask")}
                      </Button>
                    </div>
                  )}
                </>
              )}
            </section>
          );
        })}
      </div>
      {creating && (
        <TaskFormDialog
          project={project}
          initial={{ sprintId: sprint === ALL_SPRINTS ? null : sprint }}
          onClose={() => setCreating(false)}
        />
      )}
    </div>
  );
}

function BoardCard({
  card,
  category,
  today,
  draggable,
  onOpen,
}: {
  card: TaskCard;
  category: WorkCategory | undefined;
  today: string;
  draggable: boolean;
  onOpen: () => void;
}) {
  const t = useTranslations("ProjectWork");
  const done = card.status === "DONE";
  const due = dueTone(card, today);
  const time = timeBadge(card);
  const timeOver = !!time?.over && !done;
  const timeTitle = [
    t("loggedOfEstimate"),
    timeOver ? t("overEstimate") : null,
    card.remainingMinutes != null && !done ? `${t("remaining")}: ${formatMinutes(card.remainingMinutes)}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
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
      {/* Nhãn màu kiểu Trello: giai đoạn của nhóm công việc, cùng màu thanh ở tab Lịch. */}
      {category && (
        <span className="flex" title={category.name}>
          <span
            className="h-1.5 w-10 rounded-full bg-(--phase)"
            style={{ "--phase": phaseColor(category.phase) } as CSSProperties}
            aria-hidden
          />
          <span className="sr-only">{category.name}</span>
        </span>
      )}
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
        {card.dueDate && due && (
          <span
            className={cn("inline-flex h-5 items-center gap-1 rounded-full px-1.5 tabular-nums", DUE_CHIP[due])}
            title={due === "soon" ? t("dueSoon") : undefined}
          >
            <CalendarIcon className="size-3" aria-hidden />
            {formatDate(card.dueDate)}
          </span>
        )}
        {time && (
          <span className={cn("inline-flex items-center gap-1 tabular-nums", timeOver && "font-medium text-warning")} title={timeTitle}>
            <TimerIcon className="size-3" aria-hidden />
            {time.text}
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
