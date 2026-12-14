import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ErrorState, LoadingState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { useCurrentUser } from "@/lib/auth/auth-provider";
import { formatDateTime, formatNumber, todayIsoDate } from "@/lib/format";
import { canAdjustDay } from "../adjustment";
import { monthRange } from "../calendar";
import { useEmployeeTimesheet, useTimesheetPeriods } from "../hooks";
import type { TimesheetDispute } from "../types";
import { TimesheetDayDialog } from "./timesheet-day-dialog";
import { TimesheetTable } from "./timesheet-table";

/**
 * HR xử lý một thắc mắc: đọc nội dung, đối chiếu bảng công tháng của chính nhân viên đó, bấm vào ngày sai để sửa
 * (khi văn phòng và kỳ còn mở) rồi gửi trả lời. Gửi trả lời không tự đổi bảng công.
 */
export function DisputeReview({
  month,
  dispute,
  isSending,
  officeClosed = false,
  onBack,
  onReply,
}: {
  month: string;
  dispute: TimesheetDispute;
  isSending: boolean;
  officeClosed?: boolean;
  onBack: () => void;
  onReply: (note: string) => void;
}) {
  const t = useTranslations("TimesheetPeriods.confirmations");
  const { user, hasPermission } = useCurrentUser();
  const { from, to } = monthRange(month);
  const sheet = useEmployeeTimesheet(dispute.employeeId, from, to);
  const periods = useTimesheetPeriods(Number(month.slice(0, 4)));
  const period = periods.data?.find((row) => row.month === month)?.status;
  const [note, setNote] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const backButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    backButton.current?.focus();
  }, []);

  const today = todayIsoDate();
  const day = selected ? sheet.data?.days.find((item) => item.workDate === selected) : undefined;
  const canEdit = !!day && !officeClosed && canAdjustDay({
    canManage: hasPermission("attendance:manage"),
    employeeId: dispute.employeeId,
    ownEmployeeId: user?.employeeId,
    date: day.workDate,
    today,
    period,
  });

  async function reload() {
    const [days, currentPeriod] = await Promise.all([sheet.refetch(), periods.refetch()]);
    return days.isSuccess && currentPeriod.isSuccess;
  }

  return (
    <>
      <DialogHeader className="shrink-0 border-b px-4 py-3 pr-12 sm:px-6 sm:pr-12">
        <Button ref={backButton} type="button" variant="link" className="h-auto w-fit px-0 text-foreground"
          onClick={onBack} disabled={isSending}>
          {t("back")}
        </Button>
        <DialogTitle className="wrap-break-word text-lg leading-snug font-semibold">
          {t("handleTitle", { name: dispute.name })}
        </DialogTitle>
        <DialogDescription className="text-xs tabular-nums">
          {dispute.employeeCode} · {t("handlePeriod", { month })}
        </DialogDescription>
      </DialogHeader>

      <div className="grid min-h-0 flex-1 grid-cols-1 content-start overflow-y-auto overscroll-contain bg-background lg:grid-cols-[minmax(0,1fr)_20rem] lg:content-stretch">
        <aside className="contents lg:col-start-2 lg:row-start-1 lg:flex lg:min-w-0 lg:flex-col lg:gap-6 lg:border-l lg:bg-card lg:p-5">
          <section className="row-start-1 space-y-2 bg-card px-4 py-4 max-lg:border-b sm:px-6 lg:p-0">
            <h3 className="font-medium">{t("noteTitle")}</h3>
            <p className="wrap-anywhere whitespace-pre-wrap">{dispute.note}</p>
            <p className="text-xs text-muted-foreground tabular-nums">
              <time dateTime={dispute.respondedAt}>{formatDateTime(dispute.respondedAt)}</time> ·{" "}
              {t("units", {
                then: formatNumber(dispute.respondedPaidUnits),
                now: formatNumber(sheet.data?.summary.paidUnits ?? dispute.paidUnits),
              })}
            </p>
          </section>
          <form
            className="row-start-3 space-y-3 border-t bg-card px-4 py-4 sm:px-6 lg:border-0 lg:p-0"
            onSubmit={(event) => {
              event.preventDefault();
              if (!isSending && note.trim()) onReply(note.trim());
            }}
          >
            <div className="space-y-2">
              <Label htmlFor="dispute-reply">{t("replyLabel")}</Label>
              <Textarea id="dispute-reply" rows={3} maxLength={1000} value={note} disabled={isSending}
                aria-describedby="dispute-reply-hint" onChange={(event) => setNote(event.target.value)} />
              <p id="dispute-reply-hint" className="text-xs text-muted-foreground">{t("replyHint")}</p>
            </div>
            <Button type="submit" disabled={isSending || !note.trim()}>
              {isSending && <Spinner />} {t("submit")}
            </Button>
          </form>
        </aside>

        <section className="row-start-2 min-w-0 space-y-2 px-4 py-4 sm:px-6 lg:col-start-1 lg:row-start-1">
          <h3 className="font-medium">{t("sheetTitle", { name: dispute.name })}</h3>
          {period && (
            <p className="text-xs text-muted-foreground">
              {t(period === "LOCKED" ? "sheetHintLocked" : officeClosed ? "sheetHintOfficeClosed" : "sheetHintOpen")}
            </p>
          )}
          {sheet.isPending ? (
            <LoadingState />
          ) : sheet.isError ? (
            <ErrorState error={sheet.error} onRetry={() => sheet.refetch()} />
          ) : (
            <TimesheetTable compact sheet={sheet.data} today={today} onSelect={setSelected} />
          )}
        </section>
      </div>

      {day && (
        <TimesheetDayDialog key={day.workDate} employeeId={dispute.employeeId} employeeName={dispute.name} day={day}
          canEdit={canEdit} initiallyEditing={canEdit} onReload={reload} onClose={() => setSelected(null)} />
      )}
    </>
  );
}
