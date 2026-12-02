import {
  ArrowRightLeftIcon,
  BanknoteIcon,
  CalendarClockIcon,
  ClipboardCheckIcon,
  ClockPlusIcon,
  HouseIcon,
  LayersIcon,
  MessageSquareTextIcon,
  TreePalmIcon,
  WalletIcon,
  type LucideIcon,
} from "lucide-react";
import { IconTile } from "@/components/shared/icon-tile";
import { cn } from "@/lib/utils";
import { toneOf } from "../rules";

const TYPE_ICON: Record<string, LucideIcon> = {
  LEAVE: TreePalmIcon,
  LEAVE_CANCEL: TreePalmIcon,
  WFH: HouseIcon,
  WFH_CANCEL: HouseIcon,
  SHIFT_CHANGE: CalendarClockIcon,
  ATTENDANCE_EXPLANATION: MessageSquareTextIcon,
  OVERTIME: ClockPlusIcon,
  ALLOCATION: LayersIcon,
  TRANSFER: ArrowRightLeftIcon,
  SALARY_ADJUSTMENT: BanknoteIcon,
  PAYROLL_APPROVAL: WalletIcon,
};

/** Ô icon của loại đơn, màu theo nhóm chức năng (nghỉ phép xanh lá, lương teal...). Loại lạ dùng icon chung màu xám. */
export function ApprovalTypeTile({ type, className }: { type: string; className?: string }) {
  return <IconTile icon={TYPE_ICON[type] ?? ClipboardCheckIcon} tone={toneOf(type)} className={cn("size-8", className)} />;
}
