"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { ChoiceSelect } from "@/components/shared/choice-select";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, ErrorState, LoadingState } from "@/components/shared/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { monthParam } from "@/lib/calendar";
import { formatDateTime, formatNumber, todayIsoDate } from "@/lib/format";
import { useTimesheetPeriods } from "../hooks";
import { PeriodDialog, type PeriodTab } from "./period-dialog";

/** Kỳ và tab đang mở nằm trên URL: từ đơn làm thêm giờ bấm quay lại, hay mở từ thông báo, đều về đúng kỳ đó. */
function openPeriod(month: string | null, tab?: PeriodTab) {
  const url = new URL(window.location.href);
  if (month) url.searchParams.set("month", month);
  else url.searchParams.delete("month");
  if (tab) url.searchParams.set("tab", tab);
  else url.searchParams.delete("tab");
  window.history.replaceState(null, "", url);
}

export function PeriodsPage() {
  const t = useTranslations("TimesheetPeriods");
  const thisYear = Number(todayIsoDate().slice(0, 4));
  const params = useSearchParams();
  const selected = monthParam(params.get("month") ?? undefined);
  const [pickedYear, setPickedYear] = useState(thisYear);
  const year = selected ? Number(selected.slice(0, 4)) : pickedYear;
  const periods = useTimesheetPeriods(year);
  const years = Array.from({ length: 5 }, (_, i) => thisYear + 1 - i);
  if (!years.includes(year)) years.push(year);
  const yearChoices = years.map((value) => ({ value: String(value), label: String(value) }));
  const row = periods.data?.find((period) => period.month === selected);

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={
          <div className="w-28">
            <ChoiceSelect
              value={String(year)}
              onChange={(value) => {
                if (value) {
                  setPickedYear(Number(value));
                  openPeriod(null);
                }
              }}
              choices={yearChoices}
              ariaLabel={t("year")}
            />
          </div>
        }
      />

      {periods.isPending ? (
        <LoadingState />
      ) : periods.isError ? (
        <ErrorState error={periods.error} onRetry={() => periods.refetch()} />
      ) : periods.data.length === 0 ? (
        <EmptyState title={t("empty")} />
      ) : (
        <div className="rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("month")}</TableHead>
              <TableHead>{t("status")}</TableHead>
              <TableHead className="text-right">{t("blockers")}</TableHead>
              <TableHead>{t("lockedAt")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {periods.data.map((period) => (
              <TableRow
                key={period.month}
                className="cursor-pointer"
                data-state={period.month === selected ? "selected" : undefined}
                onClick={(event) => {
                  if (event.target instanceof Element && event.target.closest("button")) return;
                  if (window.getSelection()?.toString()) return;
                  event.currentTarget.querySelector("button")?.focus();
                  openPeriod(period.month);
                }}
              >
                <TableCell>
                  <Button
                    type="button"
                    variant="link"
                    size="sm"
                    className="px-0 text-foreground tabular-nums"
                    aria-haspopup="dialog"
                    onClick={() => openPeriod(period.month)}
                  >
                    {period.month}
                  </Button>
                </TableCell>
                <TableCell>
                  <Badge variant={period.status === "OPEN" ? "outline" : "success"}>{t(`statuses.${period.status}`)}</Badge>
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {period.status === "OPEN" ? formatNumber(period.blockerCount) : "—"}
                </TableCell>
                <TableCell className="tabular-nums">
                  {formatDateTime(period.lockedAt)}
                  {period.lockedByName && <span className="ml-1 text-xs text-muted-foreground">{period.lockedByName}</span>}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        </div>
      )}
      {row && (
        <PeriodDialog
          key={row.month}
          row={row}
          tab={params.get("tab")}
          onTabChange={(tab) => openPeriod(row.month, tab)}
          onClose={() => {
            setPickedYear(year);
            openPeriod(null);
          }}
        />
      )}
    </div>
  );
}
