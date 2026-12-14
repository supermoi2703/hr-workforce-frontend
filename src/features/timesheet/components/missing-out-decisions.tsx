import { useState } from "react";
import { useTranslations } from "next-intl";
import { ErrorState, LoadingState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useCurrentUser } from "@/lib/auth/auth-provider";
import { formatDate, formatTime } from "@/lib/format";
import { monthRange } from "../calendar";
import { usePendingDecisions } from "../hooks";
import type { PendingDecisionDay } from "../types";
import { DecideMissingOutDialog } from "./decide-missing-out-dialog";

const keyOf = (row: PendingDecisionDay) => `${row.employeeId}|${row.workDate}`;

/** Các ngày thiếu giờ ra đang chặn chốt kỳ; quyết công từng ngày hoặc nhiều ngày ngay tại đây, không rời kỳ công. */
export function MissingOutDecisions({ month, officeName }: {
  month: string;
  /** Có khi người xem thấy nhiều văn phòng: hiện thêm cột Văn phòng. */
  officeName?: (officeId: string | null) => string;
}) {
  const t = useTranslations("TimesheetPeriods");
  const tRow = useTranslations("MissingOut");
  const { user } = useCurrentUser();
  const { from, to } = monthRange(month);
  const pending = usePendingDecisions(from, to);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [deciding, setDeciding] = useState<PendingDecisionDay[] | null>(null);

  if (pending.isPending) return <LoadingState />;
  if (pending.isError) return <ErrorState error={pending.error} onRetry={() => pending.refetch()} />;

  const rows = pending.data;
  if (rows.length === 0 && !deciding) return null;
  // Không ai tự quyết công cho mình (server cũng chặn), nên dòng của chính HR không chọn được.
  const decidable = rows.filter((row) => row.employeeId !== user?.employeeId);
  const chosen = decidable.filter((row) => selected.has(keyOf(row)));

  function toggle(row: PendingDecisionDay, checked: boolean) {
    const next = new Set(selected);
    if (checked) next.add(keyOf(row));
    else next.delete(keyOf(row));
    setSelected(next);
  }

  const late = (row: PendingDecisionDay) => (row.lateMinutes > 0 ? t("lateMinutes", { count: row.lateMinutes }) : null);

  return (
    <section>
      {/* Thanh này dính trên cùng khi cuộn để chọn xong ở dòng nào cũng bấm được ngay. */}
      <div className="sticky -top-4 z-10 flex min-h-12 flex-wrap items-center justify-between gap-x-4 gap-y-2 bg-background py-2">
        <h3 className="font-medium tabular-nums">{t("missingOutCount", { count: rows.length })}</h3>
        <Button size="sm" disabled={chosen.length === 0} onClick={() => setDeciding(chosen)}>
          {chosen.length > 0 ? t("decideSelected", { count: chosen.length }) : t("decideNone")}
        </Button>
      </div>
      <div className="rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead scope="col" className="w-10 pl-4">
                <Checkbox
                  aria-label={t("selectAll")}
                  disabled={decidable.length === 0}
                  checked={decidable.length > 0 && chosen.length === decidable.length}
                  onCheckedChange={(checked) => setSelected(new Set(checked ? decidable.map(keyOf) : []))}
                />
              </TableHead>
              <TableHead scope="col">{t("employee")}</TableHead>
              {officeName && <TableHead scope="col" className="max-sm:hidden">{t("office")}</TableHead>}
              <TableHead scope="col">{t("date")}</TableHead>
              <TableHead scope="col" className="max-sm:hidden">{tRow("in")}</TableHead>
              <TableHead scope="col"><span className="sr-only">{t("confirmations.actions")}</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => {
              const own = row.employeeId === user?.employeeId;
              const checkIn = [formatTime(row.firstIn), late(row), row.outsideOffice ? tRow("outsideOffice") : null].filter(Boolean).join(" · ");
              return (
                <TableRow key={keyOf(row)} data-state={selected.has(keyOf(row)) ? "selected" : undefined}>
                  <TableCell className="pl-4">
                    {!own && (
                      <Checkbox
                        aria-label={t("selectDay", { name: row.fullName ?? "—", date: formatDate(row.workDate) })}
                        checked={selected.has(keyOf(row))}
                        onCheckedChange={(checked) => toggle(row, checked)}
                      />
                    )}
                  </TableCell>
                  <TableCell className="whitespace-normal">
                    <p className="font-medium">{row.fullName ?? "—"}</p>
                    {row.employeeCode && <p className="text-xs text-muted-foreground">{row.employeeCode}</p>}
                    <div className="text-xs text-muted-foreground tabular-nums sm:hidden">
                      {officeName && <p>{officeName(row.officeId)}</p>}
                      <p>{tRow("in")}: {checkIn}</p>
                    </div>
                  </TableCell>
                  {officeName && <TableCell className="max-sm:hidden">{officeName(row.officeId)}</TableCell>}
                  <TableCell className="tabular-nums">{formatDate(row.workDate)}</TableCell>
                  <TableCell className="tabular-nums max-sm:hidden">{checkIn}</TableCell>
                  <TableCell className="pr-4 text-right">
                    {own ? (
                      <span className="text-xs whitespace-normal text-muted-foreground">{t("ownDay")}</span>
                    ) : (
                      <Button variant="outline" size="sm" onClick={() => setDeciding([row])}>{t("decide")}</Button>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
      {deciding && <DecideMissingOutDialog rows={deciding} onClose={() => setDeciding(null)} />}
    </section>
  );
}
