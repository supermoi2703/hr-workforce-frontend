"use client";

import { useTranslations } from "next-intl";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { isApiError } from "@/lib/api/errors";
import { useErrorMessage } from "@/lib/api/use-error-message";
import { formatDate } from "@/lib/format";
import type { DayFailure } from "../types";

export function DayFailures({ title, failures }: { title: string; failures: readonly DayFailure[] }) {
  const t = useTranslations("OfficeCalendar");
  const errorMessage = useErrorMessage();
  if (!failures.length) return null;

  return (
    <Alert variant="destructive">
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription>
        <ul className="max-h-32 list-disc overflow-auto pl-4">
          {failures.map(({ day, error }) => (
            <li key={day}>{formatDate(day)} {"—"} {
              isApiError(error) && error.code === "CALENDAR_DAY_EXISTS" ? t("dayExists") : errorMessage(error)
            }</li>
          ))}
        </ul>
      </AlertDescription>
    </Alert>
  );
}
