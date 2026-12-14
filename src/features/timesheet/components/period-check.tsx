import Link from "next/link";
import { useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useAttendanceOffices } from "../hooks";
import type { LockCheck } from "../types";
import { MissingOutDecisions } from "./missing-out-decisions";

const warningKeys = ["pendingExplanations", "pendingLeaveRequests", "absentUnexplained", "employeesWithoutRows"] as const;

/** Trước khi chốt: mục chặn chia theo việc phải làm, HR quyết công ngay trong bảng; cảnh báo chỉ để biết. */
export function PeriodCheck({ check, showDecisions = true }: { check: LockCheck; showDecisions?: boolean }) {
  const t = useTranslations("TimesheetPeriods");
  const { blockers, blockerTotal, month, warnings } = check;
  const company = check.scope === "COMPANY";
  const offices = useAttendanceOffices(company && blockers.some((item) => item.officeId != null));
  const officeNames = new Map(offices.data?.map((office) => [office.id, office.name]));
  const officeName = company ? (id: string | null) => officeNames.get(id ?? "") ?? "—" : undefined;
  const overtime = blockers.filter((item) => item.reason === "PENDING_OVERTIME");
  const more = blockerTotal - blockers.length;
  // Danh sách bị cắt thì đếm theo văn phòng sẽ thiếu, nên không hiện.
  const byOffice = company && more === 0
    ? (offices.data ?? [])
      .map((office) => ({ name: office.name, count: blockers.filter((item) => item.officeId === office.id).length }))
      .filter((office) => office.count > 0)
    : [];
  const activeWarnings = warningKeys.filter((key) => warnings[key] > 0);

  return (
    <div className="space-y-5">
      {(blockerTotal === 0 || byOffice.length > 1 || activeWarnings.length > 0) && (
        <div className="space-y-1">
          {blockerTotal === 0 && <p>{t(company ? "noBlockers" : "offices.clearFooter")}</p>}
          {byOffice.length > 1 && (
            <p className="tabular-nums">
              {t("requiresAction")}: {byOffice.map((office) => `${office.name} ${formatNumber(office.count)}`).join(" · ")}
            </p>
          )}
          {activeWarnings.length > 0 && (
            <p className="text-muted-foreground tabular-nums">
              {t("warningsTitle")}: {activeWarnings.map((key) => `${t(`warnings.${key}`)} ${formatNumber(warnings[key])}`).join(" · ")}
            </p>
          )}
        </div>
      )}

      {overtime.length > 0 && (
        <section>
          <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2">
            <h3 className="font-medium tabular-nums">{t("pendingOvertimeCount", { count: overtime.length })}</h3>
            <Link href={`/overtime/manage?month=${month}`} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "bg-card")}>
              {t("goOvertime")}
            </Link>
          </div>
          <div className="rounded-lg border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead scope="col" className="pl-4">{t("employee")}</TableHead>
                  {officeName && <TableHead scope="col">{t("office")}</TableHead>}
                  <TableHead scope="col">{t("date")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {overtime.map((item, index) => (
                  <TableRow key={`${item.employeeId}-${item.date}-${index}`}>
                    <TableCell className="pl-4">
                      <p className="font-medium">{item.name ?? "—"}</p>
                      {item.employeeCode && <p className="text-xs text-muted-foreground">{item.employeeCode}</p>}
                    </TableCell>
                    {officeName && <TableCell>{officeName(item.officeId)}</TableCell>}
                    <TableCell className="tabular-nums">{formatDate(item.date)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </section>
      )}

      {showDecisions && <MissingOutDecisions month={month} officeName={officeName} />}
      {more > 0 && <p className="text-xs text-muted-foreground tabular-nums">{t("blockersMore", { count: more })}</p>}
    </div>
  );
}
