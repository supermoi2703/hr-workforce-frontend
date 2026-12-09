import type { WorkloadZone } from "./work-types";

// Kiểu dữ liệu khớp DTO của API dự án (backend: modules/project/README.md mục 5).

export const PROJECT_TYPES = ["TIME_AND_MATERIAL", "FIXED_PRICE", "ODC", "PRODUCT", "TRAINING", "INTERNAL"] as const;
export type ProjectType = (typeof PROJECT_TYPES)[number];

export const PROJECT_STATUSES = ["ACTIVE", "CLOSED"] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export type ProjectRole = "PM" | "MEMBER" | "OBSERVER";

export type UnitRef = { id: string; code: string; name: string };
export type ProjectPerson = {
  id: string;
  employeeCode: string;
  fullName: string;
  /** Link xem ảnh hồ sơ, có hạn ngắn (khoảng 10 phút); null / thiếu = chưa có ảnh, hiện chữ cái đầu. */
  avatarUrl?: string | null;
};

export type ProjectListItem = {
  id: string;
  code: string;
  name: string;
  type: ProjectType;
  billable: boolean;
  ownerDepartment: UnitRef | null;
  office: UnitRef | null;
  pm: ProjectPerson | null;
  startDate: string;
  endDate: string | null;
  status: ProjectStatus;
  /** Bật Backlog và Sprint; tắt là làm liên tục kiểu Kanban. */
  sprintEnabled: boolean;
  /** Số người chưa rời dự án. */
  memberCount: number;
  /** Vai trò của người đang đăng nhập; null nếu không tham gia. */
  myRole: ProjectRole | null;
  /** Tiến độ việc (đếm như tab Tổng quan); null = người xem không được xem số liệu việc của dự án. */
  taskSummary: ProjectTaskSummary | null;
};

/** Việc tính tiến độ (bỏ việc đã huỷ và việc chung), số đã xong, số còn mở đã quá hạn. */
export type ProjectTaskSummary = { total: number; done: number; overdue: number };

/** Backend quyết định; frontend hiện nút theo đây, không tự suy quyền. Dự án đã đóng: mọi quyền sửa là false. */
export type ProjectPermissions = {
  editDetails: boolean;
  manageSettings: boolean;
  manageObservers: boolean;
  close: boolean;
  viewTaskContent: boolean;
  viewAllocation: boolean;
  manageMembers: boolean;
  createTask: boolean;
  editAnyTask: boolean;
  manageSprint: boolean;
  logWork: boolean;
};

export type Project = ProjectListItem & {
  /** null nếu chưa có, hoặc người xem không được xem nội dung dự án (`can.viewTaskContent`). */
  description: string | null;
  closedOn: string | null;
  can: ProjectPermissions;
  version: number;
};

export type ProjectMember = {
  employee: ProjectPerson;
  role: ProjectRole;
  /** Phút mỗi tuần ở dự án này, trung bình 4 tuần tới (tính từ task); null với người quan sát hoặc khi không được xem. */
  projectMinutesPerWeek: number | null;
  /** Vùng tải chung của người đó 4 tuần tới; null cùng điều kiện trên. */
  zone: WorkloadZone | null;
  fromDate: string;
  toDate: string | null;
  /** Kỹ năng đang dùng, mức cao trước; null khi người xem không điều phối dự án (backend chỉ gửi cho EDIT_ANY_TASK). */
  skills?: MemberSkill[] | null;
};

/** Một kỹ năng của thành viên: mức hiệu lực 1–5, `confirmed` = false là mức tự khai. */
export type MemberSkill = { skillId: string; name: string; level: number; confirmed: boolean };

export type ProjectCreateScope = { allDepartments: boolean; departmentIds: string[] };

/** Tình trạng theo ngày để lọc danh sách, khớp nhãn trên thẻ / bảng (`deadlineState`); backend `ProjectStage`. */
export const PROJECT_STAGES = ["RUNNING", "NOT_STARTED", "ENDING_SOON", "OVERDUE", "CLOSED"] as const;
export type ProjectStage = (typeof PROJECT_STAGES)[number];

export type ProjectFilters = {
  q?: string;
  stage?: ProjectStage;
  /** Chỉ dùng trong code (ô chọn dự án nguồn), không có trên URL. */
  status?: ProjectStatus;
  type?: ProjectType;
  departmentId?: string;
  officeId?: string;
  /** true = chỉ dự án mình đang hoặc sắp tham gia. */
  mine?: boolean;
};

export type CreateProjectInput = {
  code: string;
  name: string;
  description: string | null;
  type: ProjectType;
  billable: boolean;
  ownerDepartmentId: string;
  officeId: string;
  pmEmployeeId: string;
  startDate: string;
  endDate: string | null;
  sprintEnabled: boolean;
};

export type UpdateProjectInput = {
  name: string;
  description: string | null;
  startDate: string;
  endDate: string | null;
  version: number;
};

export type ProjectSettingsInput = {
  type: ProjectType;
  billable: boolean;
  ownerDepartmentId: string;
  officeId: string;
  version: number;
};

/** Một dòng của GET /api/org-chart/members, chỉ phần màn hình dự án cần. */
export type EmployeeOption = ProjectPerson & { position: UnitRef | null; department: UnitRef | null };
