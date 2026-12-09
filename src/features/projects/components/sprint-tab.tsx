"use client";

import { useState, type ReactNode } from "react";
import { CalendarRangeIcon, ChevronDownIcon, FlagIcon, InboxIcon, PlayIcon, PlusIcon, RepeatIcon, SearchIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ListSkeleton } from "@/components/shared/skeletons";
import { ErrorState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { formatDate, todayIsoDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { closeSprint, createSprint, moveTaskToSprint, startSprint } from "../work-api";
import { useBoard, useWorkErrorMessage, useWorkMutation, useSprintCapacity, useSprints } from "../work-hooks";
import { formatMinutes, matchesCardSearch, percent } from "../work-rules";
import type { Project } from "../types";
import type { Sprint, TaskCard } from "../work-types";
import { PersonChip, PriorityIcon, TaskStatusBadge, TypeIcon } from "./badges";
import { SimpleSelect } from "./simple-select";

const BACKLOG = "BACKLOG";
/** Số việc hiện sẵn trong mỗi khối; còn lại sau nút "Xem thêm". */
const VISIBLE_ROWS = 10;

/**
 * S6: sprint và backlog. Điểm khác Jira là thanh năng lực lấy từ lịch và đơn nghỉ đã duyệt. Mỗi sprint và backlog thu / mở
 * được (sprint đang chạy mở sẵn, sprint chưa chạy thu lại), mỗi khối hiện 10 việc đầu; backlog có ô tìm theo mã / tên.
 */
export function SprintTab({ project, onOpenTask }: { project: Project; onOpenTask: (key: string) => void }) {
  const t = useTranslations("ProjectWork");
  const errorMessage = useWorkErrorMessage();
  const sprints = useSprints(project.id, true);
  const board = useBoard(project.id, {});
  const [creating, setCreating] = useState(false);
  // Khối người dùng đã tự thu / mở; chưa đụng thì theo mặc định (sprint đang chạy và backlog mở, sprint chưa chạy thu).
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  const [backlogText, setBacklogText] = useState("");
  const fail = { onError: (error: unknown) => toast.error(errorMessage(error)) };
  const start = useWorkMutation(startSprint);
  const close = useWorkMutation(closeSprint);
  const today = todayIsoDate();
  const move = useWorkMutation(({ task, sprintId }: { task: TaskCard; sprintId: string | null }) => moveTaskToSprint(task.id, sprintId, task.version));

  if (sprints.isPending || board.isPending) return <ListSkeleton rows={5} />;
  if (sprints.isError) return <ErrorState error={sprints.error} onRetry={() => sprints.refetch()} />;
  if (board.isError) return <ErrorState error={board.error} onRetry={() => board.refetch()} />;

  const open = sprints.data.filter((sprint) => sprint.status !== "CLOSED");
  const options = [{ value: BACKLOG, label: t("backlog") }, ...open.map((sprint) => ({ value: sprint.id, label: sprint.name }))];
  const openTasks = board.data.filter((task) => task.status !== "DONE");
  const backlogAll = openTasks.filter((task) => !task.sprintId);
  const backlog = backlogAll.filter((task) => matchesCardSearch(task, backlogText));
  const isOpen = (key: string, byDefault: boolean) => toggled[key] ?? byDefault;
  const toggle = (key: string, byDefault: boolean) => setToggled((current) => ({ ...current, [key]: !(current[key] ?? byDefault) }));
  const row = (task: TaskCard) => (
    <li key={task.id} className="-mx-2 flex flex-wrap items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-muted/50">
      <TypeIcon type={task.type} />
      <button type="button" className="font-mono text-xs text-primary hover:underline" onClick={() => onOpenTask(task.key)}>
        {task.key}
      </button>
      <PriorityIcon priority={task.priority} />
      <button type="button" className="min-w-32 flex-1 truncate text-left font-medium hover:text-primary" onClick={() => onOpenTask(task.key)}>
        {task.title}
      </button>
      <TaskStatusBadge status={task.status} />
      <PersonChip person={task.assignee} emptyLabel={t("unassigned")} />
      <span className="w-12 text-right text-muted-foreground tabular-nums">{formatMinutes(task.estimateMinutes)}</span>
      {project.can.manageSprint && (
        <SimpleSelect
          size="sm"
          className="w-36"
          value={task.sprintId ?? BACKLOG}
          onChange={(value) => move.mutate({ task, sprintId: value === BACKLOG ? null : value }, fail)}
          options={options}
        />
      )}
    </li>
  );

  return (
    <div className="grid gap-4">
      {project.can.manageSprint && (
        <div>
          <Button onClick={() => setCreating(true)}>
            <PlusIcon /> {t("newSprint")}
          </Button>
        </div>
      )}
      {open.map((sprint) => {
        const tasks = openTasks.filter((task) => task.sprintId === sprint.id);
        const done = percent(sprint.doneCount, sprint.taskCount);
        const daysLeft = daysBetween(today, sprint.endDate);
        const expanded = isOpen(sprint.id, sprint.status === "ACTIVE");
        return (
          <Card key={sprint.id} className={cn("border-l-4", sprint.status === "ACTIVE" ? "border-l-primary" : "border-l-muted-foreground/30")}>
            <CardHeader>
              <CardTitle className="flex flex-wrap items-center gap-2">
                <CollapseButton expanded={expanded} onClick={() => toggle(sprint.id, sprint.status === "ACTIVE")} />
                <RepeatIcon className={cn("size-4", sprint.status === "ACTIVE" ? "text-primary" : "text-muted-foreground")} aria-hidden />
                {sprint.name}
                <CountChip count={tasks.length} />
                <span
                  className={cn(
                    "inline-flex h-5 items-center rounded-full px-2 text-xs font-medium",
                    sprint.status === "ACTIVE" ? "bg-info/10 text-info" : "bg-muted text-muted-foreground",
                  )}
                >
                  {t(`sprintStatus.${sprint.status}`)}
                </span>
              </CardTitle>
              <CardDescription className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="inline-flex items-center gap-1">
                  <CalendarRangeIcon className="size-3.5" aria-hidden />
                  {formatDate(sprint.startDate)} – {formatDate(sprint.endDate)}
                </span>
                {sprint.status === "ACTIVE" && (
                  <span className={cn("font-medium", daysLeft < 0 ? "text-destructive" : "text-foreground")}>
                    {daysLeft < 0 ? t("sprintLate", { count: -daysLeft }) : t("sprintDaysLeft", { count: daysLeft })}
                  </span>
                )}
              </CardDescription>
              {project.can.manageSprint && (
                <CardAction>
                  {sprint.status === "PLANNED" && (
                    <Button size="sm" onClick={() => start.mutate(sprint.id, fail)}>
                      <PlayIcon /> {t("startSprint")}
                    </Button>
                  )}
                  {sprint.status === "ACTIVE" && (
                    <Button size="sm" variant="outline" onClick={() => close.mutate(sprint.id, fail)}>
                      <FlagIcon /> {t("closeSprint")}
                    </Button>
                  )}
                </CardAction>
              )}
            </CardHeader>
            {expanded && (
            <CardContent className={cn("grid gap-5", project.can.viewAllocation && "lg:grid-cols-[minmax(0,1fr)_20rem]")}>
              <div className="grid content-start gap-3">
                <div className="grid gap-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">{t("sprintDone", { done: sprint.doneCount, total: sprint.taskCount })}</span>
                    <span className="font-semibold tabular-nums">{done}%</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-success" style={{ width: `${done}%` }} />
                  </div>
                </div>
                {tasks.length === 0 ? (
                  <p className="rounded-lg border border-dashed px-3 py-4 text-center text-sm text-muted-foreground">{t("sprintEmpty")}</p>
                ) : (
                  <TaskRows tasks={tasks} row={row} />
                )}
              </div>
              {project.can.viewAllocation && <SprintCapacityBars sprint={sprint} />}
            </CardContent>
            )}
          </Card>
        );
      })}
      <Card className="border border-dashed bg-muted/20 ring-0">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CollapseButton expanded={isOpen(BACKLOG, true)} onClick={() => toggle(BACKLOG, true)} />
            <InboxIcon className="size-4 text-muted-foreground" aria-hidden />
            {t("backlog")}
            <CountChip count={backlogAll.length} />
          </CardTitle>
          {isOpen(BACKLOG, true) && backlogAll.length > VISIBLE_ROWS && (
            <CardAction>
              <label className="flex h-8 items-center gap-2 rounded-md border bg-card px-2.5 text-sm text-muted-foreground focus-within:ring-2 focus-within:ring-ring">
                <SearchIcon className="size-4" aria-hidden />
                <span className="sr-only">{t("searchTask")}</span>
                <Input
                  value={backlogText}
                  onChange={(event) => setBacklogText(event.target.value)}
                  placeholder={t("searchTask")}
                  className="h-7 w-44 border-0 bg-transparent p-0 shadow-none focus-visible:ring-0"
                />
              </label>
            </CardAction>
          )}
        </CardHeader>
        {isOpen(BACKLOG, true) && (
          <CardContent>
            {backlog.length === 0 ? (
              <p className="text-sm text-muted-foreground">{backlogText.trim() ? t("noTasks") : t("backlogEmpty")}</p>
            ) : (
              <TaskRows key={backlogText} tasks={backlog} row={row} />
            )}
          </CardContent>
        )}
      </Card>
      {creating && <SprintDialog project={project} onClose={() => setCreating(false)} />}
    </div>
  );
}

function CollapseButton({ expanded, onClick }: { expanded: boolean; onClick: () => void }) {
  const t = useTranslations("ProjectWork");
  return (
    <Button variant="ghost" size="icon-sm" aria-expanded={expanded} aria-label={t(expanded ? "collapseSection" : "expandSection")} onClick={onClick}>
      <ChevronDownIcon className={cn("transition-transform", !expanded && "-rotate-90")} />
    </Button>
  );
}

function CountChip({ count }: { count: number }) {
  return <span className="rounded-full bg-muted px-2 text-xs font-semibold text-muted-foreground tabular-nums">{count}</span>;
}

/** 10 việc đầu, phần còn lại sau nút "Xem thêm N việc". */
function TaskRows({ tasks, row }: { tasks: TaskCard[]; row: (task: TaskCard) => ReactNode }) {
  const t = useTranslations("ProjectWork");
  const [all, setAll] = useState(false);
  const hidden = tasks.length - VISIBLE_ROWS;
  return (
    <div className="grid gap-1">
      <ul className="divide-y">{(all ? tasks : tasks.slice(0, VISIBLE_ROWS)).map(row)}</ul>
      {hidden > 0 && (
        <Button variant="ghost" size="sm" className="justify-self-start text-primary" onClick={() => setAll(!all)}>
          {all ? t("showLess") : t("showMoreTasks", { count: hidden })}
        </Button>
      )}
    </div>
  );
}

function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

/** Tô theo mức dùng năng lực: tới 85% xanh lá, tới 100% vàng cam, vượt (overloaded) đỏ. */
function capacityBar(row: { assignedMinutes: number; capacityMinutes: number; overloaded: boolean }): string {
  if (row.overloaded) return "bg-destructive";
  return percent(row.assignedMinutes, row.capacityMinutes) >= 85 ? "bg-pending" : "bg-success";
}

function SprintCapacityBars({ sprint }: { sprint: Sprint }) {
  const t = useTranslations("ProjectWork");
  const capacity = useSprintCapacity(sprint.id);
  return (
    <div className="grid content-start gap-3 rounded-lg bg-muted/40 p-3">
      <p className="text-xs text-muted-foreground">{t("sprintCapacity")}</p>
      {(capacity.data ?? []).map((row) => (
        <div key={row.person.id} className="grid gap-1 text-sm">
          <div className="flex items-center justify-between gap-2">
            <PersonChip person={row.person} />
            <span className={cn("shrink-0 text-xs tabular-nums", row.overloaded ? "font-semibold text-destructive" : "text-muted-foreground")}>
              {formatMinutes(row.assignedMinutes)} / {formatMinutes(row.capacityMinutes)}
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-background">
            <div className={cn("h-full rounded-full", capacityBar(row))} style={{ width: `${Math.max(row.assignedMinutes > 0 ? 3 : 0, percent(row.assignedMinutes, row.capacityMinutes))}%` }} />
          </div>
          {row.leaveDays > 0 && <span className="text-xs text-muted-foreground">{t("leaveDays", { days: row.leaveDays })}</span>}
        </div>
      ))}
    </div>
  );
}

function SprintDialog({ project, onClose }: { project: Project; onClose: () => void }) {
  const t = useTranslations("ProjectWork");
  const tCommon = useTranslations("Common");
  const errorMessage = useWorkErrorMessage();
  const [name, setName] = useState("");
  const [startDate, setStartDate] = useState(todayIsoDate());
  const [endDate, setEndDate] = useState("");
  const mutation = useWorkMutation(() => createSprint(project.id, { name: name.trim(), goal: null, startDate, endDate }));

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{t("newSprint")}</DialogTitle>
        </DialogHeader>
        <FieldGroup className="gap-4">
          <Field>
            <FieldLabel htmlFor="sprint-name">{t("name")}</FieldLabel>
            <Input id="sprint-name" value={name} onChange={(event) => setName(event.target.value)} />
          </Field>
          <Field>
            <FieldLabel htmlFor="sprint-start">{t("startDate")}</FieldLabel>
            <Input id="sprint-start" type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
          </Field>
          <Field>
            <FieldLabel htmlFor="sprint-end">{t("endDate")}</FieldLabel>
            <Input id="sprint-end" type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} />
          </Field>
        </FieldGroup>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {tCommon("cancel")}
          </Button>
          <Button
            disabled={!name.trim() || !endDate || mutation.isPending}
            onClick={() => mutation.mutate(undefined, { onSuccess: onClose, onError: (error) => toast.error(errorMessage(error)) })}
          >
            {t("save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
