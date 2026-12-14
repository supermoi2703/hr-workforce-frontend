import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDateTime } from "@/lib/format";
import type { PeriodOffice } from "../types";

const blockerKeys = ["missingOut", "pendingOvertime", "openDisputes"] as const;

function officeBlockers(office: PeriodOffice, t: ReturnType<typeof useTranslations<"TimesheetPeriods.offices">>) {
  return blockerKeys.filter((key) => office[key] > 0)
    .map((key) => t(`blockers.${key}`, { count: office[key] })).join(", ");
}

export function PeriodOffices({ offices, onCloseOffice, onReopenOffice }: {
  offices: PeriodOffice[];
  onCloseOffice: (office: PeriodOffice) => void;
  onReopenOffice: (office: PeriodOffice) => void;
}) {
  const t = useTranslations("TimesheetPeriods");
  const tOffice = useTranslations("TimesheetPeriods.offices");
  if (offices.length === 0) return <p className="text-muted-foreground">{tOffice("empty")}</p>;

  return (
    <div className="rounded-lg border bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead scope="col" className="pl-4">{t("office")}</TableHead>
            <TableHead scope="col" className="max-sm:hidden">{tOffice("workRemaining")}</TableHead>
            <TableHead scope="col" className="max-sm:hidden">{t("status")}</TableHead>
            <TableHead scope="col"><span className="sr-only">{t("confirmations.actions")}</span></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {offices.map((office) => {
            const closed = office.status === "CLOSED";
            const blockers = officeBlockers(office, tOffice) || tOffice("none");
            const status = <OfficeStatus office={office} />;
            return (
              <TableRow key={office.officeId}>
                <TableCell className="pl-4 align-top whitespace-normal">
                  <p className="font-medium">{office.officeName}</p>
                  <p className="text-xs text-muted-foreground tabular-nums">{tOffice("employees", { count: office.employees })}</p>
                  <div className="mt-1 space-y-1 text-xs sm:hidden">
                    <p className="text-muted-foreground tabular-nums">{blockers}</p>
                    {status}
                  </div>
                </TableCell>
                <TableCell className="align-top whitespace-normal tabular-nums max-sm:hidden">{blockers}</TableCell>
                <TableCell className="align-top whitespace-normal max-sm:hidden">{status}</TableCell>
                <TableCell className="pr-4 text-right align-top">
                  <div className="flex flex-col items-end gap-2 sm:flex-row sm:justify-end">
                    {!closed && (
                      <Button variant="outline" size="sm" disabled={!office.canClose} onClick={() => onCloseOffice(office)}>
                        {tOffice("close")}
                      </Button>
                    )}
                    {office.canReopen && (
                      <Button variant="outline" size="sm" onClick={() => onReopenOffice(office)}>
                        {tOffice("reopen")}
                      </Button>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

function OfficeStatus({ office }: { office: PeriodOffice }) {
  const t = useTranslations("TimesheetPeriods.offices");
  return (
    <div className="space-y-1">
      <Badge variant={office.status === "CLOSED" ? "success" : "warning"}>{t(`statuses.${office.status}`)}</Badge>
      {office.closedAt && (
        <p className="text-xs text-muted-foreground tabular-nums">
          <time dateTime={office.closedAt}>{formatDateTime(office.closedAt)}</time>
          {office.closedByName && ` · ${office.closedByName}`}
        </p>
      )}
      {office.reopenReason && (
        <div className="text-xs text-muted-foreground">
          <p className="wrap-anywhere">{t("reopenHistory", { reason: office.reopenReason })}</p>
          <p className="tabular-nums">
            {office.reopenedByName}
            {office.reopenedAt && (
              <>{office.reopenedByName && " · "}<time dateTime={office.reopenedAt}>{formatDateTime(office.reopenedAt)}</time></>
            )}
          </p>
        </div>
      )}
    </div>
  );
}

export function PeriodOfficeFooter({ office, onCloseOffice }: {
  office: PeriodOffice;
  onCloseOffice: (office: PeriodOffice) => void;
}) {
  const t = useTranslations("TimesheetPeriods.offices");
  const blockers = officeBlockers(office, t);
  const closed = office.status === "CLOSED";
  return (
    <>
      <div className="min-w-0 space-y-1">
        {closed ? (
          <p className="text-sm tabular-nums">
            {t("closedFooter", { details: [formatDateTime(office.closedAt), office.closedByName].filter(Boolean).join(" · ") })}
          </p>
        ) : blockers ? (
          <p role="alert" className="text-sm font-medium text-destructive tabular-nums">{t("blockedFooter", { blockers })}</p>
        ) : (
          <p className="text-sm">{t("clearFooter")}</p>
        )}
        {office.reopenReason && <p className="wrap-anywhere text-sm">{t("reopenedFooter", { reason: office.reopenReason })}</p>}
      </div>
      {!closed && (
        <Button className="ml-auto" disabled={!office.canClose || !!blockers} onClick={() => onCloseOffice(office)}>
          {t("closeOffice")}
        </Button>
      )}
    </>
  );
}
