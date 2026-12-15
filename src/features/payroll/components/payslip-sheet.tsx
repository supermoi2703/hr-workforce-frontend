"use client";

import { useMemo, useState } from "react";
import { DownloadIcon, TriangleAlertIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ChoiceSelect } from "@/components/shared/choice-select";
import { createDataTableColumns, DataTable, useDataTableState } from "@/components/shared/data-table/data-table";
import { EmptyState } from "@/components/shared/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useCurrentUser } from "@/lib/auth/auth-provider";
import { formatCurrency, formatNumber } from "@/lib/format";
import { saveFile } from "@/lib/download";
import { useExportSheet, usePayrollErrorMessage, usePayrollOffices, useSheet } from "../hooks";
import { useWarningLabel } from "../use-warning-label";
import { canExportSheet, normalizeWarnings, WARNING_CODES } from "../warnings";
import { displayName } from "../names";
import type { PayrollPeriodStatus, PayslipRow } from "../types";
import { PayslipDetailDialog } from "./payslip-detail-dialog";

type PayslipSheetProps = { month: string; status: PayrollPeriodStatus; employees: number; initialWarningType?: string };

/** Bảng lương của kỳ có phân trang, bộ lọc cảnh báo và chi tiết phiếu mở từ tên nhân viên. */
export function PayslipSheet({ month, status, employees, initialWarningType }: PayslipSheetProps) {
  const t = useTranslations("Payroll.sheet");
  const warningLabel = useWarningLabel();
  const errorMessage = usePayrollErrorMessage();
  const exporter = useExportSheet(month);
  const { hasPermission, hasRole } = useCurrentUser();
  const canFilterOffices = hasPermission("payroll:read") && (hasRole("HR_COMPANY") || hasRole("ADMIN"));
  const offices = usePayrollOffices(canFilterOffices);
  const [officeChoice, setOfficeChoice] = useState("");
  const officeId = canFilterOffices ? officeChoice : "";
  const [warningType, setWarningType] = useState(initialWarningType ?? "");
  const [hasWarning, setHasWarning] = useState(false);
  const [keyword, setKeyword] = useState("");
  const q = useDebouncedValue(keyword.trim());
  const [selected, setSelected] = useState<string | null>(null);
  const tableState = useDataTableState();

  // Đổi bộ lọc thì về trang đầu.
  const filterKey = `${officeId}|${hasWarning}|${q}|${warningType}`;
  const [prevFilterKey, setPrevFilterKey] = useState(filterKey);
  if (prevFilterKey !== filterKey) {
    setPrevFilterKey(filterKey);
    if (tableState.pagination.pageIndex !== 0) {
      tableState.bind.onPaginationChange({ ...tableState.pagination, pageIndex: 0 });
    }
  }

  const filters = {
    officeId: officeId || undefined,
    hasWarning: hasWarning || undefined,
    q: q || undefined,
    warningType: warningType || undefined,
  };
  const sheet = useSheet(month, { ...tableState.pageParams, ...filters });
  const tableQuery = {
    data: sheet.data?.payslips,
    error: sheet.error,
    isPending: sheet.isPending,
    isFetching: sheet.isFetching,
    refetch: sheet.refetch,
  };
  const totals = sheet.data?.totals;
  const filtered = Object.values(filters).some((value) => value !== undefined);
  const exportable = canExportSheet(status, employees);

  async function doExport() {
    try {
      const file = await exporter.mutateAsync(filters);
      saveFile(file.blob, file.filename ?? `payroll-${month}.xlsx`);
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }

  const columns = useMemo(() => {
    const col = createDataTableColumns<PayslipRow>();
    const money = (value: number) => <span className="block text-right tabular-nums">{formatCurrency(value)}</span>;
    return col.columns([
      col.accessor("employeeCode", {
        header: t("code"),
        cell: (c) => <span className="font-mono text-xs tabular-nums">{c.getValue()}</span>,
      }),
      col.accessor("fullName", {
        header: t("name"),
        cell: (c) => (
          <span className="flex items-center gap-2">
            <button
              type="button"
              aria-haspopup="dialog"
              aria-label={`${t("view")}: ${c.getValue()}`}
              className="min-w-0 cursor-pointer truncate rounded-sm text-left font-medium text-primary underline decoration-primary/35 underline-offset-3 hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              onClick={() => setSelected(c.row.original.employeeId)}
            >
              {c.getValue()}
            </button>
            {c.row.original.nonDeductible && <Badge variant="info">{t("nonDeductible")}</Badge>}
          </span>
        ),
      }),
      col.accessor("officeId", {
        header: t("office"),
        cell: (c) => <span className="text-muted-foreground">{displayName(c.row.original.officeName, c.getValue())}</span>,
      }),
      col.display({
        id: "days",
        header: t("days"),
        cell: (c) => (
          <span className="tabular-nums">
            {formatNumber(c.row.original.w)} / {formatNumber(c.row.original.n)}
          </span>
        ),
      }),
      col.accessor("blockA", { header: t("blockA"), cell: (c) => money(c.getValue()) }),
      col.accessor("blockB", { header: t("blockB"), cell: (c) => money(c.getValue()) }),
      col.accessor("adjust", { header: t("adjust"), cell: (c) => money(c.getValue()) }),
      col.accessor("gross", { header: t("gross"), cell: (c) => money(c.getValue()) }),
      col.accessor("si", { header: t("si"), cell: (c) => money(c.getValue()) }),
      col.accessor("pit", { header: t("pit"), cell: (c) => money(c.getValue()) }),
      col.accessor("net", { header: t("net"), cell: (c) => <strong className="block text-right tabular-nums">{formatCurrency(c.getValue())}</strong> }),
      col.display({
        id: "warnings",
        header: () => <span className="sr-only">{t("warning")}</span>,
        cell: (c) => {
          const warnings = normalizeWarnings(c.row.original.warnings);
          if (warnings.length === 0) return null;
          return (
            <Tooltip>
              <TooltipTrigger render={<span className="inline-flex text-warning" aria-label={t("warning")} />}>
                <TriangleAlertIcon className="size-4" />
              </TooltipTrigger>
              <TooltipContent>
                <ul className="space-y-0.5">
                  {warnings.map((warning, index) => (
                    <li key={`${warning.code}-${index}`}>{warningLabel(warning)}</li>
                  ))}
                </ul>
              </TooltipContent>
            </Tooltip>
          );
        },
      }),
    ]);
  }, [t, warningLabel]);

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h2 className="font-heading text-lg font-semibold">{t("title")}</h2>
        <div className="flex flex-col items-end gap-1">
          <Button variant="outline" onClick={doExport} disabled={!exportable || exporter.isPending}>
            <DownloadIcon /> {t("export")}
          </Button>
          <p className="text-xs text-muted-foreground">{exportable ? t("exportNotice") : t("exportLocked")}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Input
          className="w-full sm:w-64"
          type="search"
          value={keyword}
          placeholder={t("search")}
          aria-label={t("search")}
          onChange={(e) => setKeyword(e.target.value)}
        />
        {canFilterOffices && (
          offices.isError && !offices.data ? (
            <Button variant="outline" size="sm" disabled={offices.isFetching} onClick={() => offices.refetch()}>
              {t("retryOffices")}
            </Button>
          ) : (
            <ChoiceSelect
              className="w-full sm:w-48"
              value={officeId}
              onChange={setOfficeChoice}
              noneLabel={t("allOffices")}
              ariaLabel={t("office")}
              disabled={!offices.data?.length}
              choices={(offices.data ?? []).map(({ id, name }) => ({ value: id, label: name }))}
            />
          )
        )}
        <Label className="gap-2 font-normal">
          <Checkbox checked={hasWarning} onCheckedChange={(checked) => setHasWarning(checked === true)} />
          {t("onlyWarnings")}
        </Label>
        <ChoiceSelect
          className="w-full sm:w-56"
          value={warningType}
          onChange={setWarningType}
          noneLabel={t("allWarningTypes")}
          ariaLabel={t("warningType")}
          choices={WARNING_CODES.map((code) => ({ value: code, label: warningLabel({ code }) }))}
        />
      </div>

      <DataTable
        columns={columns}
        query={tableQuery}
        {...tableState.bind}
        sorting={undefined}
        onSortingChange={undefined}
        getRowId={(row) => row.employeeId}
        empty={
          <EmptyState
            title={filtered ? t("emptyFiltered") : status === "OPEN" ? t("emptyOpen") : status === "LOCKED" ? t("emptyNotCalculated") : t("empty")}
          />
        }
      />

      {totals && (
        <dl className="grid gap-3 rounded-lg border bg-muted/40 p-4 text-sm sm:grid-cols-5">
          <Total label={filtered ? t("totalsFiltered") : t("totals")} value={t("lines", { count: totals.lines })} />
          <Total label={t("gross")} value={formatCurrency(totals.gross)} />
          <Total label={t("si")} value={formatCurrency(totals.si)} />
          <Total label={t("pit")} value={formatCurrency(totals.pit)} />
          <Total label={t("net")} value={formatCurrency(totals.net)} />
        </dl>
      )}

      <PayslipDetailDialog month={month} employeeId={selected} onClose={() => setSelected(null)} />
    </section>
  );
}

function Total({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-semibold tabular-nums">{value}</dd>
    </div>
  );
}
