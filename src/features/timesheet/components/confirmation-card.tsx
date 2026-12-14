"use client";

import { useState } from "react";
import { CircleCheckIcon, ClockIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { formatDateTime, formatNumber } from "@/lib/format";
import { useMyConfirmation, useRespondTimesheet, useTimesheetErrorMessage } from "../hooks";
import type { ConfirmationKind, MyConfirmation } from "../types";

/** Tháng đã kết thúc: nhân viên xác nhận hoặc thắc mắc bảng công trước khi văn phòng chốt công, và xem HR trả lời. */
export function ConfirmationCard({ month }: { month: string }) {
  const { data } = useMyConfirmation(month);
  // Phần phụ của trang: đang tải, lỗi hoặc không có gì để trả lời thì không chiếm chỗ.
  if (!data || (!data.canRespond && !data.confirmation)) return null;
  return <ConfirmationBlock key={data.confirmation?.respondedAt ?? "new"} data={data} />;
}

function ConfirmationBlock({ data }: { data: MyConfirmation }) {
  const t = useTranslations("Timesheet.confirmation");
  const errorMessage = useTimesheetErrorMessage();
  const respond = useRespondTimesheet(data.month);
  const [editing, setEditing] = useState(false);
  const [note, setNote] = useState("");
  const [missingNote, setMissingNote] = useState(false);
  const { confirmation } = data;

  async function submit(kind: ConfirmationKind) {
    const text = note.trim();
    if (kind === "DISPUTE" && !text) {
      setMissingNote(true);
      return;
    }
    try {
      await respond.mutateAsync({ kind, note: text || undefined });
      setEditing(false);
      toast.success(kind === "CONFIRM" ? t("sentConfirm") : t("sentDispute"));
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }

  if (confirmation && !editing) {
    const waiting = confirmation.kind === "DISPUTE" && !confirmation.handledAt;
    const state = confirmation.kind === "CONFIRM" ? "confirmed" : waiting ? "waiting" : "handled";
    return (
      <Alert>
        {waiting ? <ClockIcon /> : <CircleCheckIcon />}
        <AlertDescription className="space-y-1">
          <p className="font-medium text-foreground">
            {t(`state.${state}`, { units: formatNumber(confirmation.respondedPaidUnits), date: formatDateTime(confirmation.respondedAt) })}
          </p>
          {confirmation.note && <p>{t("yourNote")}: {confirmation.note}</p>}
          {confirmation.handledNote && <p>{t("hrReply")}: {confirmation.handledNote}</p>}
          {data.changed && <p className="text-warning">{t("changed", { units: formatNumber(data.paidUnits) })}</p>}
          {data.canRespond && (
            <Button variant="outline" size="sm" className="mt-1" onClick={() => setEditing(true)}>{t("change")}</Button>
          )}
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <section className="space-y-3 rounded-lg border bg-card p-4">
      <div>
        <p className="text-sm font-medium">{t("title", { units: formatNumber(data.paidUnits) })}</p>
        <p className="text-xs text-muted-foreground">{t("hint")}</p>
      </div>
      <div className="space-y-1">
        <Label htmlFor="timesheet-confirmation-note">{t("note")}</Label>
        <Textarea
          id="timesheet-confirmation-note"
          rows={2}
          maxLength={1000}
          value={note}
          aria-invalid={missingNote}
          aria-describedby="timesheet-confirmation-hint"
          onChange={(event) => {
            setNote(event.target.value);
            setMissingNote(false);
          }}
        />
        <p id="timesheet-confirmation-hint" className={`text-xs ${missingNote ? "text-destructive" : "text-muted-foreground"}`}>
          {missingNote ? t("noteRequired") : t("noteHint")}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => submit("CONFIRM")} disabled={respond.isPending}>
          {respond.isPending && <Spinner />} {t("confirmButton")}
        </Button>
        <Button variant="outline" onClick={() => submit("DISPUTE")} disabled={respond.isPending}>{t("disputeButton")}</Button>
        {editing && <Button variant="ghost" onClick={() => setEditing(false)} disabled={respond.isPending}>{t("cancel")}</Button>}
      </div>
    </section>
  );
}
