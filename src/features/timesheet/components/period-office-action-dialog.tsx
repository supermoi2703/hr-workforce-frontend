import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { useClosePeriodOffice, useReopenPeriodOffice, useTimesheetErrorMessage } from "../hooks";
import type { PeriodOffice } from "../types";

export function PeriodOfficeActionDialog({ month, office, kind, onClose }: {
  month: string;
  office: PeriodOffice;
  kind: "close" | "reopen";
  onClose: () => void;
}) {
  const t = useTranslations("TimesheetPeriods.offices");
  const tCommon = useTranslations("Common");
  const errorMessage = useTimesheetErrorMessage();
  const close = useClosePeriodOffice();
  const reopen = useReopenPeriodOffice();
  const [reason, setReason] = useState("");
  const reopening = kind === "reopen";
  const trimmedReason = reason.trim();
  const maxLength = 1000;
  const pending = close.isPending || reopen.isPending;
  const allowed = reopening ? office.canReopen && trimmedReason.length > 0 && trimmedReason.length <= maxLength
    : office.status !== "CLOSED" && office.canClose;
  const titleValues = { month: `${month.slice(5)}/${month.slice(0, 4)}`, name: office.officeName };

  async function submit() {
    if (!allowed || pending) return;
    const target = { month, officeId: office.officeId };
    try {
      if (reopening) await reopen.mutateAsync({ ...target, reason: trimmedReason });
      else await close.mutateAsync(target);
      toast.success(t(reopening ? "reopenSuccess" : "closeSuccess"));
      onClose();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }

  return (
    <Dialog open onOpenChange={(next, details) => {
      if (next) return;
      if (pending) details.cancel();
      else onClose();
    }}>
      <DialogContent className="bg-card sm:max-w-md" showCloseButton={!pending}>
        <form className="space-y-4" onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}>
          <DialogHeader>
            <DialogTitle>{t(reopening ? "reopenTitle" : "closeTitle", titleValues)}</DialogTitle>
            {!reopening && (
              <DialogDescription render={<div />} className="space-y-2">
                <p>{t("closeDescription")}</p>
                {office.notResponded > 0 && <p>{t("notResponded", { count: office.notResponded })}</p>}
              </DialogDescription>
            )}
          </DialogHeader>
          {reopening && (
            <div className="space-y-2">
              <Label htmlFor="period-office-reason">{t("reason")}</Label>
              <Textarea id="period-office-reason" className="max-h-40" required maxLength={maxLength} rows={3} disabled={pending}
                value={reason} onChange={(event) => setReason(event.target.value)} />
            </div>
          )}
          <DialogFooter className="bg-card">
            <Button type="button" variant="outline" onClick={onClose} disabled={pending}>{tCommon("cancel")}</Button>
            <Button type="submit" disabled={!allowed || pending}>
              {pending && <Spinner />}
              {t(reopening ? "reopen" : "close")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
