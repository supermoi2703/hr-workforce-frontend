"use client";

import { useTranslations } from "next-intl";
import { PageHeader } from "@/components/shared/page-header";
import { ErrorState, LoadingState } from "@/components/shared/states";
import { useMyProfile } from "@/features/employees/hooks";
import { OfficeCalendarPage } from "@/features/office-calendar/components/office-calendar-page";
import type { CalendarOffice } from "@/features/office-calendar/types";
import { useOffices, usePolicy } from "@/features/policies/hooks";
import { groupValues, isTime } from "@/features/policies/values";
import { useCurrentUser } from "@/lib/auth/auth-provider";
import { todayIsoDate } from "@/lib/format";

export function OfficeCalendarRoute() {
  const t = useTranslations("OfficeCalendar");
  const { user, hasPermission } = useCurrentUser();
  const hasProfile = Boolean(user?.employeeId);
  const profile = useMyProfile(hasProfile);
  const offices = useOffices();

  if (offices.isPending || (hasProfile && profile.isPending)) {
    return <><PageHeader title={t("title")} /><LoadingState /></>;
  }
  if (offices.isError) {
    return <><PageHeader title={t("title")} /><ErrorState error={offices.error} onRetry={() => offices.refetch()} /></>;
  }

  return (
    <>
      {hasProfile && profile.isError && (
        <ErrorState title={t("profileError")} error={profile.error} onRetry={() => profile.refetch()} />
      )}
      <OfficeCalendarPage
        ownOfficeId={hasProfile ? profile.data?.officeId ?? null : null}
        offices={offices.data}
        WorkHours={hasPermission("policy:read") ? OfficeWorkHours : undefined}
      />
    </>
  );
}

function OfficeWorkHours({ office }: { office: CalendarOffice }) {
  const t = useTranslations("OfficeCalendar");
  const policy = usePolicy("calendar.work_start");
  if (!policy.data) return null;

  const { offices, company } = groupValues(policy.data.values, todayIsoDate());
  const start = offices.find(({ officeId }) => officeId === office.id)?.values.find(({ status }) => status === "current")?.value
    ?? company.find(({ status }) => status === "current")?.value;
  if (!start || !isTime(start)) return null;

  const [hour, minute] = start.split(":");
  const end = `${String((Number(hour) + 9) % 24).padStart(2, "0")}:${minute}`;
  return <p className="text-sm text-muted-foreground">{t("workHours", { office: office.code, start, end })}</p>;
}
