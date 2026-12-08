"use client";

import { Suspense, useCallback, useState, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  CalendarRangeIcon,
  ClockIcon,
  Columns3Icon,
  GaugeIcon,
  LayoutDashboardIcon,
  ListChecksIcon,
  PlusIcon,
  RepeatIcon,
  Settings2Icon,
  SparklesIcon,
  UsersIcon,
  type LucideIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useCurrentUser } from "@/lib/auth/auth-provider";
import { AssistantSheet } from "../ai/assistant-sheet";
import { useAssistantConversation, useAssistantStatus } from "../ai/hooks";
import type { Project } from "../types";
import type { Task } from "../work-types";
import { timelineWindow } from "../timeline/timeline-scale";
import { useProjectLiveUpdates } from "../use-project-live-updates";
import { useOverview } from "../work-hooks";
import { BOARD_STATUSES } from "../work-types";
import { BoardTab } from "./board-tab";
import { CapacityTab } from "./capacity-tab";
import { OverviewTab } from "./overview-tab";
import { ProjectPageSkeleton } from "./project-skeletons";
import { ProjectTimelineTab } from "./project-timeline-tab";
import { SprintTab } from "./sprint-tab";
import { TaskFormDialog } from "./task-form-dialog";
import { TaskDetailDialog } from "./task-detail-dialog";
import { TasksTab } from "./tasks-tab";

// Thứ tự: nhóm Công việc, nhóm Nhân sự, rồi Thông tin / cài đặt ở cuối (kiểu Jira).
const TABS = ["overview", "list", "board", "timeline", "sprint", "members", "capacity", "overtime", "info"] as const;
type Tab = (typeof TABS)[number];
const TASK_TABS: readonly Tab[] = ["list", "board", "timeline", "sprint"];
const PEOPLE_TABS: readonly Tab[] = ["members", "capacity", "overtime"];
const TAB_ICON: Record<Tab, LucideIcon> = {
  overview: LayoutDashboardIcon,
  list: ListChecksIcon,
  board: Columns3Icon,
  timeline: CalendarRangeIcon,
  sprint: RepeatIcon,
  members: UsersIcon,
  capacity: GaugeIcon,
  overtime: ClockIcon,
  info: Settings2Icon,
};

type ProjectWorkspaceProps = {
  project: Project;
  /** Thông tin dự án và danh sách người tham gia: phần của 3.1 + 3.2, truyền từ trang chi tiết. */
  info: ReactNode;
  members: ReactNode;
  /** Tab "Làm thêm giờ" (feature overtime, chỉ PM); null / không truyền thì ẩn tab. */
  overtime?: ReactNode;
  /** Nút thêm trong chi tiết task (vd "Giao làm thêm giờ"). */
  renderTaskActions?: (task: Task) => ReactNode;
  /**
   * Đầu trang (băng màu) do trang chi tiết dựng, nhận các nút của phần việc ("Trợ lý AI", "Việc mới") để đặt cùng nút
   * sửa dự án. Không truyền thì các nút nằm cuối hàng tab.
   */
  header?: (workActions: ReactNode) => ReactNode;
};

export function ProjectWorkspace(props: ProjectWorkspaceProps) {
  return (
    <Suspense fallback={<ProjectPageSkeleton />}>
      {props.project.can.viewTaskContent && <ProjectLiveUpdates projectId={props.project.id} />}
      <Workspace {...props} />
    </Suspense>
  );
}

function ProjectLiveUpdates({ projectId }: { projectId: string }) {
  useProjectLiveUpdates(projectId);
  return null;
}

/**
 * Các tab của một dự án. Tab và việc đang mở nằm trên URL để chia sẻ được: ?tab=board&task=HRM-12.
 * Người ngoài dự án chỉ thấy Thông tin và Người tham gia; HR thấy thêm số liệu, không thấy nội dung việc.
 */
function Workspace({ project, info, members, overtime, renderTaskActions, header }: ProjectWorkspaceProps) {
  const t = useTranslations("ProjectWork");
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [creating, setCreating] = useState(false);
  const { can } = project;
  // Trợ lý phân bổ AI (workload bước 6): chỉ người điều phối dự án, khi backend bật. Hội thoại giữ ở đây, lưu trong
  // sessionStorage tới khi đăng xuất.
  const tAi = useTranslations("AllocationAi.assistant");
  const aiEnabled = useAssistantStatus();
  const showAssistant = aiEnabled && can.editAnyTask;
  const { user } = useCurrentUser();
  const conversation = useAssistantConversation(project.id, user?.id ?? null);
  const [assistant, setAssistant] = useState<{ open: boolean; task: { id: string; key: string } | null }>({
    open: false,
    task: null,
  });

  const setQuery = useCallback(
    (changes: Record<string, string | null>) => {
      const next = new URLSearchParams(params.toString());
      for (const [key, value] of Object.entries(changes)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      router.replace(`${pathname}?${next.toString()}`, { scroll: false });
    },
    [params, pathname, router],
  );
  const openTask = useCallback((key: string | null) => setQuery({ task: key }), [setQuery]);
  // Trợ lý bấm một người: tab Lịch của dự án lọc theo người đó, như lịch mặc định (từ thứ Hai tuần trước) nhưng tính theo
  // ngày đầu của khoảng đã hỏi, để thấy cả việc vừa quá hạn. Không mở /allocations vì PM không phải cấp trên thì không xem
  // được lịch phân bổ của thành viên trên mọi dự án (403).
  const openPersonTimeline = useCallback(
    (employeeId: string, from: string | null) => {
      setAssistant({ open: false, task: null });
      setQuery({ tab: "timeline", person: employeeId, from: from ? timelineWindow("month", null, from).from : null, zoom: null, task: null });
    },
    [setQuery],
  );
  const taskActions = useCallback(
    (task: Task) => (
      <>
        {renderTaskActions?.(task)}
        {showAssistant && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setQuery({ task: null });
              setAssistant({ open: true, task: { id: task.card.id, key: task.card.key } });
            }}
          >
            <SparklesIcon /> {tAi("askAboutTask")}
          </Button>
        )}
      </>
    ),
    [renderTaskActions, showAssistant, setQuery, tAi],
  );

  const tabs = TABS.filter((tab) => {
    if (tab === "sprint" && !project.sprintEnabled) return false;
    if (TASK_TABS.includes(tab)) return can.viewTaskContent;
    if (tab === "overview") return can.viewTaskContent || can.viewAllocation;
    // Năng lực có ngày nghỉ của từng người nên thành viên thường không xem.
    if (tab === "capacity") return can.viewAllocation;
    if (tab === "overtime") return overtime != null && overtime !== false;
    return true;
  });
  const asked = params.get("tab") as Tab | null;
  const tab: Tab = asked && tabs.includes(asked) ? asked : tabs[0];
  // Số nhỏ cạnh tab: việc đang mở (từ tổng quan, dùng chung cache với băng đầu trang) và số người.
  const overview = useOverview(project.id, can.viewTaskContent || can.viewAllocation).data;
  const openTasks = overview
    ? BOARD_STATUSES.reduce((sum, status) => sum + (status === "DONE" ? 0 : (overview.byStatus[status] ?? 0)), 0)
    : null;
  const counts: Partial<Record<Tab, number | null>> = { list: openTasks, members: project.memberCount };
  const firstPeopleTab = tabs.find((value) => PEOPLE_TABS.includes(value));
  const settingsLabel = can.editDetails || can.manageSprint || can.manageSettings;
  const workActions = (showAssistant || can.createTask) && (
    <>
      {showAssistant && (
        <Button variant="outline" onClick={() => setAssistant({ open: true, task: null })}>
          <SparklesIcon /> {tAi("open")}
        </Button>
      )}
      {can.createTask && (
        <Button variant={header ? "outline" : "default"} onClick={() => setCreating(true)}>
          <PlusIcon /> {t("newTask")}
        </Button>
      )}
    </>
  );

  return (
    <>
      {header?.(workActions)}
      <div>
        <Tabs value={tab} onValueChange={(value) => setQuery({ tab: value as string, person: null })}>
          {/* Tab gạch chân có icon (kiểu Jira / Linear): tab đang chọn chữ + vạch màu primary, vạch nằm trên đường kẻ chung. */}
          <div className="flex flex-col-reverse gap-2 border-b sm:flex-row sm:items-end sm:justify-between">
            <TabsList
              variant="line"
              className="h-auto max-w-full justify-start gap-0.5 overflow-x-auto overflow-y-hidden p-0 group-data-horizontal/tabs:h-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {tabs.map((value) => {
                const Icon = TAB_ICON[value];
                const count = counts[value];
                return (
                  <span key={value} className="flex items-center">
                    {value === firstPeopleTab && <span aria-hidden className="mx-1.5 h-5 w-px bg-border" />}
                    <TabsTrigger
                      value={value}
                      className="h-10 flex-none px-2.5 after:bg-primary data-active:text-primary group-data-horizontal/tabs:after:bottom-0 dark:data-active:text-primary"
                    >
                      <Icon />
                      {value === "info" && settingsLabel ? t("tabs.settings") : t(`tabs.${value}`)}
                      {count != null && count > 0 && (
                        <span className="rounded-full bg-muted px-1.5 text-[11px] leading-4 font-semibold text-muted-foreground tabular-nums">
                          {count}
                        </span>
                      )}
                    </TabsTrigger>
                  </span>
                );
              })}
            </TabsList>
            {!header && workActions && <div className="flex flex-wrap items-center gap-2 sm:pb-2">{workActions}</div>}
          </div>
          <TabsContent value="overview" className="mt-4 min-w-0">
            {tab === "overview" && <OverviewTab project={project} onOpenTask={openTask} onNavigate={setQuery} />}
          </TabsContent>
          <TabsContent value="list" className="mt-4 min-w-0">
            {tab === "list" && <TasksTab project={project} onOpenTask={openTask} />}
          </TabsContent>
          <TabsContent value="board" className="mt-4 min-w-0">
            {tab === "board" && <BoardTab project={project} onOpenTask={openTask} />}
          </TabsContent>
          <TabsContent value="timeline" className="mt-4 min-w-0">
            {tab === "timeline" && (
              <ProjectTimelineTab project={project} onOpenTask={openTask} onShowList={() => setQuery({ tab: "list" })} />
            )}
          </TabsContent>
          <TabsContent value="sprint" className="mt-4 min-w-0">
            {tab === "sprint" && <SprintTab project={project} onOpenTask={openTask} />}
          </TabsContent>
          <TabsContent value="capacity" className="mt-4 min-w-0">
            {tab === "capacity" && <CapacityTab project={project} />}
          </TabsContent>
          <TabsContent value="overtime" className="mt-4 min-w-0">
            {tab === "overtime" && overtime}
          </TabsContent>
          <TabsContent value="members" className="mt-4 min-w-0">
            {tab === "members" && members}
          </TabsContent>
          <TabsContent value="info" className="mt-4 min-w-0">
            {tab === "info" && info}
          </TabsContent>
        </Tabs>
      </div>
      {creating && <TaskFormDialog project={project} onClose={() => setCreating(false)} />}
      <TaskDetailDialog
        taskKey={params.get("task")}
        project={project}
        onClose={() => openTask(null)}
        onOpenTask={openTask}
        renderActions={taskActions}
      />
      {showAssistant && (
        <AssistantSheet
          project={project}
          open={assistant.open}
          onOpenChange={(open) => setAssistant((current) => ({ open, task: open ? current.task : null }))}
          conversation={conversation}
          task={assistant.task}
          onOpenTask={openTask}
          onOpenPerson={openPersonTimeline}
        />
      )}
    </>
  );
}
