"use client";

import { ChevronDownIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import type { TaskStatus } from "../work-types";
import { StatusDot, TASK_STATUS_TONE } from "./badges";

/**
 * Ô đổi trạng thái việc hiện như chip màu (cùng bộ màu `TASK_STATUS_TONE`), bấm mở danh sách trạng thái có chấm màu.
 * Dùng trong bảng Việc và chi tiết việc thay cho ô chọn xám.
 */
export function StatusSelect({
  value,
  options,
  onChange,
  disabled,
  className,
}: {
  value: TaskStatus;
  options: readonly TaskStatus[];
  onChange: (to: TaskStatus) => void;
  disabled?: boolean;
  className?: string;
}) {
  const t = useTranslations("ProjectWork.status");
  const items = Object.fromEntries(options.map((status) => [status, t(status)]));
  return (
    <Select value={value} onValueChange={(next) => next && next !== value && onChange(next as TaskStatus)} items={items} disabled={disabled}>
      <SelectTrigger
        size="sm"
        aria-label={t(value)}
        className={cn(
          "h-7 w-fit gap-1.5 rounded-full border-transparent px-2.5 text-xs font-medium shadow-none transition-[filter] hover:brightness-95 dark:hover:brightness-125 [&>svg:last-child]:hidden",
          TASK_STATUS_TONE[value].chip,
          className,
        )}
      >
        <StatusDot status={value} className="size-1.5" />
        {t(value)}
        <ChevronDownIcon className="size-3.5 opacity-70" aria-hidden />
      </SelectTrigger>
      <SelectContent>
        {options.map((status) => (
          <SelectItem key={status} value={status}>
            <StatusDot status={status} />
            {t(status)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
