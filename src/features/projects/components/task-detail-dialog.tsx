"use client";

import { useId, useState, type ReactNode } from "react";
import {
  BanIcon, FileTextIcon, FlagIcon, LinkIcon, MessageSquareIcon, PaperclipIcon, PencilIcon, ShapesIcon, TimerIcon,
  Trash2Icon, UserRoundSearchIcon, type LucideIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { ErrorState, LoadingState } from "@/components/shared/states";
import { TintChip } from "@/components/shared/tint-chip";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { isApiError } from "@/lib/api/errors";
import { formatDate, todayIsoDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useTaskAttachmentManager } from "../lib/use-task-attachment-manager";
import { addLink, addWorklog, deleteTask, deleteWorklog, removeLink, transitionTask } from "../work-api";
import { hasWorkErrorKey, useSkillOptions, useWorkErrorMessage, useWorkMutation, useTask, useWorklogs } from "../work-hooks";
import { formatMinutes, parseHours, percent, scheduleInfo, worklogMinutesIssue } from "../work-rules";
import type { Project } from "../types";
import { BOARD_STATUSES, TASK_STATUSES, type LinkedTask, type Task, type TaskStatus, type Worklog } from "../work-types";
import { PersonChip, TaskStatusBadge, TypeIcon } from "./badges";
import { TaskDetailSkeleton } from "./project-skeletons";
import { SuggestAssigneeDialog } from "./suggest-assignee-dialog";
import { SimpleSelect } from "./simple-select";
import { StatusSelect } from "./status-select";
import { TaskActivity } from "./task-activity";
import { TaskAttachments } from "./task-attachments";
import { TaskBaselineSection } from "./task-baseline";
import { TaskFormDialog } from "./task-form-dialog";

/**
 * Chi tiết việc mở qua ?task=HRM-12. Màn rộng có hai cột cuộn riêng, màn hẹp xếp thông tin trước hoạt động.
 */
export function TaskDetailDialog({
  taskKey,
  project,
  onClose,
  onOpenTask,
  renderActions,
}: {
  taskKey: string | null;
  project: Project;
  onClose: () => void;
  onOpenTask: (key: string) => void;
  /** Nút bổ sung, ví dụ "Giao làm thêm giờ". */
  renderActions?: (task: Task) => ReactNode;
}) {
  const t = useTranslations("ProjectWork");
  const task = useTask(taskKey);
  return (
    <Dialog open={!!taskKey} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex max-h-[90dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-[min(64rem,calc(100%-2rem))] max-sm:h-dvh max-sm:max-h-dvh max-sm:max-w-full max-sm:rounded-none">
        {task.isPending || task.isError ? (
          <>
            <DialogTitle className="sr-only">{t("detailTitle")}</DialogTitle>
            {task.isPending ? (
              <TaskDetailSkeleton />
            ) : (
              <ErrorState error={task.error} onRetry={() => task.refetch()} className="m-4" />
            )}
          </>
        ) : (
          <TaskDetail key={task.data.card.id} task={task.data} project={project} onClose={onClose} onOpenTask={onOpenTask} renderActions={renderActions} />
        )}
      </DialogContent>
    </Dialog>
  );
}

function TaskDetail({
  task,
  project,
  onClose,
  onOpenTask,
  renderActions,
}: {
  task: Task;
  project: Project;
  onClose: () => void;
  onOpenTask: (key: string) => void;
  renderActions?: (task: Task) => ReactNode;
}) {
  const t = useTranslations("ProjectWork");
  const errorMessage = useWorkErrorMessage();
  const { card, can } = task;
  const attachments = useTaskAttachmentManager(card.id, project.id, project.status === "CLOSED");
  const [editing, setEditing] = useState(false);
  const [reassigning, setReassigning] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const fail = { onError: (error: unknown) => toast.error(errorMessage(error)) };
  const transition = useWorkMutation((to: TaskStatus) => transitionTask(card.id, to, card.version));
  const remove = useWorkMutation(() => deleteTask(card.id));
  const statuses = can.cancel ? TASK_STATUSES : BOARD_STATUSES;
  const spent = card.loggedMinutes + (card.remainingMinutes ?? 0);
  const progress = percent(card.loggedMinutes, spent);
  const timeProgressLabel = t("timeProgress", {
    logged: formatMinutes(card.loggedMinutes),
    total: formatMinutes(spent || null),
  });
  const schedule = scheduleInfo(card);
  const skillNames = new Map((useSkillOptions().data ?? []).map((skill) => [skill.id, skill.name]));

  return (
    <div className="flex min-h-0 flex-1 flex-col" onPaste={attachments.onPaste}>
      <DialogHeader className="shrink-0 gap-2.5 border-b px-4 py-3 pr-12 sm:px-6 sm:pr-12">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          {can.transition ? (
            <StatusSelect value={card.status} options={statuses} onChange={(to) => transition.mutate(to, fail)} />
          ) : (
            <TaskStatusBadge status={card.status} />
          )}
          {card.blocked && (
            <Badge variant="destructive">
              <BanIcon /> {t("blocked")}
            </Badge>
          )}
          <DialogDescription className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs">
            <span className="font-mono font-medium">{card.key}</span>
            <span aria-hidden>·</span>
            <span className="inline-flex items-center gap-1"><TypeIcon type={card.type} /> {t(`type.${card.type}`)}</span>
            <span aria-hidden>·</span>
            <span>{t(`priority.${card.priority}`)}</span>
          </DialogDescription>
        </div>
        <DialogTitle className="wrap-break-word text-lg leading-snug font-semibold sm:text-xl">{card.title}</DialogTitle>
        <div className="flex flex-wrap items-center gap-1.5 empty:hidden">
          {can.edit && (
            <Button size="sm" variant="secondary" onClick={() => setEditing(true)}>
              <PencilIcon /> {t("edit")}
            </Button>
          )}
          {attachments.canManage && (
            <Button size="sm" variant="secondary" disabled={attachments.full} onClick={() => attachments.inputRef.current?.click()}>
              <PaperclipIcon /> {t("Attachments.attach")}
            </Button>
          )}
          {project.can.editAnyTask && (
            <Button size="sm" variant="secondary" onClick={() => setReassigning(true)}>
              <UserRoundSearchIcon /> {t("suggestPeople")}
            </Button>
          )}
          {renderActions && (
            <div className={cn(
              "contents [&>[data-slot=button]]:border-transparent [&>[data-slot=button]]:bg-secondary",
              "[&>[data-slot=button]]:text-secondary-foreground [&>[data-slot=button]:hover]:bg-muted",
            )}>
              {renderActions(task)}
            </div>
          )}
          {can.delete && (
            <Button size="icon-sm" variant="ghost" aria-label={t("delete")} onClick={() => setDeleting(true)}>
              <Trash2Icon />
            </Button>
          )}
        </div>
      </DialogHeader>

      <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-[minmax(0,1fr)_22rem] lg:overflow-hidden">
        <div className="grid min-w-0 grid-cols-1 content-start gap-6 p-4 sm:px-6 lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain">
          <div className="grid grid-cols-1 gap-3">
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-3">
              <DetailProperty label={t("assignee")} title={card.assignee?.fullName}>
                <PersonChip person={card.assignee} emptyLabel={t("unassigned")} />
              </DetailProperty>
              <DetailProperty label={t("reporter")} title={task.reporter?.fullName}>
                <PersonChip person={task.reporter} />
              </DetailProperty>
              <DetailProperty label={t("workCategory")} title={task.workCategory?.name}>
                {task.workCategory ? (
                  <TintChip icon={ShapesIcon} tone="project" className="max-w-full">
                    <span className="truncate">{task.workCategory.name}</span>
                  </TintChip>
                ) : "—"}
              </DetailProperty>
              <DetailProperty label={t("startDate")}>
                {formatDate(schedule.start)}
                {schedule.startFromSprint && <span className="text-xs text-muted-foreground"> {t("fromSprint")}</span>}
              </DetailProperty>
              <DetailProperty label={t("dueDate")}>
                <span className={card.overdue ? "font-medium text-destructive" : undefined}>{formatDate(schedule.end)}</span>
                {schedule.endFromSprint && <span className="text-xs text-muted-foreground"> {t("fromSprint")}</span>}
              </DetailProperty>
              <DetailProperty label={t("estimate")}>
                <span className="tabular-nums">{formatMinutes(card.estimateMinutes)}</span>
              </DetailProperty>
              {task.skills.length > 0 && (
                <DetailProperty label={t("requiredSkills")} className="col-span-full">
                  <div className="flex flex-wrap gap-1.5">
                    {task.skills.map((skill) => (
                      <Badge key={skill.id} variant="outline">
                        {skillNames.get(skill.id) ?? t("unknownSkill")}
                        {skill.minLevel != null && <span className="text-muted-foreground tabular-nums">≥ {skill.minLevel}</span>}
                      </Badge>
                    ))}
                  </div>
                </DetailProperty>
              )}
            </dl>
            <div className="grid gap-1.5">
              <p className="flex flex-wrap justify-between gap-x-3 text-xs text-muted-foreground tabular-nums">
                <span>{timeProgressLabel}</span>
                <span>{t("remaining")}: {formatMinutes(card.remainingMinutes)}</span>
              </p>
              {spent > 0 && (
                <div
                  role="progressbar"
                  aria-label={t("worklogTitle")}
                  aria-valuenow={progress}
                  aria-valuetext={timeProgressLabel}
                  className="h-1.5 overflow-hidden rounded-full bg-muted"
                >
                  <div className="h-full bg-primary" style={{ width: `${progress}%` }} />
                </div>
              )}
            </div>
          </div>
          <section className="grid gap-2">
            <SectionHeader title={t("descriptionTitle")} icon={FileTextIcon} />
            {task.description ? (
              <p className="text-sm break-words whitespace-pre-wrap">{task.description}</p>
            ) : (
              <p className="text-sm text-muted-foreground">{t("noDescription")}</p>
            )}
          </section>
          <TaskAttachments
            manager={attachments}
            renderHeader={(action) => <SectionHeader title={t("Attachments.title")} icon={PaperclipIcon} action={action} />}
          />
          <Links task={task} onOpenTask={onOpenTask} />
          <WorklogSection task={task} />
          <TaskBaselineSection
            task={task}
            renderHeader={(action) => <SectionHeader title={t("baseline.title")} icon={FlagIcon} action={action} />}
          />
        </div>
        <aside className="min-w-0 border-t bg-muted/30 p-4 sm:px-5 lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain lg:border-t-0 lg:border-l">
          <TaskActivity
            task={task}
            renderHeader={(action) => <SectionHeader title={t("activityTitle")} icon={MessageSquareIcon} action={action} />}
          />
        </aside>
      </div>

      {editing && <TaskFormDialog project={project} task={task} onClose={() => setEditing(false)} />}
      {reassigning && (
        <SuggestAssigneeDialog project={project} taskId={card.id} taskKey={card.key} onClose={() => setReassigning(false)} />
      )}
      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        title={t("deleteTaskTitle", { key: card.key })}
        description={t("deleteTaskDescription")}
        confirmLabel={t("delete")}
        destructive
        onConfirm={() =>
          remove.mutateAsync(undefined).then(onClose, (error) => {
            toast.error(errorMessage(error));
            throw error;
          })
        }
      />
    </div>
  );
}

function SectionHeader({ title, icon: Icon, action }: { title: string; icon: LucideIcon; action?: ReactNode }) {
  return (
    <div className="flex min-h-6 items-center justify-between gap-2">
      <h3 className="flex min-w-0 items-center gap-2 text-sm font-semibold leading-snug">
        <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden /> {title}
      </h3>
      {action}
    </div>
  );
}

function DetailProperty({ label, title, className, children }: {
  label: string;
  title?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("grid min-w-0 content-start gap-1", className)}>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd title={title} className="min-w-0 [&>span]:max-w-full">{children}</dd>
    </div>
  );
}

function Links({ task, onOpenTask }: { task: Task; onOpenTask: (key: string) => void }) {
  const t = useTranslations("ProjectWork");
  const common = useTranslations("Common");
  const errorMessage = useWorkErrorMessage();
  const formId = useId();
  const [showForm, setShowForm] = useState(false);
  const [target, setTarget] = useState("");
  const [direction, setDirection] = useState<"BLOCKS" | "BLOCKED_BY">("BLOCKED_BY");
  const fail = { onError: (error: unknown) => toast.error(errorMessage(error)) };
  const add = useWorkMutation(() => addLink(task.card.id, target, direction));
  const remove = useWorkMutation((linkId: string) => removeLink(task.card.id, linkId));

  const line = (item: LinkedTask) => (
    <li key={item.linkId ?? item.taskId} className="flex items-center gap-2 text-sm">
      <button type="button" className="text-primary font-mono hover:underline" onClick={() => onOpenTask(item.key)}>
        {item.key}
      </button>
      <span className="truncate">{item.title}</span>
      <TaskStatusBadge status={item.status} />
      {item.linkId && task.can.edit && (
        <button type="button" aria-label={t("removeLink")} className="text-muted-foreground ml-auto" onClick={() => remove.mutate(item.linkId!, fail)}>
          <Trash2Icon className="size-3.5" />
        </button>
      )}
    </li>
  );
  const groups = [
    { label: t("parent"), items: task.parent ? [task.parent] : [] },
    { label: t("children"), items: task.children },
    { label: t("blockedBy"), items: task.blockedBy },
    { label: t("blocks"), items: task.blocks },
  ].filter((group) => group.items.length > 0);

  return (
    <section className="grid gap-2">
      <SectionHeader
        title={t("linksTitle")}
        icon={LinkIcon}
        action={task.can.edit && (
          <Button
            size="xs"
            variant="secondary"
            aria-expanded={showForm}
            aria-controls={showForm ? formId : undefined}
            disabled={add.isPending}
            onClick={() => setShowForm((open) => !open)}
          >
            {showForm ? common("cancel") : t("add")}
          </Button>
        )}
      />
      {task.can.edit && showForm && (
        <form
          id={formId}
          className="flex flex-wrap items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (!target.trim() || add.isPending) return;
            add.mutate(undefined, {
              ...fail,
              onSuccess: () => {
                setTarget("");
                setShowForm(false);
              },
            });
          }}
        >
          <SimpleSelect
            className="w-36"
            value={direction}
            onChange={(value) => setDirection(value as "BLOCKS" | "BLOCKED_BY")}
            options={[
              { value: "BLOCKED_BY", label: t("blockedBy") },
              { value: "BLOCKS", label: t("blocks") },
            ]}
          />
          <Input
            className="w-28 font-mono uppercase"
            aria-label={t("code")}
            placeholder="HRM-1"
            value={target}
            onChange={(event) => setTarget(event.target.value)}
          />
          <Button type="submit" size="sm" disabled={!target.trim() || add.isPending}>{t("addLink")}</Button>
        </form>
      )}
      {!groups.length && <p className="text-sm text-muted-foreground">{t("noLinks")}</p>}
      {groups.map((group) => (
        <div key={group.label}>
          <p className="text-muted-foreground mb-1 text-xs">{group.label}</p>
          <ul className="grid grid-cols-1 gap-1">{group.items.map(line)}</ul>
        </div>
      ))}
    </section>
  );
}

function WorklogSection({ task }: { task: Task }) {
  const t = useTranslations("ProjectWork");
  const common = useTranslations("Common");
  const errorMessage = useWorkErrorMessage();
  const worklogs = useWorklogs(task.card.id);
  const formId = useId();
  const [showForm, setShowForm] = useState(false);
  const [day, setDay] = useState(todayIsoDate());
  const [hours, setHours] = useState("");
  const [note, setNote] = useState("");
  const minutes = parseHours(hours);
  const issue = minutes === null ? null : worklogMinutesIssue(minutes);
  const hintId = useId();
  const add = useWorkMutation(() => addWorklog(task.card.id, { workDate: day, minutes: minutes!, note: note.trim() || null }));
  const remove = useWorkMutation(deleteWorklog);
  const [deleting, setDeleting] = useState<Worklog | null>(null);

  return (
    <section className="grid grid-cols-1 gap-2">
      <SectionHeader
        title={t("worklogTitle")}
        icon={TimerIcon}
        action={task.can.logWork && (
          <Button
            size="xs"
            variant="secondary"
            aria-expanded={showForm}
            aria-controls={showForm ? formId : undefined}
            disabled={add.isPending}
            onClick={() => setShowForm((open) => !open)}
          >
            {showForm ? common("cancel") : t("logWork")}
          </Button>
        )}
      />
      {task.can.logWork && showForm && (
        <form
          id={formId}
          className="flex flex-wrap items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (!minutes || issue || add.isPending) return;
            add.mutate(undefined, {
              onError: (error) => {
                // Mã đã có câu dịch thì dùng câu dịch; câu của server chỉ cho lỗi 400 chưa dịch (lỗi kiểm tra trường).
                const message = isApiError(error) && error.status === 400 && !hasWorkErrorKey(error.code) ? error.message : "";
                toast.error(message || errorMessage(error));
              },
              onSuccess: () => {
                setHours("");
                setNote("");
                setShowForm(false);
              },
            });
          }}
        >
          <Input className="w-36" type="date" aria-label={t("worklogDate")} value={day} onChange={(event) => setDay(event.target.value)} />
          <Input
            className="w-20"
            inputMode="decimal"
            aria-label={t("hoursPlaceholder")}
            placeholder={t("hoursPlaceholder")}
            aria-invalid={issue ? true : undefined}
            aria-describedby={hintId}
            value={hours}
            onChange={(event) => setHours(event.target.value)}
          />
          <Input
            className="min-w-32 flex-1"
            aria-label={t("notePlaceholder")}
            placeholder={t("notePlaceholder")}
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
          <Button type="submit" size="sm" disabled={!minutes || !!issue || add.isPending}>{t("logWork")}</Button>
          <p id={hintId} className={cn("basis-full text-xs", issue ? "text-destructive" : "text-muted-foreground")}>
            {issue === "step" ? t("worklogStepError") : issue === "range" ? t("worklogRangeError") : t("worklogHint")}
          </p>
        </form>
      )}
      {worklogs.isPending ? (
        <LoadingState className="py-2" />
      ) : worklogs.isError ? (
        <ErrorState error={worklogs.error} onRetry={() => worklogs.refetch()} />
      ) : worklogs.data.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("worklogEmpty")}</p>
      ) : (
        <ul className="grid grid-cols-1 gap-1 text-sm">
          {worklogs.data.map((log) => (
            <li key={log.id} className="flex items-center gap-2">
              <span className="tabular-nums">{formatDate(log.workDate)}</span>
              <span className="font-medium tabular-nums">{formatMinutes(log.minutes)}</span>
              <WorklogOvertimeBadge log={log} />
              <span className="text-muted-foreground truncate">
                {log.employeeName}
                {log.note ? ` · ${log.note}` : ""}
              </span>
              {log.canDelete && (
                <button type="button" aria-label={t("delete")} className="text-muted-foreground ml-auto" onClick={() => setDeleting(log)}>
                  <Trash2Icon className="size-3.5" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={deleting && !deleting.mine ? t("deleteOthersLogTitle", { name: deleting.employeeName ?? "—" }) : t("deleteLogTitle")}
        description={
          deleting && !deleting.mine
            ? t("deleteOthersLogDescription", { name: deleting.employeeName ?? "—" })
            : t("deleteLogDescription")
        }
        confirmLabel={t("delete")}
        destructive
        onConfirm={() =>
          remove.mutateAsync(deleting!.id).then(
            () => setDeleting(null),
            (error) => {
              toast.error(errorMessage(error));
              throw error;
            },
          )
        }
      />
    </section>
  );
}

function WorklogOvertimeBadge({ log }: { log: Worklog }) {
  const t = useTranslations("ProjectWork");
  if (log.otState === "OK") return <Badge variant="success">{t("overtimeApproved")}</Badge>;
  if (log.otState !== "WAIT") return null;

  return (
    <Tooltip>
      <TooltipTrigger render={<Badge variant="warning" render={<button type="button" />} />}>
        {t("overtimePending", { hours: Math.floor(log.overCapMinutes / 60), minutes: log.overCapMinutes % 60 })}
      </TooltipTrigger>
      <TooltipContent>{t("overtimePendingHint")}</TooltipContent>
    </Tooltip>
  );
}
