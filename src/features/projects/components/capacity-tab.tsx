"use client";

import { useTranslations } from "next-intl";
import { TableSkeleton } from "@/components/shared/skeletons";
import { ErrorState } from "@/components/shared/states";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate, todayIsoDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { mondayOf } from "../timeline/timeline-scale";
import { useCapacity } from "../work-hooks";
import { formatMinutes, hoursText, loadTone, type LoadTone } from "../work-rules";
import type { Project } from "../types";
import { PersonChip } from "./badges";

/** Ô bản đồ nhiệt (kiểu Float / Resource Guru): nền theo vùng, ô chưa có việc để nhạt thay vì lặp chữ. */
const CELL: Record<LoadTone, string> = {
  over: "bg-destructive/15 text-destructive font-semibold",
  high: "bg-pending/30 text-warning font-semibold",
  normal: "bg-success/15 text-success font-medium",
  low: "bg-success/5 text-foreground",
  notPlanned: "text-muted-foreground/60",
  off: "bg-[repeating-linear-gradient(135deg,var(--muted)_0_6px,transparent_6px_12px)] text-muted-foreground",
};

const LEGEND: { tone: Exclude<LoadTone, "low">; swatch: string }[] = [
  { tone: "normal", swatch: "bg-success/30" },
  { tone: "high", swatch: "bg-pending/50" },
  { tone: "over", swatch: "bg-destructive/30" },
  { tone: "off", swatch: "bg-[repeating-linear-gradient(135deg,var(--muted-foreground)_0_2px,transparent_2px_5px)] opacity-40" },
  { tone: "notPlanned", swatch: "border border-dashed border-muted-foreground/40" },
];

/**
 * S7: người × tuần. Năng lực = lịch văn phòng − nghỉ đã duyệt; tải = giờ task rải theo ngày đi làm, trên mọi dự án; màu
 * theo vùng (workload bước 3, backend README module project mục 7.2). Ô 0 giờ chỉ hiện "—" (chi tiết khi rê chuột), tuần
 * này có viền màu chính.
 */
export function CapacityTab({ project }: { project: Project }) {
  const t = useTranslations("ProjectWork");
  const tLoad = useTranslations("Workload");
  const capacity = useCapacity(project.id);
  const thisWeek = mondayOf(todayIsoDate());
  if (capacity.isPending) return <TableSkeleton columns={6} rows={6} />;
  if (capacity.isError) return <ErrorState error={capacity.error} onRetry={() => capacity.refetch()} />;

  return (
    <div className="grid gap-3">
      <p className="text-sm text-muted-foreground">{t("capacityHint")}</p>
      <div className="overflow-x-auto rounded-xl border bg-card">
        <Table>
          <TableHeader className="bg-muted/40">
            <TableRow className="hover:bg-transparent">
              <TableHead className="min-w-52">{t("person")}</TableHead>
              {capacity.data.weeks.map((week) => (
                <TableHead key={week} className={cn("min-w-24 text-center", week === thisWeek && "font-semibold text-primary")}>
                  <span className="block text-[11px] font-normal text-muted-foreground">{week === thisWeek ? t("thisWeek") : t("weekOf")}</span>
                  {formatDate(week).slice(0, 5)}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {capacity.data.people.map((row) => (
              <TableRow key={row.person.id} className="hover:bg-transparent">
                <TableCell>
                  <PersonChip person={row.person} />
                  {row.unscheduledMinutes > 0 && (
                    <div className="mt-0.5 pl-8 text-xs text-muted-foreground">
                      {tLoad("unscheduled", { hours: hoursText(row.unscheduledMinutes) })}
                    </div>
                  )}
                </TableCell>
                {row.weeks.map((cell) => {
                  const tone = loadTone(cell);
                  const empty = cell.loadMinutes === 0 && tone !== "off";
                  const detail = [
                    `${formatMinutes(cell.loadMinutes)} / ${formatMinutes(cell.capacityMinutes)}`,
                    cell.flags.includes("NOT_PLANNED") ? t("notPlanned") : null,
                    cell.leaveDays > 0 ? t("leaveDays", { days: cell.leaveDays }) : null,
                  ]
                    .filter(Boolean)
                    .join(" · ");
                  return (
                    <TableCell key={cell.weekStart} className="p-1">
                      <div
                        title={detail}
                        className={cn(
                          "grid h-12 place-content-center rounded-md text-center text-sm tabular-nums",
                          CELL[tone],
                          cell.weekStart === thisWeek && "ring-1 ring-primary/40 ring-inset",
                        )}
                      >
                        {empty ? (
                          <span aria-label={detail}>—</span>
                        ) : tone === "off" ? (
                          <span className="text-xs">{t("offWeek")}</span>
                        ) : (
                          <>
                            <span>{formatMinutes(cell.loadMinutes)}</span>
                            <span className="text-[11px] font-normal opacity-80">
                              {cell.capacityMinutes > 0 ? Math.round((cell.loadMinutes / cell.capacityMinutes) * 100) : 0}%
                              {cell.leaveDays > 0 && ` · ${t("leaveShort", { days: cell.leaveDays })}`}
                            </span>
                          </>
                        )}
                      </div>
                    </TableCell>
                  );
                })}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <ul className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
        {LEGEND.map(({ tone, swatch }) => (
          <li key={tone} className="flex items-center gap-1.5">
            <span className={cn("size-3 rounded-sm", swatch)} aria-hidden />
            {t(`capacityLegend.${tone}`)}
          </li>
        ))}
      </ul>
    </div>
  );
}
