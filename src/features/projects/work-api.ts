import { http, toPageQuery } from "@/lib/api/http-client";
import type { PageParams, PageResponse } from "@/lib/api/types";
import type {
  AllocationInput,
  AssignPreview,
  AssignPreviewInput,
  AllocationPeople,
  AllocationRequest,
  AllocationRequestStatus,
  Availability,
  Candidate,
  Capacity,
  Comment,
  Metrics,
  MyWork,
  OrgTeam,
  Overview,
  PersonAllocations,
  ProjectTimeline,
  Risk,
  SkillOption,
  Sprint,
  SprintCapacity,
  SprintInput,
  AssigneeSuggestions,
  SuggestionParams,
  Task,
  TaskAttachment,
  TaskAttachmentList,
  TaskBaselineInput,
  TaskCard,
  TaskEvent,
  TaskInput,
  TeamLoad,
  TeamLoadFilter,
  TaskStatus,
  WorkCategory,
  WorkCategoryInput,
  Worklog,
  WorklogInput,
} from "./work-types";

const enc = encodeURIComponent;

// ===== Phân bổ có duyệt (3.4): vào dự án bằng đề xuất, ra bằng kết thúc sớm

export type CandidateQuery = {
  sourceTeamId: string | null;
  sourceProjectId: string | null;
  /** Có from thì mỗi người kèm tải tính từ task trong [from, to]. */
  from: string | null;
  to: string | null;
};

export const getCandidates = (projectId: string, query: CandidateQuery) =>
  http.get<Candidate[]>(`/api/projects/${enc(projectId)}/member-candidates`, {
    query: {
      sourceTeamId: query.sourceTeamId ?? undefined,
      sourceProjectId: query.sourceProjectId ?? undefined,
      from: query.from ?? undefined,
      to: query.to ?? undefined,
    },
  });
/** Tải của một người nếu nhận việc với giá trị đang có trên form; không chặn (workload bước 3). */
export const getAssignPreview = (projectId: string, body: AssignPreviewInput) =>
  http.post<AssignPreview>(`/api/projects/${enc(projectId)}/tasks/assign-preview`, body);
export const proposeAllocation = (projectId: string, body: AllocationInput) =>
  http.post<AllocationRequest[]>(`/api/projects/${enc(projectId)}/allocation-requests`, body);
export const getAllocationRequests = (projectId: string, status?: AllocationRequestStatus) =>
  http.get<AllocationRequest[]>(`/api/projects/${enc(projectId)}/allocation-requests`, { query: { status } });
export const getAvailability = (projectId: string, employeeId: string, from: string, to: string | null) =>
  http.get<Availability>(`/api/projects/${enc(projectId)}/allocation-availability`, {
    query: { employeeId, from, to: to ?? undefined },
  });
/** lastDay null = rời ngay: hôm nay không còn ở dự án, việc đang mở về Chưa giao. */
export const endAllocation = (projectId: string, employeeId: string, lastDay: string | null) =>
  http.post<void>(`/api/projects/${enc(projectId)}/members/${enc(employeeId)}/end`, { lastDay });
export const getOrgTeams = () => http.get<OrgTeam[]>("/api/teams");

/** Lịch phân bổ của một người trên mọi dự án; không có from / to thì backend lấy 180 ngày tới. */
export const getPersonAllocations = (employeeId: string, from?: string, to?: string) =>
  http.get<PersonAllocations>("/api/allocations", { query: { employeeId, from, to } });
/** Lịch tải cả nhóm: người mình xem được lịch, lọc theo đơn vị / tên, nặng nhất trước (tối đa 100). */
export const getTeamLoad = (filter: TeamLoadFilter) => http.get<TeamLoad>("/api/allocations/team", { query: filter });
/** Gantt của dự án; không có from / to thì backend lấy 10 tuần từ thứ Hai tuần trước. */
export const getProjectTimeline = (projectId: string, from?: string, to?: string) =>
  http.get<ProjectTimeline>(`/api/projects/${enc(projectId)}/timeline`, { query: { from, to } });
/** Người mình mở được lịch (không gồm mình); `reach` cho biết kiểu ô chọn người. */
export const getAllocationPeople = (keyword?: string) =>
  http.get<AllocationPeople>("/api/allocations/people", { query: { keyword: keyword || undefined } });
export const setSprintMode = (projectId: string, enabled: boolean) =>
  http.put<void>(`/api/projects/${enc(projectId)}/sprint-mode`, { enabled });

export const getOverview = (projectId: string) => http.get<Overview>(`/api/projects/${enc(projectId)}/overview`);
export const getRisks = (projectId: string) => http.get<Risk[]>(`/api/projects/${enc(projectId)}/risks`);
export const getCapacity = (projectId: string) => http.get<Capacity>(`/api/projects/${enc(projectId)}/capacity`);
export const getMetrics = (projectId: string) => http.get<Metrics>(`/api/projects/${enc(projectId)}/metrics`);

// ===== Việc

export const getTasks = (projectId: string, params: PageParams, filter: { status?: TaskStatus; assigneeId?: string; q?: string }) =>
  http.get<PageResponse<TaskCard>>(`/api/projects/${enc(projectId)}/tasks`, { query: { ...toPageQuery(params), ...filter } });
export const getBoard = (projectId: string, filter: { sprintId?: string; assigneeId?: string }) =>
  http.get<TaskCard[]>(`/api/projects/${enc(projectId)}/board`, { query: filter });
export const createTask = (projectId: string, body: TaskInput) => http.post<Task>(`/api/projects/${enc(projectId)}/tasks`, body);
export const getTask = (key: string) => http.get<Task>(`/api/tasks/by-key/${enc(key)}`);
export const updateTask = (id: string, body: TaskInput) => http.put<Task>(`/api/tasks/${enc(id)}`, body);
export const updateTaskBaseline = (id: string, body: TaskBaselineInput) =>
  http.put<Task>(`/api/tasks/${enc(id)}/baseline`, body);
export const transitionTask = (id: string, to: TaskStatus, version: number) =>
  http.post<Task>(`/api/tasks/${enc(id)}/transitions`, { to, version });
export const assignTask = (id: string, assigneeId: string | null, version: number) =>
  http.post<Task>(`/api/tasks/${enc(id)}/assign`, { assigneeId, version });
export const moveTaskToSprint = (id: string, sprintId: string | null, version: number) =>
  http.post<Task>(`/api/tasks/${enc(id)}/sprint`, { sprintId, version });
export const deleteTask = (id: string) => http.delete<void>(`/api/tasks/${enc(id)}`);
export const getComments = (id: string) => http.get<Comment[]>(`/api/tasks/${enc(id)}/comments`);
export const addComment = (id: string, body: string) => http.post<Comment>(`/api/tasks/${enc(id)}/comments`, { body });
export const addLink = (id: string, targetKey: string, direction: "BLOCKS" | "BLOCKED_BY") =>
  http.post<void>(`/api/tasks/${enc(id)}/links`, { targetKey, direction });
export const removeLink = (id: string, linkId: string) => http.delete<void>(`/api/tasks/${enc(id)}/links/${enc(linkId)}`);
export const getEvents = (id: string) => http.get<TaskEvent[]>(`/api/tasks/${enc(id)}/events`);

export const getTaskAttachments = (id: string, signal?: AbortSignal) =>
  http.get<TaskAttachmentList>(`/api/tasks/${enc(id)}/attachments`, { signal });
export const addTaskAttachment = (id: string, fileId: string) =>
  http.post<TaskAttachment>(`/api/tasks/${enc(id)}/attachments`, { fileId });
export const deleteTaskAttachment = (id: string, attachmentId: string) =>
  http.delete<void>(`/api/tasks/${enc(id)}/attachments/${enc(attachmentId)}`);
/** "id:3,id:2" cho query skills của gợi ý người; rỗng thì không gửi. */
export function skillsQuery(skills: SuggestionParams["skills"]): string | undefined {
  return skills && skills.length > 0 ? skills.map((skill) => `${skill.skillId}:${skill.minLevel}`).join(",") : undefined;
}

export const getSuggestions = (id: string, params: SuggestionParams = {}) =>
  http.get<AssigneeSuggestions>(`/api/tasks/${enc(id)}/assignee-suggestions`, {
    query: {
      scope: params.scope,
      officeId: params.officeId ?? undefined,
      outsideLimit: params.outsideLimit,
      skills: skillsQuery(params.skills),
      from: params.from ?? undefined,
      to: params.to ?? undefined,
    },
  });
export const getMyWork = () => http.get<MyWork>("/api/my-work");
export const getSkillOptions = () => http.get<SkillOption[]>("/api/skills");
export const getWorkCategories = () => http.get<WorkCategory[]>("/api/work-categories");

// ===== Danh mục nhóm công việc (work-category:manage: ADMIN, MANAGER)
export const getWorkCategoryCatalog = () =>
  http.get<WorkCategory[]>("/api/work-categories", { query: { includeInactive: true } });
export const createWorkCategory = (body: WorkCategoryInput) => http.post<WorkCategory>("/api/work-categories", body);
export const updateWorkCategory = (id: string, body: WorkCategoryInput) =>
  http.put<WorkCategory>(`/api/work-categories/${enc(id)}`, body);
export const setWorkCategoryActive = (id: string, active: boolean) =>
  http.post<WorkCategory>(`/api/work-categories/${enc(id)}/${active ? "activate" : "deactivate"}`);
export const deleteWorkCategory = (id: string) => http.delete<void>(`/api/work-categories/${enc(id)}`);

// ===== Giờ

export const getWorklogs = (taskId: string) => http.get<Worklog[]>(`/api/tasks/${enc(taskId)}/worklogs`);
export const addWorklog = (taskId: string, body: WorklogInput) => http.post<Worklog>(`/api/tasks/${enc(taskId)}/worklogs`, body);
export const deleteWorklog = (id: string) => http.delete<void>(`/api/worklogs/${enc(id)}`);

// ===== Sprint

export const getSprints = (projectId: string) => http.get<Sprint[]>(`/api/projects/${enc(projectId)}/sprints`);
export const createSprint = (projectId: string, body: SprintInput) => http.post<Sprint>(`/api/projects/${enc(projectId)}/sprints`, body);
export const startSprint = (id: string) => http.post<Sprint>(`/api/sprints/${enc(id)}/start`);
export const closeSprint = (id: string) => http.post<Sprint>(`/api/sprints/${enc(id)}/close`);
export const getSprintCapacity = (id: string) => http.get<SprintCapacity[]>(`/api/sprints/${enc(id)}/capacity`);
