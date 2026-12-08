"use client";

import { memo, useDeferredValue, useState, type CSSProperties, type DragEvent, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  BanIcon, CalendarIcon, ChevronDownIcon, ChevronsLeftRightIcon, ChevronsRightLeftIcon, PlusIcon, SearchIcon, TimerIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ErrorState } from "@/components/shared/states";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { formatDate, todayIsoDate } from "@/lib/format";
import { useRealtimeStatus } from "@/lib/realtime/realtime-provider";
import { cn } from "@/lib/utils";
import { boardLiveMessageKey } from "../project-live-updates";
import { transitionTask } from "../work-api";
import { useProjectMembers } from "../hooks";
import { useBoard, useWorkCategories, useWorkErrorMessage, useWorkMutation, useSprints } from "../work-hooks";
import {
  BOARD_DUE_FILTERS, dueTone, formatMinutes, matchesBoardFilters, timeBadge, toColumns, type BoardDueFilter, type DueTone,
} from "../work-rules";
import { phaseColor } from "../timeline/timeline-colors";
import type { Project } from "../types";
import { BOARD_STATUSES, TASK_PRIORITIES, type TaskCard, type TaskPriority, type TaskStatus, type WorkCategory } from "../work-types";
import { PriorityIcon, TypeIcon } from "./badges";
import { BoardSkeleton } from "./project-skeletons";
import { TaskFormDialog } from "./task-form-dialog";

type BoardStatus = (typeof BOARD_STATUSES)[number];

const ALL_SPRINTS = "ALL";
const ALL_PEOPLE = "";
const DUE_FILTER_LABEL: Record<BoardDueFilter, "workGroup.overdue" | "dueSoon" | "workGroup.noDue"> = {
  overdue: "workGroup.overdue",
  soon: "dueSoon",
  noDue: "workGroup.noDue",
};
/** Cột đang thu gọn: nhớ theo trình duyệt của từng người xem (chỉ là tiện ích, mất cũng không sao). */
const COLLAPSED_KEY = "projects.board.collapsed";

/*
 Màu cột (08/12, kiểu Trello): nền cột tô rất nhạt theo màu trạng thái để tách cột khỏi nền trang và khỏi nhau, thẻ giữ
 nền trắng nên tự nổi lên; nhãn đầu cột đậm hơn một bậc. Cùng bộ màu với chip trạng thái (TASK_STATUS_TONE), chỉ dùng
 biến theme nên tự đổi ở giao diện tối. Chờ review dùng chữ nâu đậm vì chữ cam trên nền vàng không đủ tương phản.
 */
const COLUMN_TONE: Record<BoardStatus, { column: string; label: string }> = {
  TODO: { column: "bg-muted-foreground/6", label: "bg-muted-foreground/15 text-foreground/80" },
  IN_PROGRESS: { column: "bg-info/6", label: "bg-info/15 text-info" },
  // Tối: chữ nâu trên nền vàng tối không đọc được, đổi sang chữ vàng sáng (--warning ở theme tối) và nền nhạt hơn.
  IN_REVIEW: {
    column: "bg-pending/12 dark:bg-pending/6",
    label: "bg-pending/35 text-pending-foreground dark:bg-pending/15 dark:text-warning",
  },
  DONE: { column: "bg-success/6", label: "bg-success/15 text-success" },
};
const SKELETON_COLUMNS = BOARD_STATUSES.map((status) => COLUMN_TONE[status].column);

/** Chỉ ưu tiên Cao / Khẩn mới thành chip chữ có màu; Vừa / Thấp giữ icon nhỏ cạnh mã cho bảng đỡ rực. */
const PRIORITY_CHIP: Partial<Record<TaskPriority, string>> = {
  URGENT: "bg-destructive/10 text-destructive",
  HIGH: "bg-warning/10 text-warning",
};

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

function BoardFilterMenu({ label, count, selection, children }: {
  label: string;
  count: number;
  selection?: string;
  children: ReactNode;
}) {
  const t = useTranslations("ProjectWork");
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant={count ? "secondary" : "outline"} title={selection} />}
        className={cn(count && "text-primary aria-expanded:text-primary")}
      >
        {count ? t("boardFilterCount", { label, count }) : label}
        <ChevronDownIcon className="size-3.5 text-muted-foreground" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-52 max-w-(--available-width)">{children}</DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * S5: bảng 4 cột. Kéo bằng HTML5. Hàng lọc luôn hiện; lúc tải lần đầu chỉ phần cột là khung xương.
 * Đổi người làm hoặc sprint thì giữ thẻ cũ (mờ đi) tới khi dữ liệu mới về. Cột cuộn riêng nên đầu cột luôn thấy.
 * Thẻ việc: mã + loại, tiêu đề, chip nhóm công việc (chấm màu giai đoạn, cùng màu tab Lịch) và ưu tiên cao, chip hạn
 * 4 tông, giờ đã log / ước lượng, người làm. "+ Thêm việc" cuối cột Chưa làm (backend chỉ tạo việc ở trạng thái này),
 * vào luôn sprint đang lọc.
 */
export function BoardTab({ project, onOpenTask }: { project: Project; onOpenTask: (key: string) => void }) {
  const t = useTranslations("ProjectWork");
  const realtime = useRealtimeStatus();
  const errorMessage = useWorkErrorMessage();
  const queryClient = useQueryClient();
  const [assigneeId, setAssigneeId] = useState<string | undefined>();
  const [priorities, setPriorities] = useState<TaskPriority[]>([]);
  const [due, setDue] = useState<BoardDueFilter[]>([]);
  const [sprintChoice, setSprintChoice] = useState<string | null>(null);
  const [text, setText] = useState("");
  // Lọc trên máy: gõ không chặn giao diện, danh sách thẻ cập nhật ngay sau đó.
  const search = useDeferredValue(text);
  const [dragOver, setDragOver] = useState<TaskStatus | null>(null);
  const [collapsed, setCollapsed] = useState<TaskStatus[]>(() => (typeof window === "undefined" ? [] : readCollapsed()));
  const [creating, setCreating] = useState(false);
  const members = useProjectMembers(project.id);
  const categories = useWorkCategories();
  const sprints = useSprints(project.id, project.sprintEnabled);
  const active = sprints.data?.find((sprint) => sprint.status === "ACTIVE");
  const sprint = project.sprintEnabled ? sprintChoice ?? active?.id ?? ALL_SPRINTS : ALL_SPRINTS;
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

  function clearFilters() {
    setAssigneeId(undefined);
    setPriorities([]);
    setDue([]);
    // Về mặc định (sprint đang chạy), không phải "Mọi sprint".
    setSprintChoice(null);
    setText("");
  }

  const people = (members.data ?? []).filter((member) => member.role !== "OBSERVER");
  const sprintOptions = (sprints.data ?? []).filter((item) => item.status !== "CLOSED");
  const categoryById = new Map((categories.data ?? []).map((category) => [category.id, category]));
  const today = todayIsoDate();
  // Sprint đang chạy là mặc định, không tính là đang lọc; chỉ tính khi người xem chọn sprint khác.
  const sprintFiltered = project.sprintEnabled && sprint !== (active?.id ?? ALL_SPRINTS);
  const hasMenuFilters = Boolean(assigneeId || priorities.length || due.length || sprintFiltered);
  const cards = board.data?.filter((card) => matchesBoardFilters(card, { search, priorities, due }, today)) ?? [];

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <BoardFilterMenu
          label={t("assignee")}
          count={assigneeId ? 1 : 0}
          selection={people.find((member) => member.employee.id === assigneeId)?.employee.fullName}
        >
          <DropdownMenuRadioGroup value={assigneeId ?? ALL_PEOPLE} onValueChange={(value) => setAssigneeId(value || undefined)}>
            <DropdownMenuRadioItem value={ALL_PEOPLE} className="min-h-8" closeOnClick>
              {t("allPeople")}
            </DropdownMenuRadioItem>
            {people.length > 0 && <DropdownMenuSeparator />}
            {people.map(({ employee }) => (
              <DropdownMenuRadioItem key={employee.id} value={employee.id} label={employee.fullName} className="min-h-8" closeOnClick>
                <span aria-hidden className="flex shrink-0">
                  <UserAvatar name={employee.fullName} seed={employee.id} imageUrl={employee.avatarUrl} size="sm" />
                </span>
                <span className="truncate">{employee.fullName}</span>
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </BoardFilterMenu>
        <BoardFilterMenu label={t("priorityLabel")} count={priorities.length}>
          {TASK_PRIORITIES.map((priority) => (
            <DropdownMenuCheckboxItem
              key={priority}
              className="min-h-8"
              checked={priorities.includes(priority)}
              closeOnClick={false}
              onCheckedChange={(checked) => setPriorities((prev) => checked ? [...prev, priority] : prev.filter((item) => item !== priority))}
            >
              <span aria-hidden className="flex"><PriorityIcon priority={priority} /></span>
              {t(`priority.${priority}`)}
            </DropdownMenuCheckboxItem>
          ))}
        </BoardFilterMenu>
        <BoardFilterMenu label={t("dueDate")} count={due.length}>
          {BOARD_DUE_FILTERS.map((option) => (
            <DropdownMenuCheckboxItem
              key={option}
              className="min-h-8"
              checked={due.includes(option)}
              closeOnClick={false}
              onCheckedChange={(checked) => setDue((prev) => checked ? [...prev, option] : prev.filter((item) => item !== option))}
            >
              {t(DUE_FILTER_LABEL[option])}
            </DropdownMenuCheckboxItem>
          ))}
        </BoardFilterMenu>
        {project.sprintEnabled && (
          <BoardFilterMenu
            // Ghi tên sprint đang xem (kể cả sprint mặc định) để biết bảng đang lọc theo sprint nào.
            label={sprintOptions.find((item) => item.id === sprint)?.name ?? t("tabs.sprint")}
            // Nút đã ghi tên sprint nên không thêm "· 1"; chọn khác sprint đang chạy thì nút "Xoá lọc" hiện.
            count={0}
            selection={sprintOptions.find((item) => item.id === sprint)?.name}
          >
            <DropdownMenuRadioGroup value={sprint} onValueChange={setSprintChoice}>
              <DropdownMenuRadioItem value={ALL_SPRINTS} className="min-h-8" closeOnClick>
                {t("allSprints")}
              </DropdownMenuRadioItem>
              {sprintOptions.length > 0 && <DropdownMenuSeparator />}
              {sprintOptions.map((item) => (
                <DropdownMenuRadioItem key={item.id} value={item.id} className="min-h-8" closeOnClick>
                  <span className="truncate">{item.name}</span>
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </BoardFilterMenu>
        )}
        <div className="relative w-full sm:w-56">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            type="search"
            className="pl-8"
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder={t("searchTask")}
            aria-label={t("searchTask")}
          />
        </div>
        {(hasMenuFilters || text.trim()) && (
          <Button variant="ghost" className="text-muted-foreground" onClick={clearFilters}>{t("clearFilters")}</Button>
        )}
        <span className="ml-auto inline-flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
          <span className="size-1.5 animate-pulse rounded-full bg-success" aria-hidden />
          {t(boardLiveMessageKey(realtime))}
        </span>
      </div>
      {board.isPending ? (
        <BoardSkeleton columnClassNames={SKELETON_COLUMNS} />
      ) : board.isError ? (
        <ErrorState error={board.error} onRetry={() => board.refetch()} />
      ) : (
        // Từ xl: hàng ngang để cột thu gọn chỉ còn dải hẹp; nhỏ hơn: lưới, cột thu gọn chỉ còn đầu cột.
        <div
          className={cn("grid gap-3 transition-opacity md:grid-cols-2 xl:flex", board.isPlaceholderData && "opacity-60")}
          aria-busy={board.isPlaceholderData}
        >
          {toColumns(BOARD_STATUSES, cards).map((column) => {
            const folded = collapsed.includes(column.status);
            const title = t(`status.${column.status}`);
            const toggleLabel = folded ? t("expandColumn") : t("collapseColumn");
            const tone = COLUMN_TONE[column.status];
            return (
              <section
                key={column.status}
                aria-label={title}
                className={cn(
                  "flex flex-col overflow-hidden rounded-xl outline-2 -outline-offset-2 outline-transparent outline-dashed transition-[outline-color]",
                  tone.column,
                  folded ? "xl:w-12 xl:flex-none" : "min-h-72 xl:min-w-0 xl:flex-1",
                  dragOver === column.status && "outline-primary/60",
                )}
                onDragOver={(event) => {
                  event.preventDefault();
                  setDragOver(column.status);
                }}
                onDragLeave={() => setDragOver(null)}
                onDrop={(event) => drop(event, column.status)}
              >
                {/* Đầu cột: một nhãn màu + số thẻ (kiểu Trello), nút thu gọn ở cuối. */}
                <h3 className={cn("flex shrink-0 items-center gap-2 px-3 pt-2.5 pb-1.5", folded && "flex-1 xl:flex-col xl:px-0 xl:pt-2")}>
                  <span
                    className={cn(
                      "inline-flex h-6 items-center rounded-md px-2 text-xs font-semibold whitespace-nowrap",
                      tone.label,
                      folded && "xl:order-last xl:h-auto xl:px-1 xl:py-2 xl:[writing-mode:vertical-rl]",
                    )}
                  >
                    {title}
                  </span>
                  <span className="text-xs font-medium text-muted-foreground tabular-nums">{column.cards.length}</span>
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    className={cn("ml-auto text-muted-foreground", folded && "xl:order-first xl:ml-0")}
                    title={toggleLabel}
                    aria-label={`${toggleLabel}: ${title}`}
                    aria-expanded={!folded}
                    onClick={() => toggleCollapsed(column.status)}
                  >
                    {folded ? <ChevronsLeftRightIcon /> : <ChevronsRightLeftIcon />}
                  </Button>
                </h3>
                {!folded && (
                  <>
                    {/* Cột cuộn riêng (từ md), cao vừa màn hình để đầu cột và nút thêm việc luôn thấy khi cột dài. */}
                    <div className="grid flex-1 content-start gap-2 p-2 pt-1 md:max-h-[calc(100dvh-20rem)] md:min-h-40 md:overflow-y-auto">
                      {column.cards.length === 0 && (
                        <p className="rounded-lg border border-dashed border-foreground/10 px-3 py-6 text-center text-xs text-muted-foreground">
                          {hasMenuFilters || search.trim() ? t("boardNoMatch") : project.can.createTask ? t("emptyColumn") : t("emptyColumnReadOnly")}
                        </p>
                      )}
                      {column.cards.map((card) => (
                        <BoardCard
                          key={card.id}
                          card={card}
                          category={card.workCategoryId ? categoryById.get(card.workCategoryId) : undefined}
                          today={today}
                          draggable={project.can.createTask}
                          onOpen={onOpenTask}
                        />
                      ))}
                    </div>
                    {column.status === "TODO" && project.can.createTask && (
                      <div className="shrink-0 px-2 pb-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="w-full justify-start text-muted-foreground hover:bg-background/80 hover:text-foreground"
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
      )}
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

type BoardCardProps = {
  card: TaskCard;
  category: WorkCategory | undefined;
  today: string;
  draggable: boolean;
  onOpen: (key: string) => void;
};

/*
 memo: khi kéo qua cột khác hoặc dữ liệu làm mới theo chu kỳ, chỉ thẻ thật sự đổi mới vẽ lại (react-query giữ nguyên
 object của thẻ không đổi), không phải cả trăm thẻ trên bảng.
 */
const BoardCard = memo(function BoardCard({ card, category, today, draggable, onOpen }: BoardCardProps) {
  const t = useTranslations("ProjectWork");
  const tPriority = useTranslations("ProjectWork.priority");
  const done = card.status === "DONE";
  const due = dueTone(card, today);
  const time = timeBadge(card);
  const timeOver = !!time?.over && !done;
  const priorityChip = PRIORITY_CHIP[card.priority];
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
      onClick={() => onOpen(card.key)}
      className={cn(
        "group/card grid gap-2 rounded-lg border bg-card p-3 text-left text-sm shadow-xs transition-[border-color,box-shadow]",
        "hover:border-primary/40 hover:shadow-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
        card.blocked && "border-l-[3px] border-l-destructive",
      )}
    >
      <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <TypeIcon type={card.type} />
        <span className="font-mono group-hover/card:text-primary">{card.key}</span>
        {!priorityChip && <PriorityIcon priority={card.priority} />}
        {card.blocked && (
          <span className="ml-auto inline-flex h-5 items-center gap-1 rounded-full bg-destructive/10 px-1.5 font-medium text-destructive">
            <BanIcon className="size-3" aria-hidden /> {t("blocked")}
          </span>
        )}
      </span>
      <span className={cn("line-clamp-2 font-medium", done && "text-muted-foreground")}>{card.title}</span>
      {(category || priorityChip) && (
        <span className="flex min-w-0 flex-wrap items-center gap-1.5 text-xs">
          {priorityChip && (
            <span className={cn("inline-flex h-5 items-center gap-0.5 rounded-md pr-1.5 pl-1 font-medium", priorityChip)}>
              <PriorityIcon priority={card.priority} />
              {tPriority(card.priority)}
            </span>
          )}
          {/* Nhóm công việc: chấm màu giai đoạn (cùng màu thanh ở tab Lịch) + tên, thay vạch màu không chữ trước đây. */}
          {category && (
            <span
              className="inline-flex h-5 max-w-full min-w-0 items-center gap-1.5 rounded-md bg-muted px-1.5 text-muted-foreground"
              title={category.name}
            >
              <span
                className="size-2 shrink-0 rounded-full bg-(--phase)"
                style={{ "--phase": phaseColor(category.phase) } as CSSProperties}
                aria-hidden
              />
              <span className="truncate">{category.name}</span>
            </span>
          )}
        </span>
      )}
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
            <UserAvatar name={card.assignee.fullName} seed={card.assignee.id} imageUrl={card.assignee.avatarUrl} size="sm" />
          ) : (
            <span title={t("unassigned")} className="flex size-6 items-center justify-center rounded-full border border-dashed text-[10px]">
              ?
            </span>
          )}
        </span>
      </span>
    </button>
  );
});
