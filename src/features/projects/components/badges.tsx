"use client";

import { ArrowDownIcon, ArrowUpIcon, BookmarkIcon, BugIcon, ChevronsUpIcon, EqualIcon, SquareCheckIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { UserAvatar } from "@/components/shared/user-avatar";
import { cn } from "@/lib/utils";
import type { Person, TaskPriority, TaskStatus, TaskType } from "../work-types";

/**
 * Màu cố định của trạng thái việc, dùng chung cho chip, đầu cột Board, thanh / donut tiến độ, Sprint (kiểu "lozenge" của
 * Jira: xám → xanh → vàng cam → xanh lá). `dot`: mảng màu (chấm, thanh), `chip`: nền nhạt + chữ cùng tông, `chart`: màu
 * cho biểu đồ. Chờ review dùng token `pending` cho mảng màu, chữ dùng `warning` (đọc được trên nền sáng).
 */
export const TASK_STATUS_TONE: Record<TaskStatus, { dot: string; chip: string; chart: string }> = {
  TODO: { dot: "bg-muted-foreground/50", chip: "bg-muted text-muted-foreground", chart: "var(--muted-foreground)" },
  IN_PROGRESS: { dot: "bg-info", chip: "bg-info/10 text-info", chart: "var(--info)" },
  IN_REVIEW: { dot: "bg-pending", chip: "bg-pending/20 text-warning", chart: "var(--pending)" },
  DONE: { dot: "bg-success", chip: "bg-success/10 text-success", chart: "var(--success)" },
  CANCELLED: { dot: "bg-muted-foreground/30", chip: "bg-muted text-muted-foreground line-through", chart: "var(--border)" },
};

export function StatusDot({ status, className }: { status: TaskStatus; className?: string }) {
  return <span aria-hidden className={cn("inline-block size-2 shrink-0 rounded-full", TASK_STATUS_TONE[status].dot, className)} />;
}

/** Chip trạng thái: chấm màu + chữ cùng tông trên nền nhạt (chip xám đặc dễ bị bỏ qua). */
export function TaskStatusBadge({ status, className }: { status: TaskStatus; className?: string }) {
  const t = useTranslations("ProjectWork.status");
  return (
    <span
      className={cn(
        "inline-flex h-5 w-fit shrink-0 items-center gap-1.5 rounded-full px-2 text-xs font-medium whitespace-nowrap",
        TASK_STATUS_TONE[status].chip,
        className,
      )}
    >
      <StatusDot status={status} className="size-1.5" />
      {t(status)}
    </span>
  );
}

const PRIORITY_ICON = { URGENT: ChevronsUpIcon, HIGH: ArrowUpIcon, MEDIUM: EqualIcon, LOW: ArrowDownIcon };
const PRIORITY_TONE: Record<TaskPriority, string> = {
  URGENT: "text-destructive",
  HIGH: "text-warning",
  MEDIUM: "text-info",
  LOW: "text-muted-foreground",
};

export function PriorityIcon({ priority }: { priority: TaskPriority }) {
  const t = useTranslations("ProjectWork.priority");
  const Icon = PRIORITY_ICON[priority];
  return (
    <span title={t(priority)} className={cn("inline-flex", PRIORITY_TONE[priority])}>
      <Icon className="size-4" aria-label={t(priority)} />
    </span>
  );
}

const TYPE_ICON = { TASK: SquareCheckIcon, STORY: BookmarkIcon, BUG: BugIcon };
const TYPE_TONE: Record<TaskType, string> = { TASK: "text-info", STORY: "text-success", BUG: "text-destructive" };

export function TypeIcon({ type }: { type: TaskType }) {
  const t = useTranslations("ProjectWork.type");
  const Icon = TYPE_ICON[type];
  return (
    <span title={t(type)} className={cn("inline-flex", TYPE_TONE[type])}>
      <Icon className="size-4" aria-label={t(type)} />
    </span>
  );
}

export function PersonChip({ person, emptyLabel }: { person: Person | null; emptyLabel?: string }) {
  if (!person) return <span className="text-muted-foreground">{emptyLabel ?? "—"}</span>;
  return (
    <span className="inline-flex min-w-0 items-center gap-2">
      <UserAvatar name={person.fullName} seed={person.id} imageUrl={person.avatarUrl} size="sm" />
      <span className="truncate">{person.fullName}</span>
    </span>
  );
}
