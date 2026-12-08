// Khớp DashboardDtos của backend (module dashboard). Quy ước: số null = "chưa có dữ liệu" (nguồn của module khác chưa có),
// khác với 0. Ngày dạng yyyy-MM-dd, tháng dạng yyyy-MM.

export type DashboardBlock = "ME" | "TEAM" | "HR" | "RESOURCES";

export type UnitRef = { id: string; code: string; name: string };

export type PersonRef = {
  id: string;
  employeeCode: string;
  fullName: string;
  department: UnitRef | null;
  office: UnitRef | null;
  /** Link xem ảnh hồ sơ, có hạn ngắn (khoảng 10 phút); null / thiếu = chưa có ảnh, hiện chữ cái đầu. */
  avatarUrl?: string | null;
};

// ===== Nguồn lực =====

export type ResourceSummary = {
  people: number;
  plannedPercent: number;
  actualPercent: number | null;
  billablePercent: number;
  benchCount: number;
  /** Người vùng đỏ (README module project mục 7.2) */
  overloadedCount: number;
  /** Người vùng vàng: 100–125% năng lực, cần thỏa thuận (làm nhanh hơn hoặc OT); không tính vào quá tải */
  needsAgreementCount: number;
};

export type WeekPoint = { weekStart: string; plannedPercent: number; benchCount: number };

export type DepartmentLoad = {
  department: UnitRef | null;
  people: number;
  plannedPercent: number;
  actualPercent: number | null;
  /** Cùng thứ tự với `ResourceDashboard.weeks`; null = tuần không có ngày làm việc. */
  weeks: (number | null)[];
};

export type UtilizationBucket = "0" | "1-50" | "51-80" | "81-100" | "over-100";

export type Bucket = { key: UtilizationBucket; count: number };

/** unscheduledMinutes: giờ việc chưa lên lịch (không có hạn, không trong sprint): chưa hẳn là rảnh. */
export type BenchPerson = { person: PersonRef; skills: string[]; unscheduledMinutes: number };

/** Vùng tải tính từ task (workload bước 3): xanh ≤ 100%, vàng ≤ 125%, đỏ trên nữa / ngày > 12 giờ / tháng vượt > 40 giờ. */
export type WorkloadZone = "GREEN" | "YELLOW" | "RED";
export type ZoneReason = "WEEK_OVER_CAPACITY" | "NO_CAPACITY" | "DAY_OVER_MAX" | "MONTH_OVERTIME";

export type LoadWeek = { weekStart: string; capacityMinutes: number; loadMinutes: number; percent: number | null; zone: WorkloadZone };

/** Người vùng đỏ. */
export type OverloadedPerson = {
  person: PersonRef;
  /** % của tuần nặng nhất */
  maxDailyPercent: number;
  /** Ngày đầu tiên quá 12 giờ, không có thì thứ Hai của tuần đầu tiên không xanh. */
  firstOverDay: string | null;
  reasons: ZoneReason[];
  overWeeks: LoadWeek[];
};

/** Một dự án trong khoảng xem; `fte` = tổng thời gian quy ra người làm toàn thời gian. */
export type ProjectLoad = { projectId: string; code: string; name: string; billable: boolean; people: number; fte: number };

export type ResourceDashboard = {
  from: string;
  to: string;
  /** Kỳ của tỷ lệ sử dụng thực tế: 4 tuần trọn trước tuần này, không theo from–to. */
  actualFrom: string;
  actualTo: string;
  limitPercent: number;
  summary: ResourceSummary;
  weeks: string[];
  trend: WeekPoint[];
  departments: DepartmentLoad[];
  distribution: Bucket[];
  bench: BenchPerson[];
  overloaded: OverloadedPerson[];
  projects: ProjectLoad[];
};

export type PersonUtilization = {
  person: PersonRef;
  plannedPercent: number;
  actualPercent: number | null;
  billablePercent: number;
  /** % của tuần nặng nhất */
  maxDailyPercent: number;
  bench: boolean;
  zone: WorkloadZone;
};

// ===== Đội =====

export type LeavePart = "FULL_DAY" | "MORNING" | "AFTERNOON";

export type AwayDay = { date: string; kind: "LEAVE" | "REMOTE"; part: LeavePart };

export type AwayPerson = { person: PersonRef; days: AwayDay[] };

/** Đi muộn của đội từ `from` (ngày 1 tháng này) tới hôm nay. */
export type TeamLateness = { from: string; ratePercent: number; lateCount: number; latePeople: number };

export type TeamDashboard = {
  people: number;
  pendingApprovals: number;
  weekStart: string;
  awayThisWeek: AwayPerson[];
  plannedPercent: number;
  members: PersonUtilization[];
  /** null = trong tháng chưa có ngày đi làm nào trên bảng công. */
  lateness: TeamLateness | null;
};

// ===== HR =====

export type MonthPoint = { month: string; hires: number; terminations: number; headcount: number };

export type DepartmentCount = { department: UnitRef | null; headcount: number };

export type ExpiringContract = { person: PersonRef; contractNumber: string; type: string; endDate: string };

export type ContractsExpiring = {
  within30Days: number;
  within60Days: number;
  items: ExpiringContract[];
  weeks: { weekStart: string; count: number }[];
};

/**
 * Chấm công hôm nay tính tới `asOf`. `expected = present + remote + notCheckedIn`; `late` nằm trong số đã chấm;
 * `onLeave` (nghỉ cả ngày có đơn, nghỉ dài hạn) không tính vào `expected`.
 */
export type AttendanceToday = {
  asOf: string;
  expected: number;
  present: number;
  remote: number;
  late: number;
  onLeave: number;
  notCheckedIn: number;
};

/** Một phần của cơ cấu: `key` là mã nhóm (dịch ở FE) hoặc id văn phòng (kèm `label`). */
export type Slice = { key: string; label: string | null; count: number };

export type MissingOutPending = { thisMonth: number; previousMonth: number };

export type HrDashboard = {
  headcount: number;
  onboarding: number;
  hires12Months: number;
  terminations12Months: number;
  turnoverPercent: number;
  months: MonthPoint[];
  departments: DepartmentCount[];
  /** null = không có quyền xem hợp đồng. */
  contracts: ContractsExpiring | null;
  /** null = hôm nay không ai phải làm. */
  attendanceToday: AttendanceToday | null;
  /** Ngày thiếu giờ ra chờ HR quyết (từ đầu tháng trước); null = không có quyền quyết. */
  missingOut: MissingOutPending | null;
  payroll: { month: string; amount: number }[] | null;
  byEmploymentType: Slice[];
  byTenure: Slice[];
  byLevel: Slice[];
  byOffice: Slice[];
};

// ===== Của tôi =====

export type MyProject = { projectId: string; code: string; name: string | null; role: "PM" | "MEMBER"; percent: number };

/** Tải của tôi một tuần: tuần đã qua có `actualPercent`, từ tuần này có `plannedPercent`. */
export type MyWeek = { weekStart: string; plannedPercent: number | null; actualPercent: number | null };

export type MyDashboard = {
  pendingRequests: number;
  /** null = tài khoản chưa gắn hồ sơ nhân viên. */
  leave: {
    year: number;
    annualDays: number;
    /** Đã được cộng tới nay (cộng dần theo tháng). */
    accrued: number;
    used: number;
    /** Đang giữ cho đơn nghỉ chờ duyệt. */
    held: number;
    available: number;
  } | null;
  projects: MyProject[];
  allocatedPercent: number;
  today: { status: string; firstIn: string | null; lastOut: string | null; lateMinutes: number } | null;
  payslip: { month: string; netAmount: number } | null;
  /** 4 tuần đã qua rồi 8 tuần từ tuần này; rỗng khi không có hồ sơ. */
  weeks: MyWeek[];
};

// ===== Bộ lọc (trên URL) =====

export const RANGE_WEEKS = [4, 8, 12, 26] as const;
export type RangeWeeks = (typeof RANGE_WEEKS)[number];

export const DASHBOARD_TABS = ["overview", "resources", "hr", "team", "me"] as const;
export type DashboardTab = (typeof DASHBOARD_TABS)[number];

export type DashboardFilters = {
  /** Tab đang mở; undefined = tab mặc định theo quyền. */
  tab?: DashboardTab;
  officeId?: string;
  departmentId?: string;
  /** Số tuần tính từ thứ Hai tuần này (khối Nguồn lực). */
  weeks: RangeWeeks;
};
