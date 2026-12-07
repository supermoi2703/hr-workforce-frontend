import {
  BadgeCheckIcon,
  BriefcaseBusinessIcon,
  CalendarClockIcon,
  CalendarCheck2Icon,
  CalendarDaysIcon,
  ClipboardCheckIcon,
  ClockPlusIcon,
  FileClockIcon,
  FileSignatureIcon,
  FlaskConicalIcon,
  GaugeIcon,
  HouseIcon,
  KeyRoundIcon,
  LayersIcon,
  ListChecksIcon,
  TriangleAlertIcon,
  MegaphoneIcon,
  NetworkIcon,
  PaletteIcon,
  ReceiptTextIcon,
  ScanFaceIcon,
  ScrollTextIcon,
  ShapesIcon,
  SlidersHorizontalIcon,
  TabletSmartphoneIcon,
  TimerIcon,
  TreePalmIcon,
  UserCogIcon,
  UserRoundXIcon,
  UsersIcon,
  WalletIcon,
  type LucideIcon,
} from "lucide-react";
import type { Messages } from "next-intl";
import type { Access } from "@/lib/auth/types";

/** Key tên mục / nhóm trong messages (Nav.items / Nav.groups / Nav.folders); chữ hiển thị nằm ở messages/<ngôn ngữ>.json. */
export type NavItemId = keyof Messages["Nav"]["items"];
export type NavGroupId = keyof Messages["Nav"]["groups"];
export type NavFolderId = keyof Messages["Nav"]["folders"];

export type NavItem = {
  id: NavItemId;
  href: string;
  icon: LucideIcon;
  /** Ai thấy mục này. Bỏ trống = mọi người đã đăng nhập. Backend vẫn phải tự kiểm tra quyền. */
  access?: Access;
  /** Mã việc trong docs/04 (repo backend), hiện ở trang "Đang phát triển". */
  task?: string;
  badge?: string;
  /** Người phụ trách mục này, khi khác người phụ trách cả nhóm. */
  owner?: Owner;
  /**
   * Mục cha xổ xuống chứa mục này. Các mục cùng `folder` đứng liền nhau trong nhóm. Người dùng chỉ thấy một mục
   * của mục cha thì mục đó hiện thẳng, không xổ xuống.
   */
  folder?: NavFolderId;
};

/** Icon của mục cha xổ xuống; tên nằm ở Nav.folders. */
export const NAV_FOLDER_ICONS: Record<NavFolderId, LucideIcon> = {
  workdays: TimerIcon,
  leaveOvertime: TreePalmIcon,
  kpi: GaugeIcon,
  pay: WalletIcon,
};

type Owner = "cuongvv" | "truongnd" | "quangnn";

export type NavGroup = {
  id: NavGroupId;
  /** Người phụ trách nhóm menu: chỉ người này sửa các mục trong nhóm. */
  owner: Owner;
  items: NavItem[];
  /** Chỉ hiện khi chạy dev (`next dev`). */
  devOnly?: boolean;
  /**
   * Nhóm ít dùng: thu gọn được, mặc định đóng (tự mở khi đang ở trang thuộc nhóm). Nhóm dùng hằng ngày
   * để luôn mở.
   */
  collapsible?: boolean;
};

const HR_ONLY: Access = { roles: ["ADMIN", "HR"] };
const LEAD_ROLES: Access = { roles: ["MANAGER", "HR"] };

/**
 * Menu chính. Mỗi mục trỏ tới một route trong src/app/(dashboard)/.
 * Mục chưa có trang thật sẽ tự hiện trang "Đang phát triển"; khi làm xong chỉ cần tạo page.tsx
 * đúng đường dẫn, không phải sửa gì ở đây (trừ khi đổi tên/quyền).
 * Thêm mục mới: thêm `id` vào Nav.items (hoặc Nav.groups) ở CẢ messages/en.json và messages/vi.json.
 */
export const NAV_GROUPS: NavGroup[] = [
  {
    id: "overview",
    owner: "quangnn",
    items: [
      { id: "home", href: "/", icon: HouseIcon },
      { id: "dashboard", href: "/dashboard", icon: GaugeIcon, task: "3.6" },
      { id: "approvals", href: "/approvals", icon: ClipboardCheckIcon, task: "1.6.2", owner: "cuongvv" },
      { id: "announcements", href: "/announcements", icon: MegaphoneIcon, access: { permissions: ["announcement:read"] }, owner: "cuongvv" },
    ],
  },
  {
    id: "people",
    owner: "cuongvv",
    items: [
      { id: "employees", href: "/employees", icon: UsersIcon, access: { permissions: ["employee:read"] }, task: "1.4" },
      { id: "contracts", href: "/contracts", icon: FileSignatureIcon, access: { permissions: ["contract:read"] }, task: "1.5" },
    ],
  },
  // Công & lương: 4 mục cha xổ xuống; mục nhân viên dùng hằng ngày đứng đầu mỗi mục cha.
  {
    id: "timePay",
    owner: "truongnd",
    items: [
      { id: "attendance", href: "/attendance", icon: TimerIcon, task: "2.2", folder: "workdays" },
      { id: "timesheets", href: "/timesheets", icon: CalendarDaysIcon, task: "2.3", folder: "workdays" },
      { id: "missingOut", href: "/attendance/missing-out", icon: UserRoundXIcon, access: { permissions: ["attendance:manage"] }, task: "2.6", folder: "workdays" },
      { id: "timesheetIncidents", href: "/timesheets/incidents", icon: TriangleAlertIcon, access: { permissions: ["attendance:manage"] }, folder: "workdays" },
      { id: "timesheetPeriods", href: "/timesheets/periods", icon: CalendarCheck2Icon, access: { permissions: ["attendance:manage"] }, task: "2.6", folder: "workdays" },
      { id: "kiosk", href: "/attendance/kiosk", icon: TabletSmartphoneIcon, access: { permissions: ["kiosk:manage"] }, task: "2.10.2", folder: "workdays" },
      { id: "faceProfiles", href: "/attendance/face-profiles", icon: ScanFaceIcon, access: { permissions: ["face:manage"] }, task: "2.10.2", folder: "workdays" },
      { id: "leave", href: "/leave", icon: TreePalmIcon, task: "2.4, 2.5", folder: "leaveOvertime" },
      { id: "overtime", href: "/overtime", icon: ClockPlusIcon, folder: "leaveOvertime" },
      { id: "overtimeManage", href: "/overtime/manage", icon: FileClockIcon, access: { permissions: ["overtime:read"] }, folder: "leaveOvertime" },
      { id: "kpiMine", href: "/kpi/me", icon: GaugeIcon, access: { employeeProfile: true }, folder: "kpi" },
      // PM chấm thành viên dự án, quản lý trực tiếp duyệt: backend xét theo quan hệ. Menu ẩn với vai trò EMPLOYEE
      // (PM, trưởng phòng, trưởng team mang vai trò MANAGER; trưởng phòng nhân sự mang vai trò HR).
      { id: "kpiRatings", href: "/kpi/ratings", icon: ListChecksIcon, access: { ...LEAD_ROLES, employeeProfile: true }, folder: "kpi" },
      { id: "kpiReviews", href: "/kpi/reviews", icon: ClipboardCheckIcon, access: { ...LEAD_ROLES, employeeProfile: true }, folder: "kpi" },
      { id: "kpiManage", href: "/kpi/manage", icon: BadgeCheckIcon, access: { permissions: ["kpi:read"] }, folder: "kpi" },
      { id: "payslips", href: "/payslips", icon: ReceiptTextIcon, task: "2.9", folder: "pay" },
      { id: "payroll", href: "/payroll", icon: WalletIcon, access: HR_ONLY, task: "2.7, 2.8", folder: "pay" },
      { id: "performanceRates", href: "/admin/policies/performance-rates", icon: SlidersHorizontalIcon, access: { permissions: ["payroll:config"] }, folder: "pay" },
    ],
  },
  {
    id: "organization",
    owner: "quangnn",
    items: [
      { id: "organization", href: "/organization", icon: NetworkIcon, task: "1.3" },
      { id: "officeCalendar", href: "/office-calendar", icon: CalendarClockIcon, task: "2.1" },
      { id: "skills", href: "/skills", icon: BadgeCheckIcon, task: "3.9" },
      { id: "projects", href: "/projects", icon: BriefcaseBusinessIcon, task: "3.1, 3.2" },
      { id: "myWork", href: "/my-work", icon: ListChecksIcon, task: "3.11" },
      { id: "allocations", href: "/allocations", icon: LayersIcon, task: "3.4" },
      // Danh mục mẫu việc (giờ, kỹ năng) dùng khi tạo việc: ADMIN, MANAGER (backend README project mục 7.1).
      { id: "workCategories", href: "/work-categories", icon: ShapesIcon, access: { permissions: ["work-category:manage"] } },
    ],
  },
  {
    id: "admin",
    owner: "cuongvv",
    collapsible: true,
    items: [
      { id: "users", href: "/admin/users", icon: UserCogIcon, access: { permissions: ["user:read"] }, task: "1.1" },
      { id: "roles", href: "/admin/roles", icon: KeyRoundIcon, access: { permissions: ["role:read"] }, task: "1.2" },
      { id: "policies", href: "/admin/policies", icon: SlidersHorizontalIcon, access: { permissions: ["policy:read"] }, task: "0.4" },
      { id: "auditLog", href: "/admin/audit-logs", icon: ScrollTextIcon, access: { permissions: ["audit:read"] } },
    ],
  },
  {
    id: "dev",
    owner: "quangnn",
    devOnly: true,
    collapsible: true,
    items: [
      { id: "devUi", href: "/dev/ui", icon: PaletteIcon },
      { id: "devError", href: "/dev/error", icon: FlaskConicalIcon },
    ],
  },
];

const IS_DEV = process.env.NODE_ENV !== "production";

export function getNavGroups(): NavGroup[] {
  return NAV_GROUPS.filter((group) => !group.devOnly || IS_DEV);
}

export type NavMatch = { group: NavGroup; item: NavItem };

/** Tìm mục menu khớp đường dẫn: khớp chính xác, hoặc mục có đường dẫn dài nhất là tiền tố. */
export function findNavMatch(pathname: string): NavMatch | null {
  let best: NavMatch | null = null;
  for (const group of getNavGroups()) {
    for (const item of group.items) {
      const matches =
        item.href === pathname || (item.href !== "/" && pathname.startsWith(`${item.href}/`));
      if (matches && (!best || item.href.length > best.item.href.length)) best = { group, item };
    }
  }
  return best;
}

export type NavMenuEntry =
  | { kind: "item"; item: NavItem }
  | { kind: "folder"; id: NavFolderId; items: NavItem[] };

/**
 * Gom các mục (đã lọc theo quyền) của một nhóm thành mục thường và mục cha xổ xuống. Các mục liền nhau cùng `folder`
 * thành một mục cha; mục cha chỉ còn một mục thì hiện thẳng mục đó.
 */
export function toMenuEntries(items: NavItem[]): NavMenuEntry[] {
  const entries: NavMenuEntry[] = [];
  for (const item of items) {
    const last = entries.at(-1);
    if (item.folder && last?.kind === "folder" && last.id === item.folder) {
      last.items.push(item);
    } else if (item.folder) {
      entries.push({ kind: "folder", id: item.folder, items: [item] });
    } else {
      entries.push({ kind: "item", item });
    }
  }
  return entries.map((entry) =>
    entry.kind === "folder" && entry.items.length === 1 ? { kind: "item", item: entry.items[0] } : entry,
  );
}
