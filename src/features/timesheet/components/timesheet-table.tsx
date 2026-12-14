"use client";

import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate, formatNumber, formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { hhmm, weekdayIndex } from "../calendar";
import { awaitingHrDecision } from "../explanation";
import type { EmployeeTimesheet } from "../types";
import { DayStatusBadge } from "./status-badge";

const WEEKDAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;

/**
 * Bảng công dạng danh sách để đối chiếu từng ngày: mỗi dòng một ngày đã tới, tổng cuối bảng (công, lần muộn / sớm,
 * ngày nghỉ có đơn, vắng, thiếu giờ ra). Ngày tương lai không hiện.
 */
export function TimesheetTable({ sheet, today, compact, onSelect }: {
  sheet: EmployeeTimesheet;
  today: string;
  /** Khung hẹp, chỉ xem một tháng: bỏ cột giờ phải có mặt và năm, để cột trạng thái và số công không bị khuất. */
  compact?: boolean;
  onSelect: (day: string) => void;
}) {
  const t = useTranslations("Timesheet");
  const days = sheet.days.filter((day) => day.workDate <= today);
  const s = sheet.summary;

  return (
    <div className="rounded-xl border bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("table.date")}</TableHead>
            {!compact && <TableHead>{t("table.hours")}</TableHead>}
            <TableHead>{t("table.in")}</TableHead>
            <TableHead>{t("table.out")}</TableHead>
            <TableHead className="text-right">{t("table.late")}</TableHead>
            <TableHead className="text-right">{t("table.early")}</TableHead>
            <TableHead>{t("table.status")}</TableHead>
            <TableHead className="text-right">{t("table.paidUnits")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {days.map((day) => {
            const working = day.dayType === "WORKING_DAY";
            return (
              <TableRow key={day.workDate} className={cn("cursor-pointer", !working && "text-muted-foreground")} onClick={() => onSelect(day.workDate)}>
                <TableCell className="tabular-nums">
                  {compact ? formatDate(day.workDate).slice(0, 5) : formatDate(day.workDate)}
                  <span className="ml-2 text-xs text-muted-foreground">{t(`weekdays.${WEEKDAYS[weekdayIndex(day.workDate)]}`)}</span>
                </TableCell>
                {!compact && <TableCell className="tabular-nums">{working ? `${hhmm(day.scheduledStart)} – ${hhmm(day.scheduledEnd)}` : "—"}</TableCell>}
                <TableCell className="tabular-nums">{formatTime(day.firstIn)}</TableCell>
                <TableCell className="tabular-nums">{formatTime(day.lastOut)}</TableCell>
                <TableCell className={cn("text-right tabular-nums", day.lateMinutes > 0 && "text-warning")}>{day.lateMinutes || "—"}</TableCell>
                <TableCell className={cn("text-right tabular-nums", day.earlyMinutes > 0 && "text-warning")}>{day.earlyMinutes || "—"}</TableCell>
                <TableCell>
                  <span className="inline-flex flex-wrap items-center gap-1">
                    <DayStatusBadge status={day.status} />
                    {day.source === "HR_ADJUST" && <Badge variant="outline">{t("source.HR_ADJUST")}</Badge>}
                    {day.leavePart && day.leavePart !== "FULL_DAY" && (
                      <span className="text-xs text-info">{t(`leavePart.${day.leavePart}`)}</span>
                    )}
                    {day.remotePart && <span className="text-xs text-info">{t(`remotePart.${day.remotePart}`)}</span>}
                    {day.outsideOffice && <Badge variant="warning">{t("outsideOffice")}</Badge>}
                  </span>
                </TableCell>
                <TableCell className="text-right tabular-nums">{awaitingHrDecision(day) ? (
                    <Badge variant="warning">{t("day.awaitingHr")}</Badge>
                  ) : working || day.dayType === "HOLIDAY" ? (
                    formatNumber(day.paidUnits)
                  ) : (
                    "—"
                  )}</TableCell>
              </TableRow>
            );
          })}
        </TableBody>
        <TableFooter>
          <TableRow>
            <TableCell colSpan={compact ? 7 : 8}>
              <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
                <span>{t("summary.paidUnits", { value: formatNumber(s.paidUnits) })}</span>
                <span>{t("summary.late", { count: s.lateCount, minutes: s.lateMinutes })}</span>
                <span>{t("summary.early", { count: s.earlyCount, minutes: s.earlyMinutes })}</span>
                <span>{t("summary.leave", { value: formatNumber(s.leaveDays) })}</span>
                <span>{t("summary.remote", { value: formatNumber(s.remoteDays) })}</span>
                <span>{t("summary.absent", { count: s.absentCount })}</span>
                <span>{t("summary.missingOut", { count: s.missingOutCount })}</span>
                {s.outsideOfficeCount > 0 && <span className="text-warning">{t("summary.outsideOffice", { count: s.outsideOfficeCount })}</span>}
              </div>
            </TableCell>
          </TableRow>
        </TableFooter>
      </Table>
    </div>
  );
}
