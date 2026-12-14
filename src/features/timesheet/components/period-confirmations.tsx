import { useTranslations } from "next-intl";
import { ChoiceSelect } from "@/components/shared/choice-select";
import { ErrorState, LoadingState } from "@/components/shared/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useCurrentUser } from "@/lib/auth/auth-provider";
import { formatDate, formatDateTime, formatNumber } from "@/lib/format";
import type { usePeriodConfirmations } from "../hooks";
import type { TimesheetDispute } from "../types";

type ConfirmationsQuery = Pick<ReturnType<typeof usePeriodConfirmations>, "data" | "error" | "isError" | "refetch">;

export function PeriodConfirmations({
  query,
  endDate,
  officeId,
  onOfficeChange,
  onReview,
}: {
  query?: ConfirmationsQuery;
  endDate: string;
  officeId: string;
  onOfficeChange: (officeId: string) => void;
  onReview: (dispute: TimesheetDispute) => void;
}) {
  const t = useTranslations("TimesheetPeriods");
  const { user } = useCurrentUser();

  const units = (item: TimesheetDispute) => item.respondedPaidUnits === item.paidUnits
    ? formatNumber(item.paidUnits)
    : `${formatNumber(item.respondedPaidUnits)} → ${formatNumber(item.paidUnits)}`;
  const statusBadge = (item: TimesheetDispute) => (
    <Badge variant={item.handledAt ? "success" : "warning"}>
      {t(item.handledAt ? "confirmations.handled" : "confirmations.waiting")}
    </Badge>
  );

  if (!query) {
    return <p className="text-muted-foreground">{t("confirmations.notYet", { date: formatDate(endDate) })}</p>;
  }
  if (query.isError) return <ErrorState error={query.error} onRetry={() => query.refetch()} />;
  if (!query.data) return <LoadingState />;

  const summary = query.data;
  const manyOffices = summary.offices.length > 1;
  return (
    <section className="space-y-3">
      <p className="tabular-nums">
        {t("confirmations.counts", {
          confirmed: formatNumber(summary.confirmed),
          disputed: formatNumber(summary.disputed),
          employees: formatNumber(summary.employees),
        })}
      </p>
      {summary.changed > 0 && (
        <p className="text-warning tabular-nums">{t("confirmations.changed", { count: summary.changed })}</p>
      )}
      {manyOffices && (
        <ChoiceSelect
          className="w-full sm:w-64"
          value={officeId}
          onChange={onOfficeChange}
          noneLabel={t("confirmations.allOffices", { count: summary.openDisputes })}
          choices={summary.offices.map((office) => ({
            value: office.officeId,
            label: t("confirmations.officeOption", { name: office.officeName, count: office.openDisputes }),
          }))}
          ariaLabel={t("office")}
        />
      )}
      {summary.disputes.length === 0 ? (
        <p className="text-muted-foreground">{t("confirmations.empty")}</p>
      ) : (
        <div className="rounded-lg border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead scope="col">{t("employee")}</TableHead>
                {manyOffices && <TableHead scope="col" className="max-sm:hidden">{t("office")}</TableHead>}
                <TableHead scope="col" className="w-full sm:min-w-48">{t("confirmations.content")}</TableHead>
                <TableHead scope="col" className="text-right max-sm:hidden">{t("confirmations.paidUnits")}</TableHead>
                <TableHead scope="col" className="max-sm:hidden">{t("confirmations.sentAt")}</TableHead>
                <TableHead scope="col" className="max-sm:hidden">{t("status")}</TableHead>
                <TableHead scope="col"><span className="sr-only">{t("confirmations.actions")}</span></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {summary.disputes.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="align-top whitespace-normal sm:whitespace-nowrap">
                    <p className="font-medium">{item.name}</p>
                    <p className="text-xs text-muted-foreground">{item.employeeCode}</p>
                    {/* Điện thoại: các cột còn lại ẩn đi nên ghép vào đây, để nút Xử lý không trôi ra ngoài. */}
                    <div className="mt-1 space-y-1 text-xs text-muted-foreground sm:hidden">
                      {manyOffices && <p>{item.officeName}</p>}
                      <p className="tabular-nums">{t("confirmations.paidUnits")}: {units(item)}</p>
                      {statusBadge(item)}
                    </div>
                  </TableCell>
                  {manyOffices && <TableCell className="align-top max-sm:hidden">{item.officeName ?? "—"}</TableCell>}
                  <TableCell className="align-top whitespace-normal">
                    <p className="wrap-anywhere whitespace-pre-wrap">{item.note}</p>
                    {item.handledNote && (
                      <p className="mt-1 wrap-anywhere whitespace-pre-wrap text-xs text-muted-foreground">
                        {t("confirmations.reply", { name: item.handledByName ?? "—" })}: {item.handledNote}
                      </p>
                    )}
                  </TableCell>
                  <TableCell className="text-right align-top tabular-nums max-sm:hidden">{units(item)}</TableCell>
                  <TableCell className="align-top tabular-nums max-sm:hidden">
                    <time dateTime={item.respondedAt}>{formatDateTime(item.respondedAt)}</time>
                  </TableCell>
                  <TableCell className="align-top max-sm:hidden">{statusBadge(item)}</TableCell>
                  <TableCell className="align-top">
                    {!item.handledAt && item.employeeId !== user?.employeeId && (
                      <Button variant="outline" size="sm" onClick={() => onReview(item)}>
                        {t("confirmations.handle")}
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </section>
  );
}
