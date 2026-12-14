import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { formatDate, formatTime } from "@/lib/format";
import { useDecideMissingOutBatch, useTimesheetErrorMessage } from "../hooks";
import type { BatchItemResult, DecisionChoice, PendingDecisionDay } from "../types";

const CHOICES: DecisionChoice[] = ["FULL", "HALF", "ZERO"];

/**
 * Quyết công cho một hoặc nhiều ngày thiếu giờ ra, dùng chung một cách tính và một lý do. Server xử lý từng ngày độc
 * lập: ngày lỗi (người khác vừa quyết, kỳ vừa chốt...) được liệt kê lại, các ngày khác vẫn được lưu.
 */
export function DecideMissingOutDialog({ rows, onClose }: { rows: PendingDecisionDay[]; onClose: () => void }) {
  const t = useTranslations("MissingOut.decideDialog");
  const errorMessage = useTimesheetErrorMessage();
  const decide = useDecideMissingOutBatch();
  const [choice, setChoice] = useState<DecisionChoice>("FULL");
  const [reason, setReason] = useState("");
  const [failed, setFailed] = useState<BatchItemResult[]>([]);
  const people = new Set(rows.map((row) => row.employeeId)).size;

  async function send() {
    try {
      const results = await decide.mutateAsync(
        rows.map((row) => ({ employeeId: row.employeeId, workDate: row.workDate, choice, reason: reason.trim() })),
      );
      const errors = results.filter((item) => !item.success);
      const saved = results.length - errors.length;
      if (saved > 0) toast.success(t("done", { count: saved }));
      if (errors.length === 0) onClose();
      else setFailed(errors);
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }

  return (
    <Dialog open onOpenChange={(next) => !next && !decide.isPending && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>
            {rows.length === 1
              ? `${rows[0].fullName ?? "—"} · ${formatDate(rows[0].workDate)} · ${t("checkedIn", { time: formatTime(rows[0].firstIn) })}`
              : t("many", { days: rows.length, people })}
          </DialogDescription>
        </DialogHeader>
        {failed.length > 0 ? (
          <>
            <div role="alert" className="space-y-2 text-sm">
              <p className="font-medium text-destructive">{t("failed", { count: failed.length })}</p>
              <ul className="max-h-60 divide-y overflow-y-auto">
                {failed.map((item) => {
                  const row = rows.find((day) => day.employeeId === item.employeeId && day.workDate === item.workDate);
                  return (
                    <li key={`${item.employeeId}-${item.workDate}`} className="py-2">
                      <p className="font-medium tabular-nums">{row?.fullName ?? "—"} · {formatDate(item.workDate)}</p>
                      <p className="text-muted-foreground">{errorMessage(item.errorCode ?? "")}</p>
                    </li>
                  );
                })}
              </ul>
            </div>
            <DialogFooter>
              <Button onClick={onClose}>{t("close")}</Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">{t("choice")}</legend>
              {CHOICES.map((value) => (
                <label key={value} className="flex cursor-pointer items-start gap-2 rounded-lg border p-2 text-sm has-[:checked]:border-primary">
                  <input type="radio" name="missing-out-choice" className="mt-1" checked={choice === value} onChange={() => setChoice(value)} />
                  <span>
                    <span className="font-medium">{t(`choices.${value}`)}</span>
                    <span className="block text-xs text-muted-foreground">{t(`choiceHints.${value}`)}</span>
                  </span>
                </label>
              ))}
            </fieldset>
            <div className="space-y-1">
              <Label htmlFor="decide-reason">{t("reason")}</Label>
              <Textarea id="decide-reason" rows={3} maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} />
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={onClose} disabled={decide.isPending}>
                {t("cancel")}
              </Button>
              <Button onClick={send} disabled={decide.isPending || reason.trim().length === 0}>
                {decide.isPending && <Spinner />} {t("confirm")}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
