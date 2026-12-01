"use client";

import { XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/format";
import { occasionDays } from "../calendar";
import type { SpecialDay } from "../types";
import { SpecialDayBadge } from "./month-grid";

type DayPanelProps = {
  date: string | null;
  days: readonly SpecialDay[];
  scopes: readonly (string | null)[];
  scopeName: (id: string | null) => string;
  onClose: () => void;
  onRemove: (days: SpecialDay[]) => Promise<void>;
};

export function DayPanel({ date, days, scopes, scopeName, onClose, onRemove }: DayPanelProps) {
  const t = useTranslations("OfficeCalendar");
  const entries = date ? days.filter((entry) => entry.day === date) : [];

  return (
    <aside className="self-start rounded-xl border bg-card p-4" aria-labelledby="office-calendar-details" aria-live="polite">
      <div className="flex items-center justify-between gap-2">
        <h2 id="office-calendar-details" className="font-medium">{date ? formatDate(date) : t("details")}</h2>
        {date && <Button type="button" variant="ghost" size="icon-sm" aria-label={t("closeDetails")} onClick={onClose}><XIcon /></Button>}
      </div>
      {!entries.length && <p className="mt-2 text-sm text-muted-foreground">{t(date ? "noSpecialDays" : "selectDay")}</p>}
      {entries.map((entry) => {
        const occasion = occasionDays(days, entry);
        return (
          <section key={entry.id} className="mt-3 space-y-3 border-t pt-3">
            <div className="space-y-1.5">
              <h3 className="font-medium break-words">{entry.name}</h3>
              <div className="flex flex-wrap items-center gap-2">
                <SpecialDayBadge kind={entry.kind} />
                <span className="text-sm text-muted-foreground">{scopeName(entry.officeId)}</span>
              </div>
            </div>
            <div className="space-y-1 text-sm">
              <h4 className="font-medium">{t("occasionDates")}</h4>
              <ul className="flex max-h-40 flex-wrap gap-1.5 overflow-auto">
                {occasion.map(({ id, day }) => (
                  <li key={id} className="rounded-md bg-muted px-2 py-1 text-muted-foreground">
                    <time dateTime={day}>{formatDate(day)}</time>
                  </li>
                ))}
              </ul>
            </div>
            {scopes.includes(entry.officeId) && (
              <div className="flex flex-wrap gap-2">
                <ConfirmDialog
                  trigger={<Button variant="outline" size="sm" />}
                  triggerLabel={t("deleteDay")}
                  title={t("deleteDay")}
                  description={t("confirmDeleteDay", { name: entry.name, day: formatDate(entry.day) })}
                  confirmLabel={t("deleteDay")}
                  destructive
                  onConfirm={() => onRemove([entry])}
                />
                <ConfirmDialog
                  trigger={<Button variant="outline" size="sm" />}
                  triggerLabel={t("deleteOccasion")}
                  title={t("deleteOccasion")}
                  description={t("confirmDeleteOccasion", { name: entry.name, count: occasion.length, year: entry.day.slice(0, 4) })}
                  confirmLabel={t("deleteOccasion")}
                  destructive
                  onConfirm={() => onRemove(occasion)}
                />
              </div>
            )}
          </section>
        );
      })}
    </aside>
  );
}
