"use client";

import { useCallback } from "react";
import { keepPreviousData, queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations, type Messages } from "next-intl";
import { isApiError } from "@/lib/api/errors";
import type { PageParams } from "@/lib/api/types";
import { useRealtimeStatus, type RealtimeStatus } from "@/lib/realtime/realtime-provider";
import { getProjects } from "./api";
import {
  getAllocationPeople,
  getAssignPreview,
  getAllocationRequests,
  getAvailability,
  getBoard,
  getCandidates,
  getCapacity,
  getComments,
  getEvents,
  getMetrics,
  getMyWork,
  getOrgTeams,
  getOverview,
  getPersonAllocations,
  getProjectTimeline,
  getTeamLoad,
  getRisks,
  getSkillOptions,
  getSprintCapacity,
  getSprints,
  getSuggestions,
  getTask,
  getTaskAttachments,
  getTasks,
  getWorkCategories,
  getWorkCategoryCatalog,
  getWorklogs,
  skillsQuery,
  type CandidateQuery,
} from "./work-api";
import { useProjectErrorMessage } from "./hooks";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import type { AssignPreviewInput, SuggestionParams, TaskStatus, TeamLoadFilter } from "./work-types";

export const BOARD_POLL_MS = 15_000;
export const INSIGHT_POLL_MS = 30_000;

export function livePollMs(kind: "board" | "overview", status: RealtimeStatus) {
  if (status === "connected") return 60_000;
  return kind === "board" ? BOARD_POLL_MS : INSIGHT_POLL_MS;
}

// Cùng gốc "projects" với hooks.ts để thao tác ghi làm mới cả hai phần.
const key = (...parts: unknown[]) => ["projects", "work", ...parts];

export const taskAttachmentsKey = (id: string) => key("attachments", id);

export const useTaskAttachments = (id: string) =>
  useQuery({
    queryKey: taskAttachmentsKey(id),
    queryFn: ({ signal }) => getTaskAttachments(id, signal),
    // Signed attachment URLs last ten minutes.
    refetchInterval: 8 * 60_000,
    retry: false,
  });

export function useRefreshTaskActivity(taskId: string, projectId: string) {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: key("events", taskId) }),
      queryClient.invalidateQueries({ queryKey: key("overview", projectId) }),
    ]);
}

// Tách options ra để test được nhịp tải lại mà không cần React.
export const overviewQuery = (projectId: string, refetchInterval = INSIGHT_POLL_MS) =>
  queryOptions({ queryKey: key("overview", projectId), queryFn: () => getOverview(projectId), refetchInterval });
export const boardQuery = (
  projectId: string,
  filter: { sprintId?: string; assigneeId?: string },
  refetchInterval = BOARD_POLL_MS,
) =>
  queryOptions({
    queryKey: key("board", projectId, filter),
    queryFn: () => getBoard(projectId, filter),
    refetchInterval,
    refetchIntervalInBackground: false,
  });

/** enabled = false khi người xem không được xem tổng quan (băng đầu trang gọi chung query này với tab Tổng quan). */
export function useOverview(projectId: string, enabled = true) {
  const realtime = useRealtimeStatus();
  return useQuery({ ...overviewQuery(projectId, livePollMs("overview", realtime)), enabled });
}
export function useRisks(projectId: string, enabled: boolean) {
  const realtime = useRealtimeStatus();
  return useQuery({
    queryKey: key("risks", projectId),
    queryFn: () => getRisks(projectId),
    enabled,
    refetchInterval: livePollMs("overview", realtime),
  });
}
export const useCapacity = (projectId: string) => useQuery({ queryKey: key("capacity", projectId), queryFn: () => getCapacity(projectId) });
export const useMetrics = (projectId: string, enabled: boolean) =>
  useQuery({ queryKey: key("metrics", projectId), queryFn: () => getMetrics(projectId), enabled });
// Đổi bộ lọc / trang: giữ dữ liệu cũ tới khi dữ liệu mới về, để bảng và cột không chớp sang khung tải mỗi lần bấm.
export const useTasks = (projectId: string, params: PageParams, filter: { status?: TaskStatus; assigneeId?: string; q?: string }) =>
  useQuery({
    queryKey: key("tasks", projectId, params, filter),
    queryFn: () => getTasks(projectId, params, filter),
    placeholderData: keepPreviousData,
  });
export function useBoard(projectId: string, filter: { sprintId?: string; assigneeId?: string }) {
  const realtime = useRealtimeStatus();
  return useQuery({ ...boardQuery(projectId, filter, livePollMs("board", realtime)), placeholderData: keepPreviousData });
}
export const useTask = (taskKey: string | null) =>
  useQuery({ queryKey: key("task", taskKey), queryFn: () => getTask(taskKey!), enabled: !!taskKey, retry: false });
export const useComments = (id: string | undefined) =>
  useQuery({ queryKey: key("comments", id), queryFn: () => getComments(id!), enabled: !!id });
export const useEvents = (id: string | undefined) => useQuery({ queryKey: key("events", id), queryFn: () => getEvents(id!), enabled: !!id });
export const useWorklogs = (id: string | undefined) =>
  useQuery({ queryKey: key("worklogs", id), queryFn: () => getWorklogs(id!), enabled: !!id });
export const useSuggestions = (id: string | null, params: SuggestionParams = {}) =>
  useQuery({
    queryKey: key(
      "suggestions",
      id,
      params.scope ?? "ALL",
      params.officeId ?? "",
      params.outsideLimit ?? 0,
      skillsQuery(params.skills) ?? "",
      params.from ?? "",
      params.to ?? "",
    ),
    queryFn: () => getSuggestions(id!, params),
    enabled: !!id,
    placeholderData: keepPreviousData,
  });
export const useMyWork = () => useQuery({ queryKey: key("my-work"), queryFn: getMyWork, retry: false });
export const useSkillOptions = () => useQuery({ queryKey: key("skills"), queryFn: getSkillOptions, staleTime: 300_000 });
export const useWorkCategories = () =>
  useQuery({ queryKey: key("work-categories"), queryFn: getWorkCategories, staleTime: 300_000 });
/** Trang quản lý: cả nhóm ngừng dùng, kèm số việc. Sửa qua useWorkMutation (làm mới mọi key "projects", cả form task). */
export const useWorkCategoryCatalog = () =>
  useQuery({ queryKey: key("work-categories", "all"), queryFn: getWorkCategoryCatalog });
export const useSprints = (projectId: string, enabled: boolean) =>
  useQuery({ queryKey: key("sprints", projectId), queryFn: () => getSprints(projectId), enabled });
export const useSprintCapacity = (id: string | undefined) =>
  useQuery({ queryKey: key("sprint-capacity", id), queryFn: () => getSprintCapacity(id!), enabled: !!id });

export const useCandidates = (projectId: string, query: CandidateQuery) =>
  useQuery({
    queryKey: key("candidates", projectId, query),
    queryFn: () => getCandidates(projectId, query),
    enabled: !!query.sourceTeamId || !!query.sourceProjectId,
  });
/** Đề xuất phân bổ của dự án; chỉ người xem được % phân bổ mới gọi được. */
export const useAllocationRequests = (projectId: string, enabled: boolean) =>
  useQuery({ queryKey: key("allocation-requests", projectId), queryFn: () => getAllocationRequests(projectId), enabled });
export const useAvailability = (projectId: string, employeeId: string | null, from: string | null, to: string | null) =>
  useQuery({
    queryKey: key("availability", projectId, employeeId, from, to),
    queryFn: () => getAvailability(projectId, employeeId!, from!, to),
    enabled: !!employeeId && !!from,
    retry: false,
  });
/** Lịch phân bổ một người; 403 (ngoài quyền xem) không thử lại. */
export const usePersonAllocations = (employeeId: string | null, from?: string, to?: string) =>
  useQuery({
    queryKey: key("schedule", employeeId, from, to),
    queryFn: () => getPersonAllocations(employeeId!, from, to),
    enabled: !!employeeId,
    retry: false,
  });
/** Lịch tải cả nhóm; 403 / 400 (quá nhiều người) không thử lại. */
export const useTeamLoad = (filter: TeamLoadFilter, enabled = true) =>
  useQuery({ queryKey: key("team-load", filter), queryFn: () => getTeamLoad(filter), enabled, retry: false });
/** Gantt của dự án. */
export const useProjectTimeline = (projectId: string, from?: string, to?: string) =>
  useQuery({ queryKey: key("timeline", projectId, from, to), queryFn: () => getProjectTimeline(projectId, from, to), retry: false });
/** Ô chọn người của trang lịch. Từ khóa trống vẫn gọi: lấy `reach` và danh sách có hạn. */
export const useAllocationPeople = (keyword: string, enabled = true) =>
  useQuery({
    queryKey: key("allocation-people", keyword),
    queryFn: () => getAllocationPeople(keyword),
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
export const useOrgTeams = (enabled: boolean) => useQuery({ queryKey: key("org-teams"), queryFn: getOrgTeams, enabled });
/** Số dự án hiện một lần trong ô chọn dự án nguồn; muốn dự án khác thì gõ tìm. */
const SOURCE_PROJECT_PAGE_SIZE = 20;

/** Dự án nguồn để lấy người: chưa gõ thì dự án đang chạy; có từ khóa thì tìm theo mã / tên, kể cả dự án đã đóng. */
export const useSourceProjects = (keyword: string, enabled: boolean) =>
  useQuery({
    queryKey: key("source-projects", keyword),
    queryFn: () =>
      getProjects(
        { q: keyword || undefined, status: keyword ? undefined : "ACTIVE" },
        { page: 0, size: SOURCE_PROJECT_PAGE_SIZE },
      ),
    enabled,
    placeholderData: keepPreviousData,
  });

/** Mọi thao tác ghi: xong thì tải lại toàn bộ dữ liệu dự án vì số liệu liên quan chéo nhau. */
export function useWorkMutation<TInput, TResult>(mutationFn: (input: TInput) => Promise<TResult>) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn, onSettled: () => queryClient.invalidateQueries({ queryKey: ["projects"] }) });
}

type ErrorKey = keyof Messages["ProjectWork"]["Errors"];
const ERROR_KEYS: readonly string[] = [
  "PROJECT_MEMBER_INVALID",
  "PROJECT_HAS_OPEN_TASKS",
  "TASK_NOT_FOUND",
  "TASK_ATTACHMENT_LIMIT",
  "TASK_ATTACHMENT_DUPLICATE",
  "TASK_ATTACHMENT_INVALID",
  "TASK_ATTACHMENT_NOT_FOUND",
  "FILE_TOO_LARGE",
  "FILE_TYPE_NOT_ALLOWED",
  "STORAGE_UNAVAILABLE",
  "TASK_INVALID_PARENT",
  "TASK_INVALID_DATES",
  "WORK_CATEGORY_NOT_FOUND",
  "WORK_CATEGORY_INACTIVE",
  "WORK_CATEGORY_CODE_EXISTS",
  "WORK_CATEGORY_IN_USE",
  "TASK_LINK_INVALID",
  "TASK_LINK_CYCLE",
  "TASK_HAS_WORKLOG",
  "TASK_NOT_DELETABLE",
  "TASK_BASELINE_FORBIDDEN",
  "TASK_ASSIGN_OTHERS_FORBIDDEN",
  "TASK_BASELINE_REASON_REQUIRED",
  "TIMELINE_RANGE_TOO_LONG",
  "TIMELINE_TOO_MANY_TASKS",
  "ALLOCATION_TEAM_TOO_MANY",
  "SPRINT_DISABLED",
  "SPRINT_ALREADY_ACTIVE",
  "SPRINT_INVALID_STATE",
  "WORKLOG_DAY_NOT_ALLOWED",
  "WORKLOG_STEP",
  "WORKLOG_DAY_LIMIT",
  "WORKLOG_NOT_MEMBER_ON_DAY",
  "WORKLOG_TASK_CLOSED",
];

/** Mã lỗi đã có câu dịch ở `ProjectWork.Errors`: dùng câu dịch thay cho câu (tiếng Anh) của server. */
export function hasWorkErrorKey(code: string): boolean {
  return ERROR_KEYS.includes(code);
}

export function useWorkErrorMessage() {
  const t = useTranslations("ProjectWork.Errors");
  const fallback = useProjectErrorMessage();
  return useCallback(
    (error: unknown) => (isApiError(error) && ERROR_KEYS.includes(error.code) ? t(error.code as ErrorKey) : fallback(error)),
    [t, fallback],
  );
}

/**
 * Tải của người được chọn nếu nhận việc với giá trị đang có trên form (workload bước 3). Chỉ hỏi khi đã chọn người và đợi
 * người dùng ngừng sửa 400 ms. Không chặn lưu: kết quả chỉ để cảnh báo hoặc hỏi xác nhận.
 */
export function useAssignPreview(projectId: string, input: AssignPreviewInput | null) {
  const asked = useDebouncedValue(input, 400);
  return useQuery({
    queryKey: ["projects", "assign-preview", projectId, asked],
    queryFn: () => getAssignPreview(projectId, asked as AssignPreviewInput),
    enabled: asked !== null,
    staleTime: 30_000,
  });
}
