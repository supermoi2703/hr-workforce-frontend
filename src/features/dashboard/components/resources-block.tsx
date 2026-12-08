"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { AlertTriangleIcon, DownloadIcon, GaugeIcon, HistoryIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ErrorState } from "@/components/shared/states";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useErrorMessage } from "@/lib/api/use-error-message";
import { saveFile } from "@/lib/download";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { downloadResourceExport, type ResourceQuery } from "../api";
import { benchByDepartment, billableSplit, change, visibleProjects } from "../rules";
import { useResourceDashboard } from "../hooks";
import type { BenchPerson, DashboardFilters, OverloadedPerson, PersonRef, ResourceDashboard } from "../types";
import { BlockSection, Panel } from "./block-section";
import {
  DepartmentBars,
  DepartmentHeatmap,
  DistributionChart,
  ProjectBars,
  TimeSplitBar,
  UtilizationMeter,
} from "./resource-charts";
import { AreaTile } from "./area-tile";
import { HeroStat } from "./hero-stat";
import { ExpandButton, MoreFooter, PREVIEW_ROWS, useExpandable } from "./expandable";
import { FilterBar } from "./filter-bar";

/** Tab Nguồn lực: utilization, bench, tính phí, quá tải, top dự án, xuất Excel. */
export function ResourcesTab({
  query,
  filters,
  onFiltersChange,
}: {
  query: ResourceQuery;
  filters: DashboardFilters;
  onFiltersChange: (next: DashboardFilters) => void;
}) {
  const t = useTranslations("Dashboard.Resources");
  const tCommon = useTranslations("Dashboard.Common");
  const result = useResourceDashboard(query);
  const data = result.data;

  return (
    <BlockSection
      title={t("title")}
      toolbar={<FilterBar filters={filters} onChange={onFiltersChange} showRange />}
      description={
        data
          ? t("description", {
              from: formatDate(data.from),
              to: formatDate(data.to),
              people: tCommon("people", { count: data.summary.people }),
            })
          : undefined
      }
      actions={<ExportButton query={query} disabled={!data || data.summary.people === 0} />}
    >
      {result.isPending ? (
        <div className="grid gap-3">
          <Skeleton className="h-32 rounded-xl" />
          <Skeleton className="h-72 rounded-xl" />
        </div>
      ) : result.isError ? (
        <ErrorState error={result.error} onRetry={() => result.refetch()} />
      ) : (
        <ResourceView data={result.data} />
      )}
    </BlockSection>
  );
}

/**
 * Thẻ của khối Nguồn lực trên tab Tổng quan: Kế hoạch tuần này · Thực tế 4 tuần qua · Quá tải (`showActual=false` khi hàng
 * đã đủ 4 thẻ). Tab Nguồn lực không có hàng thẻ: các số này đã có ở đồng hồ, biểu đồ và khung Quá tải.
 */
export function ResourceHeroes({ data, showActual = true }: { data: ResourceDashboard; showActual?: boolean }) {
  const t = useTranslations("Dashboard.Resources");
  const tHero = useTranslations("Dashboard.Hero");
  const tCommon = useTranslations("Dashboard.Common");
  const now = data.trend[0];
  const end = data.trend.at(-1);
  // Khoảng xem bắt đầu từ tuần này nên chỉ so được tuần này với cuối kỳ.
  const plannedChange = data.trend.length > 1 ? change(now?.plannedPercent, end?.plannedPercent) : null;
  const href = "/dashboard?tab=resources";

  return (
    <>
      <HeroStat
        label={t("plannedNow")}
        value={`${now?.plannedPercent ?? data.summary.plannedPercent}%`}
        icon={GaugeIcon}
        change={plannedChange}
        changeUnit={tHero("points")}
        changeLabel={tHero("endOfPeriod")}
        href={href}
      />
      {showActual && (
        <HeroStat
          label={t("actualShort")}
          value={data.summary.actualPercent === null ? "—" : `${data.summary.actualPercent}%`}
          icon={HistoryIcon}
          detail={t("actualPeriod", {
            from: formatDate(data.actualFrom).slice(0, 5),
            to: formatDate(data.actualTo).slice(0, 5),
          })}
          href={href}
        />
      )}
      <HeroStat
        label={t("overloaded")}
        value={data.summary.overloadedCount}
        icon={AlertTriangleIcon}
        alert={data.summary.overloadedCount > 0 ? tCommon("needsAttention") : undefined}
        detail={
          data.summary.needsAgreementCount > 0
            ? t("overloadedDetail", { yellow: data.summary.needsAgreementCount })
            : undefined
        }
        href={href}
      />
    </>
  );
}

function ResourceView({ data }: { data: ResourceDashboard }) {
  const t = useTranslations("Dashboard.Resources");
  const tCommon = useTranslations("Dashboard.Common");
  const { summary } = data;
  const noDepartment = tCommon("noDepartment");
  const split = billableSplit(summary.plannedPercent, summary.billablePercent);
  const projects = visibleProjects(data.projects);

  return (
    <div className="grid gap-3">
      <div className="grid gap-3 lg:grid-cols-3">
        <Panel title={t("utilizationTitle")}>
          <div className="grid gap-4">
            <div className="grid gap-1">
              <div className="grid grid-cols-2 gap-2">
                <UtilizationMeter
                  percent={summary.plannedPercent}
                  limit={data.limitPercent}
                  label={t("meterPlanned")}
                  period={`${formatDate(data.from)} – ${formatDate(data.to)}`}
                  showLimit={false}
                />
                <UtilizationMeter
                  percent={summary.actualPercent}
                  limit={data.limitPercent}
                  label={t("meterActual")}
                  period={`${formatDate(data.actualFrom)} – ${formatDate(data.actualTo)}`}
                  tone="actual"
                  showLimit={false}
                />
              </div>
              <p className="text-center text-xs text-muted-foreground">{t("limit", { limit: data.limitPercent })}</p>
            </div>
            <TimeSplitBar billable={split.billable} nonBillable={split.nonBillable} free={split.free} />
          </div>
        </Panel>
        <AreaTile
          label={t("trendTitle")}
          icon={GaugeIcon}
          tone="project"
          value={`${summary.plannedPercent}%`}
          points={data.trend.map((point) => ({ label: formatDate(point.weekStart).slice(0, 5), value: point.plannedPercent }))}
          color="var(--chart-1)"
          seriesLabel={t("series.planned")}
          unit="%"
          minMax={100}
          className="lg:col-span-2"
        />
      </div>

      <Panel title={t("heatmapTitle")}>
        <DepartmentHeatmap departments={data.departments} weeks={data.weeks} limit={data.limitPercent} noDepartment={noDepartment} />
      </Panel>

      <div className="grid gap-3 lg:grid-cols-2">
        <Panel title={t("departmentsTitle")}>
          <DepartmentBars departments={data.departments} noDepartment={noDepartment} />
        </Panel>
        <Panel title={t("distributionTitle")}>
          <DistributionChart buckets={data.distribution} />
        </Panel>
      </div>

      <div className="grid gap-3 lg:grid-cols-2 lg:items-start">
        <Panel title={t("projectsTitle")} description={projects.length ? t("projectsDescription") : t("projectsEmpty")}>
          {projects.length > 0 && <ProjectBars projects={projects} />}
        </Panel>
        <OverloadPanel
          people={data.overloaded}
          needsAgreement={summary.needsAgreementCount}
          noDepartment={noDepartment}
        />
      </div>

      <BenchPanel people={data.bench} noDepartment={noDepartment} />
    </div>
  );
}

/** Tên, dòng phụ "mã NV · phòng": gộp phòng vào đây để bảng vừa nửa màn hình. */
function PersonCell({ person, noDepartment }: { person: PersonRef; noDepartment: string }) {
  return (
    <div className="flex min-w-36 items-center gap-2 lg:min-w-52">
      <UserAvatar name={person.fullName} seed={person.id} imageUrl={person.avatarUrl} size="sm" />
      <div className="grid min-w-0">
        <span className="font-medium whitespace-normal">{person.fullName}</span>
        <span className="text-xs whitespace-normal text-muted-foreground">
          {person.employeeCode} · {person.department?.name ?? noDepartment}
        </span>
      </div>
    </div>
  );
}

function OverloadPanel({
  people,
  needsAgreement,
  noDepartment,
}: {
  people: OverloadedPerson[];
  needsAgreement: number;
  noDepartment: string;
}) {
  const t = useTranslations("Dashboard.Resources");
  const rows = useExpandable(people);
  // Vùng vàng (cần thỏa thuận) không có danh sách riêng: ghi số ở đây, trước là dòng phụ của thẻ Quá tải.
  const notes = [
    people.length ? null : t("overloadEmpty"),
    needsAgreement > 0 ? t("overloadedDetail", { yellow: needsAgreement }) : null,
  ].filter(Boolean);

  return (
    <Panel title={t("overloadTitle")} description={notes.length ? notes.join(" · ") : undefined}>
      {people.length > 0 && (
        <>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("columns.person")}</TableHead>
                <TableHead className="text-right">{t("columns.maxDaily")}</TableHead>
                <TableHead className="hidden md:table-cell">{t("columns.firstOver")}</TableHead>
                <TableHead className="hidden sm:table-cell">{t("columns.weeksOver")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.shown.map((row) => (
                <TableRow key={row.person.id}>
                  <TableCell>
                    <PersonCell person={row.person} noDepartment={noDepartment} />
                  </TableCell>
                  <TableCell className="text-right">
                    <Badge variant="destructive" className="tabular-nums">
                      {row.maxDailyPercent}%
                    </Badge>
                  </TableCell>
                  <TableCell className="hidden md:table-cell">{row.firstOverDay ? formatDate(row.firstOverDay) : "—"}</TableCell>
                  <TableCell className="hidden text-xs whitespace-normal text-muted-foreground sm:table-cell">
                    {row.reasons.map((reason) => t(`reasons.${reason}`)).join(", ")}
                    {row.overWeeks.length > 0 && <> · {t("weeksOverValue", { count: row.overWeeks.length })}</>}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <ExpandButton list={rows} />
        </>
      )}
    </Panel>
  );
}

/** Chưa có việc: lọc theo phòng (kèm số người), 8 dòng đầu rồi mỗi lần xem thêm 20, khung cuộn riêng khi đã mở. */
function BenchPanel({ people, noDepartment }: { people: BenchPerson[]; noDepartment: string }) {
  const t = useTranslations("Dashboard.Resources");
  const [group, setGroup] = useState<string | null>(null);
  const groups = benchByDepartment(people, noDepartment);
  const rows = group === null ? people : people.filter(({ person }) => (person.department?.id ?? "none") === group);

  return (
    <Panel title={t("benchTitle")} description={people.length ? undefined : t("benchEmpty")}>
      {people.length > 0 && (
        <>
          {groups.length > 1 && (
            <div className="flex flex-wrap gap-1.5" role="group" aria-label={t("department")}>
              <BenchChip
                label={t("benchAll")}
                count={people.length}
                active={group === null}
                onClick={() => setGroup(null)}
              />
              {groups.map((item) => (
                <BenchChip
                  key={item.key}
                  label={item.label}
                  count={item.count}
                  active={group === item.key}
                  onClick={() => setGroup(item.key)}
                />
              ))}
            </div>
          )}
          <BenchList rows={rows} noDepartment={noDepartment} />
        </>
      )}
    </Panel>
  );
}

function BenchChip({
  label,
  count,
  active,
  onClick,
}: {
  label: string;
  count: number;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <Button variant={active ? "default" : "outline"} size="sm" aria-pressed={active} onClick={onClick}>
      {label}
      <span className={cn("tabular-nums", active ? "opacity-80" : "text-muted-foreground")}>{count}</span>
    </Button>
  );
}

/** 8 người đầu của nhóm đang chọn; danh sách đủ ở file Xuất Excel và trang Phân bổ nhân sự, không bung trên dashboard. */
function BenchList({ rows: people, noDepartment }: { rows: BenchPerson[]; noDepartment: string }) {
  const t = useTranslations("Dashboard.Resources");
  const shown = people.slice(0, PREVIEW_ROWS);
  const remaining = people.length - shown.length;

  return (
    <>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("columns.person")}</TableHead>
            <TableHead>{t("columns.skills")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {shown.map((row) => (
            <TableRow key={row.person.id}>
              <TableCell>
                <PersonCell person={row.person} noDepartment={noDepartment} />
              </TableCell>
              <TableCell>
                {row.skills.length ? (
                  <div className="flex flex-wrap gap-1">
                    {row.skills.map((skill) => (
                      <Badge key={skill} variant="outline">
                        {skill}
                      </Badge>
                    ))}
                  </div>
                ) : (
                  <span className="text-xs text-muted-foreground">{t("noSkills")}</span>
                )}
                {row.unscheduledMinutes > 0 && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    {t("unscheduled", {
                      hours: Math.round(row.unscheduledMinutes / 6) / 10,
                    })}
                  </p>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {remaining > 0 && <MoreFooter remaining={remaining} hint={t("benchExportHint")} />}
    </>
  );
}

function ExportButton({ query, disabled }: { query: ResourceQuery; disabled: boolean }) {
  const t = useTranslations("Dashboard.Resources");
  const errorMessage = useErrorMessage();
  const exporting = useMutation({
    mutationFn: () => downloadResourceExport(query),
    onSuccess: (file) => saveFile(file.blob, file.filename ?? `nguon-luc-${query.from}-${query.to}.xlsx`),
    onError: (error) => toast.error(t("exportFailed"), { description: errorMessage(error) }),
  });

  return (
    <Button variant="outline" disabled={disabled || exporting.isPending} onClick={() => exporting.mutate()}>
      <DownloadIcon data-icon="inline-start" />
      {exporting.isPending ? t("exporting") : t("export")}
    </Button>
  );
}
