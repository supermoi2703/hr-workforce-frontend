"use client";

import { useState } from "react";
import { AlarmClockIcon, BanIcon, ChevronRightIcon, ListChecksIcon, SearchIcon, UsersRoundIcon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { DataTablePagination } from "@/components/shared/data-table/data-table-pagination";
import { TableSkeleton } from "@/components/shared/skeletons";
import { EmptyState, ErrorState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate, todayIsoDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { transitionTask } from "../work-api";
import { useProjectMembers } from "../hooks";
import { useWorkErrorMessage, useWorkMutation, useTasks } from "../work-hooks";
import { formatMinutes, percent } from "../work-rules";
import type { Project } from "../types";
import { BOARD_STATUSES, TASK_STATUSES, type TaskCard, type TaskStatus } from "../work-types";
import { PersonChip, PriorityIcon, TypeIcon } from "./badges";
import { SimpleSelect } from "./simple-select";
import { StatusSelect } from "./status-select";

/** Dự án lớn (vài trăm việc) chia trang; đổi bộ lọc thì về trang 1. */
const FIRST_PAGE = { pageIndex: 0, pageSize: 50 };
const PAGE_SIZES = [20, 50, 100];
const ALL = "ALL";

/** Số ngày trễ so với hôm nay (hạn dạng yyyy-MM-dd). */
function daysLate(due: string, today: string): number {
  return Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${due}T00:00:00Z`)) / 86_400_000);
}

/**
 * S4: danh sách việc. Bấm cả dòng mở chi tiết; đổi trạng thái ngay trên dòng bằng chip màu; việc trễ có đồng hồ đỏ và số
 * ngày trễ; cột giờ có thanh nhỏ phần đã làm. Điều kiện đang lọc hiện thành chip, có nút xoá lọc.
 */
export function TasksTab({ project, onOpenTask }: { project: Project; onOpenTask: (key: string) => void }) {
  const t = useTranslations("ProjectWork");
  const errorMessage = useWorkErrorMessage();
  const today = todayIsoDate();
  const [status, setStatus] = useState(ALL);
  const [assignee, setAssignee] = useState(ALL);
  const [q, setQ] = useState("");
  const [pagination, setPagination] = useState(FIRST_PAGE);
  // Ô tìm gọi API: chỉ gọi khi ngừng gõ, không gọi mỗi phím.
  const keyword = useDebouncedValue(q.trim());
  // Về trang 1 khi đổi lọc (kể cả từ khoá sau debounce): trang cũ có thể vượt số trang mới.
  const [filterKey, setFilterKey] = useState(`${status}|${assignee}|${keyword}`);
  if (filterKey !== `${status}|${assignee}|${keyword}`) {
    setFilterKey(`${status}|${assignee}|${keyword}`);
    setPagination((current) => ({ ...current, pageIndex: 0 }));
  }
  const members = useProjectMembers(project.id);
  const tasks = useTasks(project.id, { page: pagination.pageIndex, size: pagination.pageSize }, {
    status: status === ALL ? undefined : (status as TaskStatus),
    assigneeId: assignee === ALL ? undefined : assignee,
    q: keyword || undefined,
  });
  const transition = useWorkMutation(({ task, to }: { task: TaskCard; to: TaskStatus }) => transitionTask(task.id, to, task.version));

  const statusOptions = [{ value: ALL, label: t("allStatuses") }, ...TASK_STATUSES.map((value) => ({ value, label: t(`status.${value}`) }))];
  const assigneeOptions = [
    { value: ALL, label: t("allPeople") },
    ...(members.data ?? []).map((member) => ({ value: member.employee.id, label: member.employee.fullName })),
  ];
  const filtered = status !== ALL || assignee !== ALL || q.trim() !== "";
  const transitions = project.can.editAnyTask ? TASK_STATUSES : BOARD_STATUSES;

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-64">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input className="pl-8" value={q} onChange={(event) => setQ(event.target.value)} placeholder={t("searchTask")} aria-label={t("searchTask")} />
        </div>
        <SimpleSelect className="w-44" value={status} onChange={setStatus} options={statusOptions} />
        <SimpleSelect className="w-52" value={assignee} onChange={setAssignee} options={assigneeOptions} />
        {filtered && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setStatus(ALL);
              setAssignee(ALL);
              setQ("");
            }}
          >
            <XIcon /> {t("clearFilters")}
          </Button>
        )}
        {tasks.data && (
          <span className="ml-auto text-sm text-muted-foreground tabular-nums">{t("taskCount", { count: tasks.data.totalElements })}</span>
        )}
      </div>
      {tasks.isPending ? (
        <TableSkeleton columns={6} />
      ) : tasks.isError ? (
        <ErrorState error={tasks.error} onRetry={() => tasks.refetch()} />
      ) : tasks.data.content.length === 0 ? (
        <EmptyState icon={<ListChecksIcon />} title={t("noTasks")} className="rounded-xl border border-dashed" />
      ) : (
        <div
          className={cn("overflow-hidden rounded-xl border bg-card transition-opacity", tasks.isPlaceholderData && "opacity-60")}
          aria-busy={tasks.isPlaceholderData}
        >
          <Table>
            <TableHeader className="bg-muted/40">
              <TableRow className="hover:bg-transparent">
                <TableHead className="w-28">{t("key")}</TableHead>
                <TableHead>{t("taskTitle")}</TableHead>
                <TableHead>{t("statusLabel")}</TableHead>
                <TableHead>{t("assignee")}</TableHead>
                <TableHead>{t("dueDate")}</TableHead>
                <TableHead className="text-right">{t("remaining")}</TableHead>
                <TableHead className="w-8" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {tasks.data.content.map((task) => {
                const done = task.status === "DONE" || task.status === "CANCELLED";
                const late = task.overdue && task.dueDate ? daysLate(task.dueDate, today) : 0;
                const estimate = task.estimateMinutes ?? 0;
                const worked = estimate > 0 ? percent(estimate - (task.remainingMinutes ?? 0), estimate) : null;
                return (
                  <TableRow key={task.id} className="group/row cursor-pointer" onClick={() => onOpenTask(task.key)}>
                    <TableCell>
                      <span className="inline-flex items-center gap-1.5">
                        <TypeIcon type={task.type} />
                        {/* Nút thật cho người dùng bàn phím; chuột thì bấm cả dòng */}
                        <button
                          type="button"
                          className="font-mono text-xs text-muted-foreground group-hover/row:text-primary hover:underline"
                          onClick={(event) => {
                            event.stopPropagation();
                            onOpenTask(task.key);
                          }}
                        >
                          {task.key}
                        </button>
                      </span>
                    </TableCell>
                    <TableCell className="max-w-96">
                      <span className="flex items-center gap-2">
                        <PriorityIcon priority={task.priority} />
                        <span className={cn("truncate font-medium", done && "text-muted-foreground line-through decoration-muted-foreground/40")}>
                          {task.title}
                        </span>
                        {task.common && (
                          <span className="inline-flex h-5 shrink-0 items-center gap-1 rounded-full bg-chart-5/10 px-2 text-xs font-medium text-chart-5">
                            <UsersRoundIcon className="size-3" aria-hidden /> {t("common")}
                          </span>
                        )}
                        {task.blocked && (
                          <span className="inline-flex h-5 shrink-0 items-center gap-1 rounded-full bg-destructive/10 px-2 text-xs font-medium text-destructive">
                            <BanIcon className="size-3" aria-hidden /> {t("blocked")}
                          </span>
                        )}
                      </span>
                    </TableCell>
                    <TableCell onClick={(event) => event.stopPropagation()}>
                      {task.common ? (
                        <span className="text-muted-foreground">—</span>
                      ) : (
                        // Như trước: ai cũng thấy ô đổi; backend từ chối nếu không có quyền
                        <StatusSelect
                          value={task.status}
                          options={transitions}
                          onChange={(to) => transition.mutate({ task, to }, { onError: (error) => toast.error(errorMessage(error)) })}
                        />
                      )}
                    </TableCell>
                    <TableCell>
                      <PersonChip person={task.assignee} emptyLabel={t("unassigned")} />
                    </TableCell>
                    <TableCell>
                      {task.dueDate ? (
                        <span className={cn("inline-flex flex-col", late > 0 && !done && "text-destructive")}>
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            {late > 0 && !done && <AlarmClockIcon className="size-3.5" aria-hidden />}
                            {formatDate(task.dueDate)}
                          </span>
                          {late > 0 && !done && <span className="text-xs">{t("lateDays", { count: late })}</span>}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <span className="inline-grid min-w-20 justify-items-end gap-1">
                        {task.estimateMinutes == null && task.remainingMinutes == null ? (
                          <span className="text-muted-foreground">—</span>
                        ) : (
                          <span className="text-sm tabular-nums">
                            {formatMinutes(task.remainingMinutes)}
                            <span className="text-muted-foreground"> / {formatMinutes(task.estimateMinutes)}</span>
                          </span>
                        )}
                        {worked !== null && (
                          <span className="block h-1 w-20 overflow-hidden rounded-full bg-muted" aria-hidden>
                            <span className={cn("block h-full rounded-full", done ? "bg-success" : "bg-primary")} style={{ width: `${worked}%` }} />
                          </span>
                        )}
                      </span>
                    </TableCell>
                    <TableCell className="pr-3 text-muted-foreground">
                      <ChevronRightIcon className="size-4 transition-transform group-hover/row:translate-x-0.5 group-hover/row:text-foreground" aria-hidden />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
      {tasks.data && tasks.data.totalElements > PAGE_SIZES[0] && (
        <DataTablePagination page={tasks.data} pagination={pagination} onPaginationChange={setPagination} pageSizeOptions={PAGE_SIZES} />
      )}
    </div>
  );
}
