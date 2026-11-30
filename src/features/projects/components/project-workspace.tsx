"use client";

import { Suspense, useCallback, useState, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { PlusIcon, SparklesIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { LoadingState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useCurrentUser } from "@/lib/auth/auth-provider";
import { AssistantSheet } from "../ai/assistant-sheet";
import { useAssistantConversation, useAssistantStatus } from "../ai/hooks";
import type { Project } from "../types";
import type { Task } from "../work-types";
import { timelineWindow } from "../timeline/timeline-scale";
import { setSprintMode } from "../work-api";
import { useWorkErrorMessage, useWorkMutation } from "../work-hooks";
import { BoardTab } from "./board-tab";
import { CapacityTab } from "./capacity-tab";
import { OverviewTab } from "./overview-tab";
import { ProjectTimelineTab } from "./project-timeline-tab";
import { SprintTab } from "./sprint-tab";
import { TaskFormDialog } from "./task-form-dialog";
import { TaskDetailDialog } from "./task-detail-dialog";
import { TasksTab } from "./tasks-tab";

const TABS = ["overview", "list", "board", "timeline", "sprint", "capacity", "overtime", "members", "info"] as const;
type Tab = (typeof TABS)[number];
const TASK_TABS: readonly Tab[] = ["list", "board", "timeline", "sprint"];

type ProjectWorkspaceProps = {
  project: Project;
  /** Thông tin dự án và danh sách người tham gia: phần của 3.1 + 3.2, truyền từ trang chi tiết. */
  info: ReactNode;
  members: ReactNode;
  /** Tab "Làm thêm giờ" (feature overtime, chỉ PM); null / không truyền thì ẩn tab. */
  overtime?: ReactNode;
  /** Nút thêm trong chi tiết task (vd "Giao làm thêm giờ"). */
  renderTaskActions?: (task: Task) => ReactNode;
};

export function ProjectWorkspace(props: ProjectWorkspaceProps) {
  return (
    <Suspense fallback={<LoadingState />}>
      <Workspace {...props} />
    </Suspense>
  );
}

/**
 * Các tab của một dự án. Tab và việc đang mở nằm trên URL để chia sẻ được: ?tab=board&task=HRM-12.
 * Người ngoài dự án chỉ thấy Thông tin và Người tham gia; HR thấy thêm số liệu, không thấy nội dung việc.
 */
function Workspace({ project, info, members, overtime, renderTaskActions }: ProjectWorkspaceProps) {
  const t = useTranslations("ProjectWork");
  const errorMessage = useWorkErrorMessage();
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
  const toggleSprint = useWorkMutation((enabled: boolean) => setSprintMode(project.id, enabled));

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

  return (
    <>
      <div>
        <Tabs value={tab} onValueChange={(value) => setQuery({ tab: value as string, person: null })}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <TabsList className="max-w-full overflow-x-auto overflow-y-hidden">
              {tabs.map((value) => (
                <TabsTrigger key={value} value={value}>
                  {t(`tabs.${value}`)}
                </TabsTrigger>
              ))}
            </TabsList>
            <div className="flex flex-wrap items-center gap-2">
              {showAssistant && (
                <Button variant="outline" onClick={() => setAssistant({ open: true, task: null })}>
                  <SparklesIcon /> {tAi("open")}
                </Button>
              )}
              {can.createTask && (
                <Button onClick={() => setCreating(true)}>
                  <PlusIcon /> {t("newTask")}
                </Button>
              )}
            </div>
          </div>
          <TabsContent value="overview" className="mt-4">
            {tab === "overview" && <OverviewTab project={project} onOpenTask={openTask} />}
          </TabsContent>
          <TabsContent value="list" className="mt-4">
            {tab === "list" && <TasksTab project={project} onOpenTask={openTask} />}
          </TabsContent>
          <TabsContent value="board" className="mt-4">
            {tab === "board" && <BoardTab project={project} onOpenTask={openTask} />}
          </TabsContent>
          <TabsContent value="timeline" className="mt-4">
            {tab === "timeline" && (
              <ProjectTimelineTab project={project} onOpenTask={openTask} onShowList={() => setQuery({ tab: "list" })} />
            )}
          </TabsContent>
          <TabsContent value="sprint" className="mt-4">
            {tab === "sprint" && <SprintTab project={project} onOpenTask={openTask} />}
          </TabsContent>
          <TabsContent value="capacity" className="mt-4">
            {tab === "capacity" && <CapacityTab project={project} />}
          </TabsContent>
          <TabsContent value="overtime" className="mt-4">
            {tab === "overtime" && overtime}
          </TabsContent>
          <TabsContent value="members" className="mt-4">
            {tab === "members" && members}
          </TabsContent>
          <TabsContent value="info" className="mt-4 grid gap-3">
            {tab === "info" && info}
            {tab === "info" && can.manageSprint && (
              <label className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={project.sprintEnabled}
                  onCheckedChange={(checked) =>
                    toggleSprint.mutate(checked === true, { onError: (error) => toast.error(errorMessage(error)) })
                  }
                />
                {t("useSprints")}
              </label>
            )}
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
