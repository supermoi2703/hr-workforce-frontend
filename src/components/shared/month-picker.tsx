"use client";

import { useState } from "react";
import { CalendarIcon, ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { todayIsoDate } from "@/lib/format";
import { cn } from "@/lib/utils";

type MonthPickerProps = {
  id?: string;
  /** "yyyy-MM"; "" = chưa chọn (hiện placeholder). */
  value: string;
  onChange: (value: string) => void;
  /** Tháng nhỏ nhất / lớn nhất chọn được, dạng "yyyy-MM". */
  min?: string;
  max?: string;
  placeholder?: string;
  invalid?: boolean;
  disabled?: boolean;
  "aria-label"?: string;
  className?: string;
};

/** Tách "yyyy-MM" thành năm và tháng (1–12); sai dạng thì null. */
export function parseMonth(value: string | null | undefined): { year: number; month: number } | null {
  const match = /^(\d{4})-(\d{2})$/.exec(value ?? "");
  if (!match) return null;
  const month = Number(match[2]);
  return month >= 1 && month <= 12 ? { year: Number(match[1]), month } : null;
}

export function monthValue(year: number, month: number): string {
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}`;
}

/**
 * Ô chọn tháng thay cho `<input type="month">`: ô có sẵn của trình duyệt hiện tên tháng theo ngôn ngữ của trình duyệt
 * (vd "December 2026" khi app đang tiếng Việt). Bấm mở bảng năm (< >) và 12 tháng; giá trị vẫn là chuỗi "yyyy-MM".
 */
export function MonthPicker({ id, value, onChange, min, max, placeholder, invalid, disabled, className, ...rest }: MonthPickerProps) {
  const t = useTranslations("MonthPicker");
  const format = useFormatter();
  const english = useLocale().startsWith("en");
  const selected = parseMonth(value);
  const today = parseMonth(todayIsoDate().slice(0, 7))!;
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState(selected?.year ?? today.year);

  const date = (y: number, m: number) => new Date(Date.UTC(y, m - 1, 1));
  const label = (y: number, m: number) =>
    english ? format.dateTime(date(y, m), { month: "short", year: "numeric", timeZone: "UTC" }) : t("value", { month: m, year: y });
  const shortLabel = (m: number) => (english ? format.dateTime(date(2000, m), { month: "short", timeZone: "UTC" }) : t("monthShort", { month: m }));
  const outside = (m: number) => {
    const candidate = monthValue(year, m);
    return (min !== undefined && candidate < min) || (max !== undefined && candidate > max);
  };

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setYear(selected?.year ?? today.year);
      }}
    >
      <PopoverTrigger
        id={id}
        disabled={disabled}
        render={
          <Button
            variant="outline"
            aria-label={rest["aria-label"]}
            aria-invalid={invalid || undefined}
            className={cn("w-full justify-start gap-2 font-normal tabular-nums", !selected && "text-muted-foreground", className)}
          />
        }
      >
        <CalendarIcon className="text-muted-foreground" aria-hidden />
        {selected ? label(selected.year, selected.month) : (placeholder ?? t("placeholder"))}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64">
        <div className="flex items-center justify-between">
          <Button variant="ghost" size="icon-sm" aria-label={t("previousYear")} onClick={() => setYear(year - 1)}>
            <ChevronLeftIcon />
          </Button>
          <span className="text-sm font-semibold tabular-nums">{year}</span>
          <Button variant="ghost" size="icon-sm" aria-label={t("nextYear")} onClick={() => setYear(year + 1)}>
            <ChevronRightIcon />
          </Button>
        </div>
        <div className="grid grid-cols-3 gap-1">
          {Array.from({ length: 12 }, (_, index) => index + 1).map((m) => {
            const isSelected = selected?.year === year && selected.month === m;
            const isToday = today.year === year && today.month === m;
            return (
              <Button
                key={m}
                variant={isSelected ? "default" : "ghost"}
                size="sm"
                disabled={outside(m)}
                aria-pressed={isSelected}
                aria-label={label(year, m)}
                className={cn("font-normal", isToday && !isSelected && "text-primary ring-1 ring-primary/40")}
                onClick={() => {
                  onChange(monthValue(year, m));
                  setOpen(false);
                }}
              >
                {shortLabel(m)}
              </Button>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}
