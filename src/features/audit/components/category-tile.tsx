import { ClipboardCheckIcon, KeyRoundIcon, LogInIcon, Settings2Icon, ShieldIcon, type LucideIcon } from "lucide-react";
import { IconTile } from "@/components/shared/icon-tile";
import { cn } from "@/lib/utils";
import { categoryTone } from "../categories";

const CATEGORY_ICON: Record<string, LucideIcon> = {
  AUTHENTICATION: LogInIcon,
  ACCOUNT: KeyRoundIcon,
  ADMINISTRATION: Settings2Icon,
  WORKFLOW: ClipboardCheckIcon,
};

/** Ô icon của nhóm hành động trên dòng nhật ký (đăng nhập, tài khoản, quản trị, quy trình). */
export function CategoryTile({ category, className }: { category: string; className?: string }) {
  return <IconTile icon={CATEGORY_ICON[category] ?? ShieldIcon} tone={categoryTone(category)} className={cn("size-8", className)} />;
}
