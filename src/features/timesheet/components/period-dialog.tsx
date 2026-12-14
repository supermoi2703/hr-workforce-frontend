import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ErrorState, LoadingState } from "@/components/shared/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatDate, formatDateTime, formatNumber, todayIsoDate } from "@/lib/format";
import { canLockPeriod } from "../explanation";
import { useHandleDispute, useLateChanges, useLockCheck, useLockPeriod, usePeriodConfirmations, usePeriodOffices, useTimesheetErrorMessage } from "../hooks";
import type { LockResult, PeriodOffice, PeriodRow, TimesheetDispute } from "../types";
import { DisputeReview } from "./dispute-review";
import { PeriodCheck } from "./period-check";
import { PeriodConfirmations } from "./period-confirmations";
import { PeriodOfficeActionDialog } from "./period-office-action-dialog";
import { PeriodOfficeFooter, PeriodOffices } from "./period-offices";

export type PeriodTab = "offices" | "confirmations" | "check" | "lateChanges";
const tabLabels = {
  offices: "office",
  confirmations: "confirmations.title",
  check: "checkTitle",
  lateChanges: "lateChanges",
} as const;

type PeriodDialogProps = {
  row: PeriodRow;
  /** Tab nằm trên URL, nên từ màn khác bấm quay lại vẫn về đúng chỗ. */
  tab: string | null;
  onTabChange: (tab: PeriodTab) => void;
  onClose: () => void;
};

export function PeriodDialog(props: PeriodDialogProps) {
  if (props.row.endDate >= todayIsoDate()) return <PeriodDialogContent {...props} />;
  return <PeriodDialogAfterMonth {...props} />;
}

function PeriodDialogAfterMonth(props: PeriodDialogProps) {
  const [officeId, setOfficeId] = useState("");
  const confirmations = usePeriodConfirmations(props.row.month, officeId || undefined);
  return <PeriodDialogContent {...props} confirmations={confirmations} officeId={officeId} onOfficeChange={setOfficeId} />;
}

function PeriodDialogContent({
  row,
  tab,
  onTabChange,
  onClose,
  confirmations,
  officeId = "",
  onOfficeChange = () => {},
}: PeriodDialogProps & {
  confirmations?: ReturnType<typeof usePeriodConfirmations>;
  officeId?: string;
  onOfficeChange?: (officeId: string) => void;
}) {
  const t = useTranslations("TimesheetPeriods");
  const tCommon = useTranslations("Common");
  const errorMessage = useTimesheetErrorMessage();
  const [result, setResult] = useState<LockResult | null>(null);
  const status = result?.status ?? row.status;
  const open = status === "OPEN";
  const check = useLockCheck(row.month);
  const officeManagement = open && confirmations !== undefined;
  const offices = usePeriodOffices(row.month, officeManagement);
  const lock = useLockPeriod();
  const reply = useHandleDispute();
  const [confirming, setConfirming] = useState(false);
  const [dispute, setDispute] = useState<TimesheetDispute | null>(null);
  const [officeAction, setOfficeAction] = useState<{ kind: "close" | "reopen"; office: PeriodOffice } | null>(null);
  const confirmationTab = useRef<HTMLButtonElement>(null);
  const restoreTabFocus = useRef(false);

  const officeRows = officeManagement ? offices.data : undefined;
  const companyScope = check.data?.scope === "COMPANY";
  const manyOffices = (officeRows?.length ?? 0) > 1;
  const officeScope = check.data?.scope === "OFFICE" && !manyOffices;
  const ownOffice = officeScope ? officeRows?.[0] : undefined;
  const showDecisions = !officeScope || !officeManagement || (!offices.isError && !!ownOffice && ownOffice.status !== "CLOSED");
  const showOffices = officeManagement && (companyScope || manyOffices);
  const detailTab = open ? "check" : "lateChanges";
  const defaultTab = showOffices ? "offices" : open && confirmations ? "confirmations" : detailTab;
  const tabOrder: PeriodTab[] = showOffices ? ["offices", "confirmations", "check"]
    : open ? ["confirmations", "check"] : ["lateChanges", "confirmations"];
  const currentTab = tabOrder.find((value) => value === tab) ?? defaultTab;
  const pendingDisputes = confirmations?.data?.openDisputes ?? 0;
  const pendingOffices = officeRows?.filter((office) => office.status !== "CLOSED").length;
  const blockerCount = check.data?.blockerTotal ?? row.blockerCount;
  const unclosedOffices = check.data?.unclosedOffices;
  const lockable = officeManagement && check.data?.scope === "COMPANY" && !check.isError && unclosedOffices?.length === 0 && canLockPeriod({
    status,
    canLock: check.data.canLock,
    blockerCount: check.data.blockerTotal,
  });
  const lockedAt = row.lockedAt ?? result?.lockedAt;
  const actionOffice = officeAction
    ? (!offices.isError && officeRows?.find((office) => office.officeId === officeAction.office.officeId))
      || { ...officeAction.office, canClose: false, canReopen: false }
    : null;
  const officeQueryState = offices.isError ? (
    <div className="flex flex-wrap items-center gap-2">
      <p role="alert" className="text-sm text-destructive">{errorMessage(offices.error)}</p>
      <Button variant="outline" size="sm" onClick={() => offices.refetch()}>{tCommon("retry")}</Button>
    </div>
  ) : !officeRows ? <LoadingState className="py-0" /> : null;

  useEffect(() => {
    if (!dispute && restoreTabFocus.current) {
      confirmationTab.current?.focus();
      restoreTabFocus.current = false;
    }
  }, [dispute]);

  function returnToConfirmations() {
    restoreTabFocus.current = true;
    onTabChange("confirmations");
    setDispute(null);
  }

  async function sendReply(note: string) {
    if (!dispute || reply.isPending) return;
    try {
      await reply.mutateAsync({ id: dispute.id, note });
      toast.success(t("confirmations.sent"));
      returnToConfirmations();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }

  async function doLock() {
    if (!lockable || lock.isPending) return;
    try {
      const done = await lock.mutateAsync(row.month);
      setResult(done);
      onTabChange("lateChanges");
      setConfirming(false);
      toast.success(done.alreadyLocked ? t("alreadyLocked") : t("locked", { month: row.month }));
    } catch (error) {
      setConfirming(false);
      toast.error(errorMessage(error));
    }
  }

  function confirmOfficeClose(office: PeriodOffice) {
    if (office.canClose && office.status !== "CLOSED") setOfficeAction({ kind: "close", office });
  }

  return (
    <Dialog
      open
      onOpenChange={(next, details) => {
        if (next) return;
        if (reply.isPending || lock.isPending || (officeManagement && officeAction)) details.cancel();
        else onClose();
      }}
    >
      <DialogContent
        className="flex max-h-[90dvh] flex-col gap-0 overflow-hidden bg-card p-0 sm:h-[min(48rem,90dvh)] sm:max-w-[min(64rem,calc(100%-2rem))] max-sm:h-dvh max-sm:max-h-dvh max-sm:max-w-full max-sm:rounded-none"
        showCloseButton={!reply.isPending}
      >
        {dispute ? (
          <DisputeReview
            month={row.month}
            dispute={dispute}
            isSending={reply.isPending}
            officeClosed={officeRows?.some((office) => office.officeId === dispute.officeId && office.status === "CLOSED")}
            onBack={returnToConfirmations}
            onReply={sendReply}
          />
        ) : (
          <>
            <DialogHeader className="shrink-0 gap-2 px-4 pt-3 pb-2 pr-12 sm:px-6 sm:pr-12">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <DialogTitle className="text-lg leading-snug font-semibold tabular-nums">
                  {t("detailTitle", { month: row.month.slice(5), year: row.month.slice(0, 4) })}
                </DialogTitle>
                <Badge variant={open ? "outline" : "success"}>{t(`statuses.${status}`)}</Badge>
              </div>
              <DialogDescription className="space-y-1 text-xs" render={<div />}>
                <p className="tabular-nums">{formatDate(row.startDate)} – {formatDate(row.endDate)}</p>
                {officeScope && <p>{t("officeScope")}</p>}
                {!open && lockedAt && (
                  <p className="tabular-nums">
                    {t("lockedAt")} <time dateTime={lockedAt}>{formatDateTime(lockedAt)}</time>
                    {row.lockedByName && ` · ${row.lockedByName}`}
                  </p>
                )}
              </DialogDescription>
            </DialogHeader>

            {/* Chưa biết phạm vi người xem thì chưa biết tab đầu là gì: chờ để tab không nhảy sau khi mở. */}
            {officeManagement && check.isPending ? (
              <div className="min-h-0 flex-1 border-t bg-background"><LoadingState /></div>
            ) : (
              <Tabs className="min-h-0 flex-1 gap-0" value={currentTab} onValueChange={(value) => {
                const selected = tabOrder.find((entry) => entry === value);
                if (selected) onTabChange(selected);
              }}>
                <TabsList variant="line"
                  className="w-full shrink-0 justify-start border-b px-4 group-data-horizontal/tabs:h-auto sm:px-6">
                  {tabOrder.map((value) => {
                    const count = value === "offices" ? pendingOffices
                      : value === "confirmations" ? pendingDisputes : value === "check" ? blockerCount : undefined;
                    const countLabel = value === "offices" ? "offices.pendingCount"
                      : value === "confirmations" ? "confirmations.pendingDisputes" : "blockingItems";
                    return (
                      <TabsTrigger key={value} value={value} ref={value === "confirmations" ? confirmationTab : undefined}
                        className="min-w-0 flex-wrap gap-y-0 py-1 whitespace-normal focus-visible:border-transparent focus-visible:ring-0 focus-visible:outline-0 focus-visible:after:bg-primary focus-visible:after:opacity-100 sm:flex-none">
                        {t(tabLabels[value])}
                        {count !== undefined && count > 0 && (
                          <>
                            <Badge aria-hidden variant="warning" className="tabular-nums">{formatNumber(count)}</Badge>
                            <span className="sr-only">{t(countLabel, { count })}</span>
                          </>
                        )}
                      </TabsTrigger>
                    );
                  })}
                </TabsList>
  
                <div key={currentTab} className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-background px-4 py-4 sm:px-6">
                  {showOffices && (
                    <TabsContent value="offices">
                      {officeQueryState ?? (
                        <PeriodOffices offices={officeRows ?? []} onCloseOffice={confirmOfficeClose}
                          onReopenOffice={(office) => setOfficeAction({ kind: "reopen", office })} />
                      )}
                    </TabsContent>
                  )}
                  <TabsContent value="confirmations">
                    <PeriodConfirmations query={confirmations} endDate={row.endDate} officeId={officeId}
                      onOfficeChange={onOfficeChange} onReview={setDispute} />
                  </TabsContent>
                  {open ? (
                    <TabsContent value="check">
                      {check.isPending ? (
                        <LoadingState />
                      ) : check.isError ? (
                        <ErrorState error={check.error} onRetry={() => check.refetch()} />
                      ) : (
                        <PeriodCheck check={check.data} showDecisions={showDecisions} />
                      )}
                    </TabsContent>
                  ) : (
                    <TabsContent value="lateChanges">
                      <LateChanges month={row.month} result={result} />
                    </TabsContent>
                  )}
                </div>
              </Tabs>
            )}

            {open && (officeScope || companyScope) && (
              <footer className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t px-4 py-3 sm:px-6">
                {officeScope ? (
                  !officeManagement ? (
                    <p className="text-sm">{t("offices.notYet", { date: formatDate(row.endDate) })}</p>
                  ) : officeQueryState ?? (ownOffice ? (
                    <PeriodOfficeFooter office={ownOffice} onCloseOffice={confirmOfficeClose} />
                  ) : <p className="text-sm">{t("offices.empty")}</p>)
                ) : (
                  <>
                    {unclosedOffices && unclosedOffices.length > 0 ? (
                      <p role="alert" className="wrap-anywhere text-sm font-medium text-destructive">
                        {t("offices.lockBlocked", { names: unclosedOffices.map((office) => office.officeName).join(", ") })}
                      </p>
                    ) : blockerCount > 0 ? (
                      <p role="alert" className="text-sm font-medium text-destructive tabular-nums">
                        {t("blockedTitle", { count: blockerCount })}
                      </p>
                    ) : !check.isError ? (
                      <p className="text-sm">{t("noBlockers")}</p>
                    ) : null}
                    <Button className="ml-auto" disabled={!lockable || lock.isPending} onClick={() => setConfirming(true)}>
                      {t("lock")}
                    </Button>
                  </>
                )}
              </footer>
            )}
          </>
        )}

        {confirming && (
          <Dialog open onOpenChange={(next) => !next && !lock.isPending && setConfirming(false)}>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>{t("confirmTitle", { month: row.month })}</DialogTitle>
                <DialogDescription>{t("confirmDescription")}</DialogDescription>
              </DialogHeader>
              <DialogFooter className="bg-card">
                <Button variant="outline" onClick={() => setConfirming(false)} disabled={lock.isPending}>
                  {t("cancel")}
                </Button>
                <Button variant="destructive" onClick={doLock} disabled={!lockable || lock.isPending}>
                  {lock.isPending && <Spinner />} {t("confirmLock")}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
        {officeManagement && officeAction && actionOffice && (
          <PeriodOfficeActionDialog month={row.month} kind={officeAction.kind} office={actionOffice} onClose={() => setOfficeAction(null)} />
        )}
      </DialogContent>
    </Dialog>
  );
}

function LateChanges({ month, result }: { month: string; result: LockResult | null }) {
  const t = useTranslations("TimesheetPeriods");
  const lateChanges = useLateChanges(month, true);
  return (
    <section className="space-y-3">
      {result?.summary && (
        <p className="tabular-nums">
          {t("summary", {
            employees: result.summary.employees,
            days: result.summary.days,
            changed: result.summary.changedDays,
          })}
        </p>
      )}
      <p className="text-xs text-muted-foreground">{t("lateChangesHint")}</p>
      {lateChanges.isPending ? (
        <LoadingState />
      ) : lateChanges.isError ? (
        <ErrorState error={lateChanges.error} onRetry={() => lateChanges.refetch()} />
      ) : lateChanges.data.length === 0 ? (
        <p className="text-muted-foreground">{t("lateChangesEmpty")}</p>
      ) : (
        <ul className="divide-y rounded-lg border bg-card">
          {lateChanges.data.map((item) => (
            <li key={item.id} className="space-y-1 px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p><span className="font-medium">{item.employeeName ?? "—"}</span> · <time dateTime={item.workDate} className="tabular-nums">{formatDate(item.workDate)}</time></p>
                <Badge variant={item.consumedPayrollPeriod ? "secondary" : "warning"}>
                  {t(item.consumedPayrollPeriod ? "consumed" : "notConsumed")}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground tabular-nums">
                {[item.employeeCode, item.officeName, t(`sources.${item.source}`)].filter(Boolean).join(" · ")}
                {item.proposedPaidUnits != null && ` · ${t("proposed", { value: formatNumber(item.proposedPaidUnits) })}`}
              </p>
              {item.reason && <p>{item.reason}</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
