"use client";

import Link from "next/link";
import { ArrowRightIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, XAxis, YAxis } from "recharts";
import { EmptyState, ErrorState } from "@/components/shared/states";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDate, formatNumber } from "@/lib/format";
import { useMyDashboard } from "../hooks";
import { leaveParts, OTHER_COLOR, SERIES_COLORS, weekAverage } from "../rules";
import type { MyDashboard, MyWeek } from "../types";
import { BlockSection, Panel } from "./block-section";
import { percentRow } from "./resource-charts";

/**
 * Tab Của tôi: phân tích cá nhân bằng biểu đồ. Tải theo tuần (4 tuần qua theo giờ log, 8 tuần tới theo kế hoạch), phép năm
 * chia đoạn, dự án đang tham gia. Số trong ngày (giờ vào, đơn chờ, phiếu lương) ở trang chủ, không lặp ở đây.
 */
export function MyTab() {
  const t = useTranslations("Dashboard.Me");
  const query = useMyDashboard();

  return (
    <BlockSection title={t("title")}>
      {query.isPending ? (
        <div className="grid gap-3">
          <Skeleton className="h-72 rounded-xl" />
          <div className="grid gap-3 lg:grid-cols-2">
            <Skeleton className="h-40 rounded-xl" />
            <Skeleton className="h-40 rounded-xl" />
          </div>
        </div>
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      ) : !query.data.leave ? (
        <EmptyState className="border border-dashed" title={t("noProfile")} />
      ) : (
        <MyView data={query.data} />
      )}
    </BlockSection>
  );
}

function MyView({ data }: { data: MyDashboard }) {
  return (
    <div className="grid gap-3">
      <WeeklyLoadPanel weeks={data.weeks} />
      <div className="grid gap-3 lg:grid-cols-2 lg:items-start">
        <LeavePanel leave={data.leave!} />
        <ProjectsPanel data={data} />
      </div>
    </div>
  );
}

/** Cột theo tuần: tuần đã qua là thực tế (giờ log), từ tuần này là kế hoạch; vạch 100% là đủ việc. */
function WeeklyLoadPanel({ weeks }: { weeks: MyWeek[] }) {
  const t = useTranslations("Dashboard.Me");
  const tResources = useTranslations("Dashboard.Resources");
  const config = {
    actual: { label: tResources("series.actual"), color: "var(--chart-2)" },
    planned: { label: tResources("series.planned"), color: "var(--chart-1)" },
  } satisfies ChartConfig;
  const firstPlanned = weeks.findIndex((week) => week.actualPercent === null && week.plannedPercent !== null);
  const rows = weeks.map((week, index) => ({
    label: index === firstPlanned ? t("thisWeek") : formatDate(week.weekStart).slice(0, 5),
    actual: week.actualPercent,
    planned: week.plannedPercent,
  }));
  const past = weekAverage(weeks.map((week) => week.actualPercent));
  const next = weekAverage(weeks.map((week) => week.plannedPercent));
  // Mốc trục cố định theo bước 25% (tới ít nhất 100%): cả khi mọi tuần bằng 0 trục và vạch 100% vẫn hiện.
  const peak = Math.max(100, ...weeks.map((week) => Math.max(week.actualPercent ?? 0, week.plannedPercent ?? 0)));
  const max = Math.ceil(peak / 25) * 25;
  const ticks = Array.from({ length: max / 25 + 1 }, (_, index) => index * 25);

  return (
    <Panel
      title={t("loadTitle")}
      actions={
        <dl className="flex gap-6 text-right">
          <div>
            <dt className="text-xs text-muted-foreground">{t("loadPast")}</dt>
            <dd className="text-xl font-semibold tabular-nums">{past === null ? "—" : `${past}%`}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">{t("loadNext")}</dt>
            <dd className="text-xl font-semibold tabular-nums">{next === null ? "—" : `${next}%`}</dd>
          </div>
        </dl>
      }
    >
      <div className="grid gap-2">
        <ChartContainer config={config} className="aspect-auto h-56 w-full">
          <BarChart data={rows} margin={{ left: 0, right: 8, top: 8 }}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="label" tickLine={false} axisLine={false} interval={0} fontSize={11} />
            <YAxis
              tickLine={false}
              axisLine={false}
              width={40}
              domain={[0, max]}
              ticks={ticks}
              tickFormatter={(value) => `${value}%`}
            />
            <ChartTooltip cursor={{ fillOpacity: 0.4 }} content={<ChartTooltipContent formatter={percentRow(config)} />} />
            <ReferenceLine y={100} stroke="var(--muted-foreground)" strokeDasharray="4 4" />
            <Bar isAnimationActive={false} dataKey="actual" stackId="week" fill="var(--color-actual)" radius={[4, 4, 0, 0]} maxBarSize={36} />
            <Bar isAnimationActive={false} dataKey="planned" stackId="week" radius={[4, 4, 0, 0]} maxBarSize={36}>
              {rows.map((row) => (
                <Cell
                  key={row.label}
                  fill={row.planned !== null && row.planned > 100 ? "var(--destructive)" : "var(--color-planned)"}
                />
              ))}
            </Bar>
          </BarChart>
        </ChartContainer>
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <li className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-chart-2" aria-hidden />
            {t("legendActual")}
          </li>
          <li className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-chart-1" aria-hidden />
            {t("legendPlanned")}
          </li>
          <li className="flex items-center gap-1.5">
            <span className="h-0 w-4 border-t border-dashed border-muted-foreground" aria-hidden />
            {t("legendFull")}
          </li>
        </ul>
      </div>
    </Panel>
  );
}

const LEAVE_COLORS = {
  used: SERIES_COLORS[0],
  held: SERIES_COLORS[1],
  available: SERIES_COLORS[2],
  notYet: OTHER_COLOR,
} as const;

/** Một thanh đủ số ngày phép cả năm, chia: đã dùng / đang giữ cho đơn chờ / còn dùng được / chưa được cộng. */
function LeavePanel({ leave }: { leave: NonNullable<MyDashboard["leave"]> }) {
  const t = useTranslations("Dashboard.Me");
  const parts = leaveParts(leave);
  const total = Number(leave.annualDays);

  return (
    <Panel title={t("leaveTitle", { year: leave.year })}>
      <div className="grid gap-3">
        <div className="flex items-baseline gap-2">
          <span className="text-3xl font-semibold tracking-tight tabular-nums">{formatNumber(Number(leave.available))}</span>
          <span className="text-sm text-muted-foreground">{t("leaveAvailable")}</span>
        </div>
        <div
          className="flex h-3 overflow-hidden rounded-full bg-muted"
          role="img"
          aria-label={parts.map((part) => `${t(`leaveParts.${part.key}`)} ${formatNumber(part.days)}`).join(", ")}
        >
          {parts
            .filter((part) => part.days > 0)
            .map((part) => (
              <div
                key={part.key}
                className="h-full"
                style={{ width: `${total > 0 ? (part.days / total) * 100 : 0}%`, background: LEAVE_COLORS[part.key] }}
              />
            ))}
        </div>
        <ul className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-muted-foreground sm:grid-cols-4">
          {parts.map((part) => (
            <li key={part.key} className="flex items-center gap-1.5">
              <span className="size-2.5 shrink-0 rounded-sm" style={{ background: LEAVE_COLORS[part.key] }} aria-hidden />
              {t(`leaveParts.${part.key}`)}
              <span className="font-medium text-foreground tabular-nums">{formatNumber(part.days)}</span>
            </li>
          ))}
        </ul>
        <p className="text-xs text-muted-foreground">{t("leaveTotal", { total: formatNumber(total) })}</p>
      </div>
    </Panel>
  );
}

function ProjectsPanel({ data }: { data: MyDashboard }) {
  const t = useTranslations("Dashboard.Me");

  return (
    <Panel
      title={t("projectsTitle")}
      description={data.projects.length ? t("allocatedToday", { percent: data.allocatedPercent }) : t("noProject")}
      actions={
        <Link href="/my-work" className={buttonVariants({ variant: "ghost", size: "sm" })}>
          {t("openMyWork")}
          <ArrowRightIcon data-icon="inline-end" />
        </Link>
      }
    >
      {data.projects.length > 0 && (
        <ul className="grid min-w-0 grid-cols-1 gap-3">
          {data.projects.map((project, index) => (
            <li key={project.projectId} className="grid min-w-0 gap-1">
              <div className="flex min-w-0 items-center justify-between gap-2 text-sm">
                <span className="min-w-0 flex-1 truncate">
                  <span className="font-medium">{project.code}</span>
                  {project.name && <span className="text-muted-foreground"> · {project.name}</span>}
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  <Badge variant="outline">{t(`role.${project.role}`)}</Badge>
                  <span className="w-10 text-right tabular-nums">{project.percent}%</span>
                </span>
              </div>
              <div className="h-2 rounded-full bg-muted" aria-hidden>
                <div
                  className="h-2 rounded-full"
                  style={{
                    width: `${Math.min(project.percent, 100)}%`,
                    background: SERIES_COLORS[index % SERIES_COLORS.length],
                  }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
