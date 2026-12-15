"use client";

import { ReceiptTextIcon, TriangleAlertIcon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { ErrorState, LoadingState } from "@/components/shared/states";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatCurrency, formatNumber } from "@/lib/format";
import { usePayslip } from "../hooks";
import { displayName } from "../names";
import type { PayslipDetail } from "../types";
import { useWarningLabel } from "../use-warning-label";
import { normalizeWarnings } from "../warnings";

type PayslipDetailDialogProps = { month: string; employeeId: string | null; onClose: () => void };

export function PayslipDetailDialog({ month, employeeId, onClose }: PayslipDetailDialogProps) {
  const t = useTranslations("Payroll.drawer");
  const query = usePayslip(month, employeeId);
  const p = query.data;

  return (
    <Dialog open={employeeId !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="flex max-h-[90dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-[min(60rem,calc(100%-2rem))]"
      >
        <DialogHeader className="shrink-0 flex-row items-center gap-3 border-b px-4 py-3 sm:px-6 sm:py-4">
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
            <ReceiptTextIcon className="size-5" aria-hidden />
          </span>
          <div className="min-w-0 space-y-1">
            <DialogTitle className="text-lg leading-snug font-semibold wrap-break-word sm:text-xl">
              {p ? p.fullName : t("title")}
            </DialogTitle>
            <DialogDescription>
              {p && `${t("title")} · ${p.employeeCode} · `}
              <span className="whitespace-nowrap tabular-nums">{month}</span>
            </DialogDescription>
          </div>
          <DialogClose render={<Button variant="ghost" size="icon" className="ml-auto self-start" aria-label={t("close")} />}>
            <XIcon aria-hidden />
          </DialogClose>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6">
          {query.isPending && employeeId ? (
            <LoadingState />
          ) : query.error ? (
            <ErrorState error={query.error} onRetry={() => query.refetch()} />
          ) : p ? (
            <Body p={p} />
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Body({ p }: { p: PayslipDetail }) {
  const t = useTranslations("Payroll.drawer");
  const tGroup = useTranslations("Payroll.drawer.groups");
  const warningLabel = useWarningLabel();
  const warnings = normalizeWarnings(p.warnings);

  const facts: [string, string][] = [
    [t("office"), displayName(p.officeName, p.officeId)],
    [t("standardDays"), formatNumber(p.standardDays)],
    [t("paidDays"), formatNumber(p.paidDays)],
    [t("otNormal"), formatNumber(p.otHoursNormal)],
    [t("otWeeklyOff"), formatNumber(p.otHoursWeeklyOff)],
    [t("otHoliday"), formatNumber(p.otHoursHoliday)],
    [t("dependents"), formatNumber(p.dependents)],
    [t("kpi"), p.kpiCoefficient === null ? "—" : formatNumber(p.kpiCoefficient)],
    [t("baseSalary"), formatCurrency(p.baseSalary)],
    [t("lunch"), formatCurrency(p.lunchAllowance)],
    [t("otherAllowance"), formatCurrency(p.otherAllowance)],
    [t("performance"), formatCurrency(p.performanceSalary)],
    [t("insuranceSalary"), formatCurrency(p.insuranceSalary)],
  ];
  const summary: [string, number][] = [
    [t("gross"), p.gross],
    [t("si"), p.si],
    [t("pit"), p.pit],
    [t("net"), p.net],
  ];
  const breakdown: [string, number][] = [
    [t("blockA"), p.blockA],
    [t("blockB"), p.blockB],
    [t("adjust"), p.adjust],
    [t("taxable"), p.taxableIncome],
    [t("assessable"), p.assessableIncome],
  ];

  return (
    <div className="space-y-5">
      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border sm:grid-cols-4">
        {summary.map(([label, value]) => (
          <div
            key={label}
            className="min-w-0 space-y-1 bg-popover px-3 py-2.5 last:bg-[color-mix(in_oklch,var(--popover),var(--primary)_9%)] last:text-primary sm:px-4 sm:py-3"
          >
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="font-semibold tabular-nums sm:text-lg">{formatCurrency(value)}</dd>
          </div>
        ))}
      </dl>
      {p.nonDeductible && <Badge variant="info">{t("nonDeductible")}</Badge>}

      {warnings.length > 0 && (
        <Alert>
          <TriangleAlertIcon className="text-warning" aria-hidden />
          <AlertDescription>
            <ul className="list-disc space-y-0.5 pl-4">
              {warnings.map((warning, index) => (
                <li key={`${warning.code}-${index}`}>{warningLabel(warning)}</li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,19rem)]">
        <section className="min-w-0 space-y-2">
          <h3 className="text-sm font-semibold">{t("lines")}</h3>
          {p.lines.length === 0 ? (
            <p className="rounded-lg border p-3 text-sm text-muted-foreground">{t("noLines")}</p>
          ) : (
            <ul className="divide-y rounded-lg border">
              {p.lines.map((line, index) => (
                <li key={`${line.code}-${index}`} className="flex items-start justify-between gap-3 p-3">
                  <div className="min-w-0 space-y-1 wrap-break-word">
                    <p className="font-medium">
                      {line.name} <span className="font-mono text-xs font-normal text-muted-foreground">{line.code}</span>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {tGroup.has(line.group as never) ? tGroup(line.group as never) : line.group}
                      {line.baseAmount !== null && ` · ${t("base")} ${formatCurrency(line.baseAmount)}`}
                      {line.rate !== null && ` · ${t("rate")} ${formatNumber(line.rate)}`}
                    </p>
                    {line.explanation && <p className="text-xs text-muted-foreground">{line.explanation}</p>}
                  </div>
                  <span className="shrink-0 text-right font-medium tabular-nums">{formatCurrency(line.amount)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="min-w-0 space-y-5">
          <section className="space-y-2">
            <h3 className="text-sm font-semibold">{t("totals")}</h3>
            <dl className="divide-y rounded-lg border bg-muted/30">
              {breakdown.map(([label, value]) => (
                <div key={label} className="flex justify-between gap-2 px-3 py-2">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="shrink-0 text-right font-medium tabular-nums">{formatCurrency(value)}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="space-y-2">
            <h3 className="text-sm font-semibold">{t("snapshot")}</h3>
            <dl className="grid grid-cols-2 gap-3 rounded-lg border bg-muted/30 p-3">
              {facts.map(([label, value]) => (
                <div key={label} className="min-w-0 wrap-break-word">
                  <dt className="text-xs text-muted-foreground">{label}</dt>
                  <dd className="mt-0.5 font-medium tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      </div>
    </div>
  );
}
