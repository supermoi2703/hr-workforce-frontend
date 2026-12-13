"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ErrorState, LoadingState } from "@/components/shared/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { useCurrentUser } from "@/lib/auth/auth-provider";
import { formatDateTime, formatNumber } from "@/lib/format";
import { useHandleDispute, usePeriodConfirmations, useTimesheetErrorMessage } from "../hooks";
import type { TimesheetDispute } from "../types";

/** HR xem bao nhiêu người đã xác nhận bảng công và trả lời từng thắc mắc. Thắc mắc không chặn chốt kỳ. */
export function PeriodConfirmations({ month }: { month: string }) {
  const t = useTranslations("TimesheetPeriods.confirmations");
  const { user } = useCurrentUser();
  const summary = usePeriodConfirmations(month);
  const [handling, setHandling] = useState<TimesheetDispute | null>(null);

  return (
    <section className="space-y-2">
      <h3 className="text-sm font-medium">{t("title")}</h3>
      {summary.isPending ? (
        <LoadingState />
      ) : summary.isError ? (
        <ErrorState error={summary.error} onRetry={() => summary.refetch()} />
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            {t("counts", {
              confirmed: summary.data.confirmed,
              disputed: summary.data.disputed,
              employees: summary.data.employees,
            })}
          </p>
          {summary.data.changed > 0 && <p className="text-sm text-warning">{t("changed", { count: summary.data.changed })}</p>}
          {summary.data.openDisputes > 0 && (
            <p className="text-sm text-warning">{t("open", { count: summary.data.openDisputes })}</p>
          )}
          {summary.data.disputes.length > 0 && (
            <ul className="max-h-96 space-y-2 overflow-y-auto text-sm">
              {summary.data.disputes.map((item) => (
                <li key={item.id} className="space-y-1 rounded-lg border p-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium">{item.name}</span>
                    <Badge variant={item.handledAt ? "secondary" : "warning"}>{item.handledAt ? t("handled") : t("waiting")}</Badge>
                  </div>
                  <p className="whitespace-pre-wrap break-words">{item.note}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatDateTime(item.respondedAt)} · {t("units", { then: formatNumber(item.respondedPaidUnits), now: formatNumber(item.paidUnits) })}
                  </p>
                  {item.handledNote && (
                    <p className="text-xs">{t("reply", { name: item.handledByName ?? "—" })}: {item.handledNote}</p>
                  )}
                  {!item.handledAt && item.employeeId !== user?.employeeId && (
                    <Button variant="outline" size="sm" onClick={() => setHandling(item)}>{t("handle")}</Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {handling && <HandleDialog dispute={handling} onClose={() => setHandling(null)} />}
    </section>
  );
}

function HandleDialog({ dispute, onClose }: { dispute: TimesheetDispute; onClose: () => void }) {
  const t = useTranslations("TimesheetPeriods.confirmations");
  const errorMessage = useTimesheetErrorMessage();
  const handle = useHandleDispute();
  const [note, setNote] = useState("");

  async function submit() {
    try {
      await handle.mutateAsync({ id: dispute.id, note: note.trim() });
      toast.success(t("sent"));
      onClose();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }

  return (
    <Dialog open onOpenChange={(next) => !next && !handle.isPending && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("handleTitle", { name: dispute.name })}</DialogTitle>
          <DialogDescription>{t("handleDescription")}</DialogDescription>
        </DialogHeader>
        <p className="rounded-lg border p-2 text-sm whitespace-pre-wrap break-words">{dispute.note}</p>
        <div className="space-y-1">
          <Label htmlFor="dispute-reply">{t("replyLabel")}</Label>
          <Textarea id="dispute-reply" rows={3} maxLength={1000} value={note} onChange={(event) => setNote(event.target.value)} />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={handle.isPending}>{t("cancel")}</Button>
          <Button onClick={submit} disabled={handle.isPending || !note.trim()}>{handle.isPending && <Spinner />} {t("submit")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
