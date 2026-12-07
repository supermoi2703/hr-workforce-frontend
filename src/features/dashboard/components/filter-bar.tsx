"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useDepartments, useOffices } from "../hooks";
import { DEFAULT_WEEKS } from "../rules";
import { RANGE_WEEKS, type DashboardFilters, type RangeWeeks } from "../types";

const ALL = "all";

/**
 * Bộ lọc văn phòng, phòng ban (và khoảng tuần ở tab Nguồn lực), nằm bên trái hàng điều khiển của khối. Không có khung riêng,
 * không dính khi cuộn. "Bỏ lọc" chỉ hiện khi đã đổi.
 */
export function FilterBar({
  filters,
  onChange,
  showRange,
}: {
  filters: DashboardFilters;
  onChange: (next: DashboardFilters) => void;
  showRange: boolean;
}) {
  const t = useTranslations("Dashboard.Filters");
  const offices = useOffices(true);
  const departments = useDepartments(true);

  const officeItems: Record<string, string> = {
    [ALL]: t("allOffices"),
    ...Object.fromEntries((offices.data ?? []).map((office) => [office.id, office.name])),
  };
  const departmentItems: Record<string, string> = {
    [ALL]: t("allDepartments"),
    ...Object.fromEntries((departments.data ?? []).map((department) => [department.id, department.name])),
  };
  const rangeItems: Record<string, string> = Object.fromEntries(
    RANGE_WEEKS.map((weeks) => [String(weeks), t("weeks", { weeks })]),
  );
  const changed = Boolean(filters.officeId || filters.departmentId || (showRange && filters.weeks !== DEFAULT_WEEKS));

  return (
    <div role="group" aria-label={t("label")} className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
      <Select
        value={filters.officeId ?? ALL}
        onValueChange={(value) => onChange({ ...filters, officeId: value === ALL ? undefined : String(value) })}
        items={officeItems}
      >
        <SelectTrigger className="w-full bg-card sm:w-44" aria-label={t("office")}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {Object.entries(officeItems).map(([value, label]) => (
            <SelectItem key={value} value={value}>
              {label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select
        value={filters.departmentId ?? ALL}
        onValueChange={(value) => onChange({ ...filters, departmentId: value === ALL ? undefined : String(value) })}
        items={departmentItems}
      >
        <SelectTrigger className="w-full bg-card sm:w-52" aria-label={t("department")}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {Object.entries(departmentItems).map(([value, label]) => (
            <SelectItem key={value} value={value}>
              {label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {showRange && (
        <Select
          value={String(filters.weeks)}
          onValueChange={(value) => onChange({ ...filters, weeks: Number(value) as RangeWeeks })}
          items={rangeItems}
        >
          <SelectTrigger className="w-full bg-card sm:w-48" aria-label={t("range")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(rangeItems).map(([value, label]) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
      {changed && (
        <Button variant="ghost" size="sm" onClick={() => onChange({ tab: filters.tab, weeks: DEFAULT_WEEKS })}>
          {t("reset")}
        </Button>
      )}
    </div>
  );
}
