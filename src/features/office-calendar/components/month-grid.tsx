"use client";

import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { monthGrid } from "@/lib/calendar";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { SPECIAL_DAY_KINDS, type SpecialDay, type SpecialDayKind } from "../types";

const WEEKDAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
const DAY_TONES = {
  HOLIDAY: { badge: "destructive", cell: "bg-destructive/5" },
  WORKDAY: { badge: "success", cell: "bg-success/5" },
  EVENT: { badge: "warning", cell: "bg-pending/10" },
} as const;

export function SpecialDayBadge({ kind, name }: { kind: SpecialDayKind; name?: string }) {
  const t = useTranslations("OfficeCalendar");
  const label = t(`kinds.${kind}`);
  return (
    <Badge
      variant={DAY_TONES[kind].badge}
      className={cn("max-w-full", kind === "EVENT" && "bg-pending/25 text-pending-foreground dark:bg-pending dark:text-pending-foreground")}
      title={name ? t("namedKind", { name, kind: label }) : undefined}
    >
      {name && <span className="sr-only">{label} </span>}
      <span className="truncate">{name ?? label}</span>
    </Badge>
  );
}

export function CalendarLegend() {
  const t = useTranslations("OfficeCalendar");
  return (
    <ul className="flex flex-wrap items-center gap-2" aria-label={t("legend")}>
      {SPECIAL_DAY_KINDS.map((kind) => <li key={kind}><SpecialDayBadge kind={kind} /></li>)}
      <li><Badge variant="secondary">{t("weekend")}</Badge></li>
    </ul>
  );
}

type MonthGridProps = {
  month: string;
  today: string;
  days: readonly SpecialDay[];
  selected: string | null;
  onSelect: (day: string) => void;
};

export function MonthGrid({ month, today, days, selected, onSelect }: MonthGridProps) {
  const tWeekday = useTranslations("Timesheet.weekdays");
  const byDate = new Map<string, SpecialDay[]>();
  for (const entry of days) {
    const entries = byDate.get(entry.day);
    if (entries) entries.push(entry);
    else byDate.set(entry.day, [entry]);
  }

  return (
    <div className="overflow-x-auto rounded-xl border bg-card">
      <div className="grid min-w-md grid-cols-7 border-b bg-muted/40 text-center text-xs font-medium text-muted-foreground">
        {WEEKDAYS.map((weekday) => <div key={weekday} className="py-2">{tWeekday(weekday)}</div>)}
      </div>
      <div className="grid min-w-md grid-cols-7">
        {monthGrid(month).flat().map((day, index) => {
          if (!day) return <div key={index} className="min-h-20 border-r border-b bg-muted/20 [&:nth-child(7n)]:border-r-0" />;
          const entries = byDate.get(day) ?? [];
          const tone = entries.length === 1 ? DAY_TONES[entries[0].kind].cell : undefined;
          return (
            <button
              key={day}
              type="button"
              aria-current={day === today ? "date" : undefined}
              aria-pressed={selected === day}
              onClick={() => onSelect(day)}
              className={cn(
                "flex min-h-20 min-w-0 flex-col items-start gap-1 border-r border-b p-1 text-left text-xs hover:bg-accent focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-ring [&:nth-child(7n)]:border-r-0 sm:p-2",
                tone ?? (index % 7 >= 5 ? "bg-muted" : undefined),
                selected === day && "ring-2 ring-primary ring-inset",
              )}
            >
              <time dateTime={day} className={cn(
                "flex size-6 items-center justify-center rounded-full text-sm font-medium",
                day === today && "bg-primary text-primary-foreground",
              )}>
                <span className="sr-only">{formatDate(day)}</span>
                <span aria-hidden>{Number(day.slice(8))}</span>
              </time>
              {entries.map((entry) => <SpecialDayBadge key={entry.id} kind={entry.kind} name={entry.name} />)}
            </button>
          );
        })}
      </div>
    </div>
  );
}
