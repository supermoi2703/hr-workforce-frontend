"use client";

import { useState, type ComponentType } from "react";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { ErrorState, LoadingState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useCurrentUser } from "@/lib/auth/auth-provider";
import { shiftMonth } from "@/lib/calendar";
import { todayIsoDate } from "@/lib/format";
import { manageableScopes } from "../calendar";
import { useCalendarChanges, useSpecialDays } from "../hooks";
import type { CalendarOffice, DayFailure, SpecialDay } from "../types";
import { AddOccasionDialog } from "./add-occasion-dialog";
import { DayFailures } from "./day-failures";
import { DayPanel } from "./day-panel";
import { CalendarLegend, MonthGrid } from "./month-grid";

type OfficeCalendarProps = {
  offices: readonly CalendarOffice[];
  ownOfficeId: string | null;
  WorkHours?: ComponentType<{ office: CalendarOffice }>;
};

export function OfficeCalendarPage({ offices, ownOfficeId, WorkHours }: OfficeCalendarProps) {
  const t = useTranslations("OfficeCalendar");
  const format = useFormatter();
  const { hasPermission, hasRole } = useCurrentUser();
  const today = todayIsoDate();
  const [month, setMonth] = useState(() => today.slice(0, 7));
  const [officeChoice, setOfficeChoice] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [deleteFailures, setDeleteFailures] = useState<DayFailure[]>([]);

  const office = offices.find(({ id }) => id === (officeChoice ?? ownOfficeId)) ?? offices[0];
  const officeId = office?.id ?? null;
  const days = useSpecialDays(month.slice(0, 4), officeId);
  const { create, remove } = useCalendarChanges();

  const scopes = manageableScopes(
    hasPermission("calendar:manage"),
    hasRole("HR_COMPANY") || hasRole("ADMIN"),
    ownOfficeId,
    offices,
  );
  const initialDay = selected ?? (today.startsWith(month) ? today : `${month}-01`);

  function scopeName(id: string | null) {
    return id === null ? t("company") : offices.find((item) => item.id === id)?.name ?? t("unknownOffice");
  }

  function changeMonth(next: string) {
    setMonth(next);
    setSelected(null);
  }

  async function removeDays(entries: SpecialDay[]) {
    const result = await remove.mutateAsync(entries);
    setDeleteFailures(result.failures);
    if (result.succeeded.length) toast.success(t("deleted", { count: result.succeeded.length }));
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title={t("title")}
        actions={scopes.length > 0 && (
          <AddOccasionDialog
            initialDay={initialDay}
            initialScope={scopes.includes(officeId) ? officeId : scopes[0]}
            scopes={scopes}
            scopeName={scopeName}
            pending={create.isPending}
            onCreate={create.mutateAsync}
          />
        )}
      />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="calendar-office">{t("office")}</Label>
          {office ? (
            <Select value={office.id} onValueChange={(value) => {
              if (!value) return;
              setOfficeChoice(value);
              setSelected(null);
            }}>
              <SelectTrigger id="calendar-office" className="min-w-48"><SelectValue>{office.name}</SelectValue></SelectTrigger>
              <SelectContent>
                {offices.map((item) => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)}
              </SelectContent>
            </Select>
          ) : <p className="text-sm text-muted-foreground">{t("noOffices")}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => changeMonth(today.slice(0, 7))}>{t("today")}</Button>
          <Button variant="outline" size="icon-sm" aria-label={t("previousMonth")} onClick={() => changeMonth(shiftMonth(month, -1))}>
            <ChevronLeftIcon />
          </Button>
          <h2 className="text-sm font-semibold first-letter:uppercase" aria-live="polite">
            {format.dateTime(new Date(`${month}-01T00:00:00Z`), { month: "long", year: "numeric", timeZone: "UTC" })}
          </h2>
          <Button variant="outline" size="icon-sm" aria-label={t("nextMonth")} onClick={() => changeMonth(shiftMonth(month, 1))}>
            <ChevronRightIcon />
          </Button>
        </div>
      </div>
      {office && WorkHours && <WorkHours office={office} />}
      <CalendarLegend />
      <DayFailures title={t("deleteFailures")} failures={deleteFailures} />
      {days.isPending ? <LoadingState /> : days.isError ? (
        <ErrorState error={days.error} onRetry={() => days.refetch()} />
      ) : (
        <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(16rem,1fr)]">
          <MonthGrid month={month} today={today} days={days.data} selected={selected} onSelect={setSelected} />
          <DayPanel
            date={selected}
            days={days.data}
            scopes={scopes}
            scopeName={scopeName}
            onClose={() => setSelected(null)}
            onRemove={removeDays}
          />
        </div>
      )}
    </div>
  );
}
