"use client";

import { useState } from "react";
import {
  AlarmClockIcon,
  ArrowRightIcon,
  BanIcon,
  CircleCheckIcon,
  FlameIcon,
  GitBranchIcon,
  ListPlusIcon,
  MessageSquareIcon,
  PaperclipIcon,
  PencilLineIcon,
  RepeatIcon,
  RulerIcon,
  ShieldAlertIcon,
  ShuffleIcon,
  TargetIcon,
  TimerIcon,
  TimerResetIcon,
  Trash2Icon,
  UserRoundCogIcon,
  UserXIcon,
  type LucideIcon,
} from "lucide-react";
import { useFormatter, useNow, useTranslations } from "next-intl";
import { Bar, BarChart, Cell, Pie, PieChart, XAxis } from "recharts";
import { IconTile, type DomainTone } from "@/components/shared/icon-tile";
import { ErrorState } from "@/components/shared/states";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { formatDate, formatDateTime, todayIsoDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useProjectMembers } from "../hooks";
import { progressPercent } from "../rules";
import type { Project } from "../types";
import { useMetrics, useOverview, useRisks } from "../work-hooks";
import { cycleDisplay, estimateDirection, formatMinutes, percent } from "../work-rules";
import { BOARD_STATUSES, type Metrics, type Overview, type Risk, type TaskEvent, type TaskEventKind, type WorkloadZone } from "../work-types";
import { PersonChip, TASK_STATUS_TONE } from "./badges";
import { OverviewSkeleton } from "./project-skeletons";
import { SuggestAssigneeDialog } from "./suggest-assignee-dialog";

/** Nút phụ cạnh nội dung (vd "Giao lại"): viền và chữ màu chủ đạo để nhìn rõ là nút (hướng dẫn FE §7). */
const SECONDARY_ACTION =
  "border-primary/50 font-semibold text-primary hover:border-primary hover:bg-primary/10 hover:text-primary dark:border-primary/60 dark:text-primary";

const ZONE_BAR: Record<WorkloadZone, string> = { GREEN: "bg-success", YELLOW: "bg-pending", RED: "bg-destructive" };

type Navigate = (changes: Record<string, string | null>) => void;

/**
 * S3: tổng quan dự án. Hàng 4 thẻ số; trái: cảnh báo, tiến độ (donut trạng thái + giờ), chỉ số giao việc; phải: sprint
 * đang chạy, tải theo người (màu theo vùng), hoạt động gần đây. Thẻ số bằng 0 để nhạt, chỉ thẻ có vấn đề mới nổi.
 *
 * @param onNavigate đổi tab / tham số trên URL (bấm sprint → tab Sprint, bấm người → tab Lịch lọc theo người)
 */
export function OverviewTab({
  project,
  onOpenTask,
  onNavigate,
}: {
  project: Project;
  onOpenTask: (key: string) => void;
  onNavigate?: Navigate;
}) {
  const t = useTranslations("ProjectWork");
  const overview = useOverview(project.id);
  const risks = useRisks(project.id, project.can.editAnyTask);
  const metrics = useMetrics(project.id, project.can.viewTaskContent);
  const [reassigning, setReassigning] = useState<Risk | null>(null);

  if (overview.isPending) return <OverviewSkeleton />;
  if (overview.isError) return <ErrorState error={overview.error} onRetry={() => overview.refetch()} />;
  const o = overview.data;
  const total = BOARD_STATUSES.reduce((sum, status) => sum + (o.byStatus[status] ?? 0), 0);

  const cards: { label: string; value: number; icon: LucideIcon; tone: DomainTone; danger?: boolean }[] = [
    { label: t("cardUnassigned"), value: o.unassigned, icon: UserXIcon, tone: "project" },
    { label: t("cardHigh"), value: o.highPriority, icon: FlameIcon, tone: "approval" },
    { label: t("cardOverdue"), value: o.overdue, icon: AlarmClockIcon, tone: "neutral", danger: true },
    { label: t("cardBlocked"), value: o.blocked, icon: BanIcon, tone: "neutral", danger: true },
  ];

  return (
    <div className="grid gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map(({ label, value, icon, tone, danger }) => (
          <Card key={label} size="sm">
            <CardContent className="flex items-center gap-3">
              <IconTile
                icon={icon}
                tone={value === 0 ? "neutral" : tone}
                className={cn("size-11", value > 0 && danger && "bg-destructive/10 text-destructive")}
              />
              <div className="min-w-0">
                <p className="truncate text-sm text-muted-foreground">{label}</p>
                <p className={cn("text-3xl leading-tight font-semibold tabular-nums", value === 0 && "text-muted-foreground/70")}>
                  {value}
                </p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/*
        Hai cột luôn bằng đáy: khung "Hoạt động gần đây" có flex-basis 0 nên không đẩy chiều cao hàng, chỉ lấp phần còn
        lại của cột phải theo chiều cao cột trái (tối thiểu ~4 dòng), phần thừa cuộn bên trong khung.
      */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="grid content-start gap-4 lg:col-span-2">
          {project.can.editAnyTask && (
            <RisksCard risks={risks.data ?? []} onOpenTask={onOpenTask} onReassign={setReassigning} />
          )}
          <ProgressCard overview={o} total={total} />
          {project.can.viewTaskContent && metrics.data && <MetricsCard metrics={metrics.data} />}
        </div>
        <div className="flex flex-col gap-4">
          {o.activeSprint && (
            <SprintCard sprint={o.activeSprint} onOpen={onNavigate ? () => onNavigate({ tab: "sprint" }) : undefined} />
          )}
          <WorkloadCard project={project} overview={o} onNavigate={onNavigate} />
          {o.recentEvents.length > 0 && (
            <Card className="lg:min-h-72 lg:flex-1 lg:basis-0">
              <CardHeader>
                <CardTitle>{t("activityTitle")}</CardTitle>
              </CardHeader>
              <CardContent className="max-h-96 min-h-0 flex-1 overflow-y-auto px-2 lg:max-h-none">
                <ul className="grid gap-0.5 text-sm">
                  {o.recentEvents.map((event) => (
                    <ActivityRow key={event.id} event={event} onOpenTask={onOpenTask} />
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {reassigning && (
        <SuggestAssigneeDialog project={project} taskId={reassigning.taskId} taskKey={reassigning.key} onClose={() => setReassigning(null)} />
      )}
    </div>
  );
}

function RisksCard({
  risks,
  onOpenTask,
  onReassign,
}: {
  risks: Risk[];
  onOpenTask: (key: string) => void;
  onReassign: (risk: Risk) => void;
}) {
  const t = useTranslations("ProjectWork");
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ShieldAlertIcon className="size-4 text-warning" aria-hidden /> {t("risksTitle")}
          {risks.length > 0 && (
            <span className="rounded-full bg-warning/10 px-2 text-xs font-semibold text-warning tabular-nums">{risks.length}</span>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {risks.length === 0 ? (
          <p className="flex items-center gap-2 rounded-lg bg-success/10 px-3 py-2.5 text-sm text-success">
            <CircleCheckIcon className="size-4" aria-hidden /> {t("noRisks")}
          </p>
        ) : (
          <ul className="divide-y">
            {risks.map((risk) => (
              <li key={risk.taskId} className="-mx-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-md px-2 py-2.5 text-sm transition-colors hover:bg-muted/50">
                <span className="flex flex-wrap gap-1">
                  {risk.codes.map((code) => (
                    <span
                      key={code}
                      className={cn(
                        "inline-flex h-5 items-center rounded-full px-2 text-xs font-medium whitespace-nowrap",
                        risk.high ? "bg-destructive/10 text-destructive" : "bg-warning/10 text-warning",
                      )}
                    >
                      {t(`risk.${code}`)}
                    </span>
                  ))}
                </span>
                <button
                  type="button"
                  className="font-mono text-xs font-medium text-primary hover:underline"
                  onClick={() => onOpenTask(risk.key)}
                >
                  {risk.key}
                </button>
                <button
                  type="button"
                  className="min-w-40 flex-1 truncate text-left font-medium hover:text-primary hover:underline"
                  onClick={() => onOpenTask(risk.key)}
                >
                  {risk.title}
                </button>
                <PersonChip person={risk.assignee} />
                {risk.dueDate && <span className="text-xs text-muted-foreground">{t("dueOn", { date: formatDate(risk.dueDate) })}</span>}
                <Button size="sm" variant="outline" className={SECONDARY_ACTION} onClick={() => onReassign(risk)}>
                  {t("reassign")}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

/** Donut trạng thái việc (màu cố định `TASK_STATUS_TONE`) + giờ ước lượng / đã log / còn lại. */
function ProgressCard({ overview: o, total }: { overview: Overview; total: number }) {
  const t = useTranslations("ProjectWork");
  const parts = BOARD_STATUSES.map((status) => ({
    key: status,
    label: t(`status.${status}`),
    value: o.byStatus[status] ?? 0,
    color: TASK_STATUS_TONE[status].chart,
  }));
  const shown = parts.filter((part) => part.value > 0);
  const config = Object.fromEntries(parts.map((part) => [part.key, { label: part.label, color: part.color }])) satisfies ChartConfig;
  const hoursMax = Math.max(1, o.estimateMinutes, o.loggedMinutes + o.remainingMinutes);
  const hours = [
    { key: "estimate", label: t("hoursEstimate"), minutes: o.estimateMinutes, bar: "bg-muted-foreground/40" },
    { key: "logged", label: t("hoursLogged"), minutes: o.loggedMinutes, bar: "bg-primary" },
    { key: "remaining", label: t("hoursRemaining"), minutes: o.remainingMinutes, bar: "bg-info/50" },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("statusTitle")}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:items-center">
        <div className="grid items-center gap-4 sm:grid-cols-[9rem_minmax(0,1fr)]">
          <div className="relative mx-auto aspect-square w-36">
            {total > 0 ? (
              <ChartContainer config={config} className="aspect-square w-full" role="img" aria-label={t("statusTitle")}>
                <PieChart>
                  <ChartTooltip content={<ChartTooltipContent hideLabel nameKey="key" />} />
                  <Pie
                    data={shown}
                    dataKey="value"
                    nameKey="key"
                    innerRadius="68%"
                    outerRadius="100%"
                    paddingAngle={shown.length > 1 ? 2 : 0}
                    cornerRadius={3}
                    stroke="var(--card)"
                    strokeWidth={2}
                    isAnimationActive={false}
                  >
                    {shown.map((part) => (
                      <Cell key={part.key} fill={part.color} />
                    ))}
                  </Pie>
                </PieChart>
              </ChartContainer>
            ) : (
              <div className="size-full rounded-full border-[14px] border-muted" />
            )}
            <div className="pointer-events-none absolute inset-0 grid place-content-center text-center">
              <span className="text-2xl leading-none font-semibold tabular-nums">{progressPercent(o.byStatus.DONE ?? 0, total)}%</span>
              <span className="mt-1 text-xs text-muted-foreground">{t("progressDone")}</span>
            </div>
          </div>
          <ul className="grid gap-2 text-sm">
            {parts.map((part) => (
              <li key={part.key} className="flex items-center gap-2">
                <span className={cn("size-2.5 shrink-0 rounded-full", TASK_STATUS_TONE[part.key].dot)} aria-hidden />
                <span className="min-w-0 flex-1 truncate text-muted-foreground">{part.label}</span>
                <span className="font-semibold tabular-nums">{part.value}</span>
              </li>
            ))}
          </ul>
        </div>
        <dl className="grid gap-3 text-sm">
          {hours.map((row) => (
            <div key={row.key} className="grid gap-1.5">
              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-muted-foreground">{row.label}</dt>
                <dd className="font-semibold tabular-nums">{formatMinutes(row.minutes)}</dd>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-muted">
                <div className={cn("h-full rounded-full", row.bar)} style={{ width: `${percent(row.minutes, hoursMax)}%` }} />
              </div>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  );
}

function SprintCard({ sprint, onOpen }: { sprint: NonNullable<Overview["activeSprint"]>; onOpen?: () => void }) {
  const t = useTranslations("ProjectWork");
  const today = todayIsoDate();
  const daysLeft = Math.round((Date.parse(`${sprint.endDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
  const done = progressPercent(sprint.doneCount, sprint.taskCount);
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <RepeatIcon className="size-4 text-primary" aria-hidden /> {sprint.name}
        </CardTitle>
        {onOpen && (
          <CardAction>
            <Button size="sm" variant="ghost" onClick={onOpen}>
              {t("viewSprint")} <ArrowRightIcon className="transition-transform group-hover/button:translate-x-0.5" />
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="grid gap-2.5 text-sm">
        <p className="flex flex-wrap items-center justify-between gap-2 text-muted-foreground">
          <span>
            {formatDate(sprint.startDate)} – {formatDate(sprint.endDate)}
          </span>
          <span className={cn("font-medium", daysLeft < 0 ? "text-destructive" : "text-foreground")}>
            {daysLeft < 0 ? t("sprintLate", { count: -daysLeft }) : t("sprintDaysLeft", { count: daysLeft })}
          </span>
        </p>
        <div className="h-2 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-success" style={{ width: `${done}%` }} />
        </div>
        <p className="flex justify-between">
          <span>{t("sprintDone", { done: sprint.doneCount, total: sprint.taskCount })}</span>
          <span className="font-semibold tabular-nums">{done}%</span>
        </p>
      </CardContent>
    </Card>
  );
}

/** Tải theo người: thanh dài theo giờ còn lại, màu theo vùng tải chung 4 tuần tới (giống tab Thành viên). */
function WorkloadCard({ project, overview: o, onNavigate }: { project: Project; overview: Overview; onNavigate?: Navigate }) {
  const t = useTranslations("ProjectWork");
  const members = useProjectMembers(project.id, project.closedOn ?? undefined);
  const zones = new Map((members.data ?? []).map((member) => [member.employee.id, member.zone]));
  const maxLoad = Math.max(1, ...o.workload.map((row) => row.remainingMinutes));
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("workloadTitle")}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-1">
        {o.workload.length === 0 && <p className="text-sm text-muted-foreground">{t("noWorkload")}</p>}
        {o.workload.map((row) => {
          const zone = zones.get(row.person.id) ?? null;
          const body = (
            <>
              <span className="flex items-center justify-between gap-2">
                <PersonChip person={row.person} />
                <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                  {t("workloadRow", { tasks: row.openTasks, hours: formatMinutes(row.remainingMinutes) })}
                </span>
              </span>
              <span className="block h-1.5 overflow-hidden rounded-full bg-muted">
                <span
                  className={cn("block h-full rounded-full", zone ? ZONE_BAR[zone] : "bg-primary")}
                  style={{ width: `${percent(row.remainingMinutes, maxLoad)}%` }}
                />
              </span>
            </>
          );
          return onNavigate ? (
            <button
              key={row.person.id}
              type="button"
              className="grid gap-1.5 rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              onClick={() => onNavigate({ tab: "timeline", person: row.person.id, from: null, zoom: null })}
            >
              {body}
            </button>
          ) : (
            <div key={row.person.id} className="grid gap-1.5 px-2 py-1.5 text-sm">
              {body}
            </div>
          );
        })}
        {onNavigate && o.workload.length > 0 && <p className="px-2 pt-1 text-xs text-muted-foreground">{t("workloadHint")}</p>}
      </CardContent>
    </Card>
  );
}

/**
 * Chỉ số 12 tuần (ProjectInsightService.metrics). Cách đọc từng số nằm ở chú thích khi rê chuột, vì số dễ hiểu nhầm: thời gian
 * hoàn thành là giờ đồng hồ (cả đêm, ngày nghỉ) nên hiện theo ngày; sai số ước lượng có dấu (âm = làm ít hơn ước lượng).
 */
function MetricsCard({ metrics }: { metrics: Metrics }) {
  const t = useTranslations("ProjectWork");
  const format = useFormatter();
  const number = (value: number) => format.number(value, { maximumFractionDigits: 1 });
  const cycle = metrics.avgCycleHours == null ? null : cycleDisplay(metrics.avgCycleHours);
  const estimate = metrics.estimateErrorRate;
  const estimatePercent = estimate == null ? 0 : Math.round(Math.abs(estimate) * 100);
  const direction = estimate == null ? null : estimateDirection(estimate);
  const tiles: { key: string; label: string; value: string; hint: string; icon: LucideIcon }[] = [
    {
      key: "cycle",
      label: t("metricCycle"),
      value: cycle == null ? "—" : t(cycle.unit === "days" ? "daysValue" : "hoursValue", { value: number(cycle.value) }),
      hint: t("metricCycleHint"),
      icon: TimerIcon,
    },
    {
      key: "onTime",
      label: t("metricOnTime"),
      value: metrics.onTimeRate == null ? "—" : `${Math.round(metrics.onTimeRate * 100)}%`,
      hint: t("metricOnTimeHint"),
      icon: TargetIcon,
    },
    {
      key: "estimate",
      label: t("metricEstimate"),
      value: direction == null ? "—" : direction === "match" ? "≈ 0%" : `${direction === "over" ? "+" : "−"}${estimatePercent}%`,
      hint: direction == null ? t("metricEstimateHint") : t(`metricEstimateDir.${direction}`),
      icon: RulerIcon,
    },
    { key: "reassign", label: t("metricReassign"), value: String(metrics.reassignCount), hint: t("metricReassignHint"), icon: ShuffleIcon },
  ];
  const data = metrics.throughput.map((week) => ({ label: formatDate(week.weekStart).slice(0, 5), completed: week.completed }));
  const config = { completed: { label: t("metricThroughput"), color: "var(--chart-1)" } } satisfies ChartConfig;
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("metricsTitle")}</CardTitle>
        {metrics.from && <CardDescription>{t("metricsWindow", { from: formatDate(metrics.from) })}</CardDescription>}
      </CardHeader>
      <CardContent className="grid gap-5 md:grid-cols-2">
        <dl className="grid grid-cols-2 gap-3">
          {tiles.map(({ key, label, value, hint, icon }) => (
            <div key={key} className="flex items-start gap-2.5 rounded-lg border p-3" title={hint}>
              <IconTile icon={icon} tone="project" className="size-8" />
              <div className="min-w-0">
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="text-lg font-semibold tabular-nums">{value}</dd>
              </div>
            </div>
          ))}
        </dl>
        <div className="grid content-start gap-2">
          <p className="text-sm text-muted-foreground">{t("metricThroughput")}</p>
          <ChartContainer config={config} className="aspect-auto h-36 w-full" aria-label={t("metricThroughput")}>
            <BarChart data={data} margin={{ top: 4, left: 0, right: 0, bottom: 0 }}>
              <XAxis dataKey="label" tickLine={false} axisLine={false} interval="preserveStartEnd" fontSize={11} />
              <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
              <Bar dataKey="completed" fill="var(--color-completed)" radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
            </BarChart>
          </ChartContainer>
        </div>
      </CardContent>
    </Card>
  );
}

const EVENT_ICON: Partial<Record<TaskEventKind, LucideIcon>> = {
  CREATED: ListPlusIcon,
  STATUS_CHANGED: ArrowRightIcon,
  ASSIGNEE_CHANGED: UserRoundCogIcon,
  DUE_CHANGED: AlarmClockIcon,
  START_CHANGED: AlarmClockIcon,
  ESTIMATE_CHANGED: TimerResetIcon,
  REMAINING_CHANGED: TimerResetIcon,
  LINK_ADDED: GitBranchIcon,
  LINK_REMOVED: GitBranchIcon,
  ATTACHMENT_ADDED: PaperclipIcon,
  ATTACHMENT_REMOVED: Trash2Icon,
  COMMENTED: MessageSquareIcon,
  WORK_LOGGED: TimerIcon,
};

/** Chữ mô tả một sự kiện ("đổi trạng thái Chưa làm → Đang làm"), dùng chung cho dòng lịch sử và dòng hoạt động. */
function useEventAction() {
  const t = useTranslations("ProjectWork");
  return (event: TaskEvent) => {
    if (event.kind === "ATTACHMENT_ADDED") return t("event.ATTACHMENT_ADDED", { to: event.to ?? "—" });
    if (event.kind === "ATTACHMENT_REMOVED") return t("event.ATTACHMENT_REMOVED", { from: event.from ?? "—" });
    const status = (value: string | null) =>
      value && value in STATUS_LABEL_KEYS ? t(`status.${value as keyof typeof STATUS_LABEL_KEYS}`) : (value ?? "—");
    const useStatus = event.kind === "STATUS_CHANGED";
    const label = event.kind === "BASELINE_SET" && event.note === "reassigned" ? "baselineRetaken" : (`event.${event.kind}` as const);
    // Ngày đổi (hạn, ngày bắt đầu) lưu dạng yyyy-MM-dd: hiện theo kiểu ngày Việt Nam.
    const value = (raw: string | null) => (useStatus ? status(raw) : raw && ISO_DATE.test(raw) ? formatDate(raw) : (raw ?? "—"));
    return t(label, { from: value(event.from), to: value(event.to) });
  };
}

/** Một dòng lịch sử trong chi tiết việc. */
/**
 * Một dòng hoạt động. `stacked` (hộp thoại chi tiết việc, cột hẹp): avatar bên trái, giờ nằm dưới nội dung, để mọi dòng
 * cùng một dáng thay vì giờ lúc cùng hàng lúc rớt dòng.
 */
export function EventLine({
  event,
  showKey,
  onOpenTask,
  stacked = false,
}: {
  event: TaskEvent;
  showKey?: boolean;
  onOpenTask?: (key: string) => void;
  stacked?: boolean;
}) {
  const t = useTranslations("ProjectWork");
  const action = useEventAction();
  const time = <time dateTime={event.occurredAt} className="text-xs text-muted-foreground">{formatDateTime(event.occurredAt)}</time>;
  if (stacked) {
    return (
      <li className="flex gap-2.5">
        <UserAvatar name={event.actor?.fullName ?? t("system")} seed={event.actor?.id ?? "system"} imageUrl={event.actor?.avatarUrl} size="sm" className="mt-0.5 shrink-0" />
        <div className="grid min-w-0 gap-0.5">
          <span>
            <span className="font-medium">{event.actor?.fullName ?? t("system")}</span>{" "}
            <span className="text-muted-foreground">{action(event)}</span>
            {event.kind === "BASELINE_CHANGED" && event.note ? (
              <span className="min-w-0 wrap-break-word whitespace-pre-wrap"> {event.note}</span>
            ) : null}
          </span>
          {time}
        </div>
      </li>
    );
  }
  return (
    <li className="flex flex-wrap items-baseline gap-x-2">
      <span>
        <span className="font-medium">{event.actor?.fullName ?? t("system")}</span>{" "}
        <span className="text-muted-foreground">{action(event)}</span>
        {event.kind === "BASELINE_CHANGED" && event.note ? (
          <span className="min-w-0 wrap-break-word whitespace-pre-wrap"> {event.note}</span>
        ) : null}
        {showKey && (
          <>
            {" "}
            <button type="button" className="font-mono text-xs text-primary hover:underline" onClick={() => onOpenTask?.(event.taskKey)}>
              {event.taskKey}
            </button>
          </>
        )}
      </span>
      <span className="ml-auto">{time}</span>
    </li>
  );
}

/**
 * Một dòng hoạt động ở tổng quan: cả dòng bấm được (mở việc), avatar + icon loại sự kiện, chữ tối đa 2 dòng, giờ tương
 * đối bên phải ("2 giờ trước"); rê chuột vào giờ thấy ngày giờ đầy đủ.
 */
function ActivityRow({ event, onOpenTask }: { event: TaskEvent; onOpenTask: (key: string) => void }) {
  const t = useTranslations("ProjectWork");
  const action = useEventAction();
  const format = useFormatter();
  const now = useNow({ updateInterval: 60_000 });
  const Icon = EVENT_ICON[event.kind] ?? PencilLineIcon;
  return (
    <li>
      <button
        type="button"
        onClick={() => onOpenTask(event.taskKey)}
        className="group/row flex w-full items-start gap-3 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <span className="relative mt-0.5 shrink-0">
          <UserAvatar name={event.actor?.fullName ?? t("system")} seed={event.actor?.id ?? "system"} imageUrl={event.actor?.avatarUrl} size="sm" />
          <span className="absolute -right-1 -bottom-1 flex size-4 items-center justify-center rounded-full border bg-card text-muted-foreground">
            <Icon className="size-2.5" aria-hidden />
          </span>
        </span>
        <span className="line-clamp-2 min-w-0 flex-1">
          <span className="font-medium">{event.actor?.fullName ?? t("system")}</span>{" "}
          <span className="text-muted-foreground">{action(event)}</span>{" "}
          <span className="font-mono text-xs text-primary group-hover/row:underline">{event.taskKey}</span>
        </span>
        <time
          dateTime={event.occurredAt}
          title={formatDateTime(event.occurredAt)}
          className="mt-0.5 shrink-0 text-xs whitespace-nowrap text-muted-foreground"
        >
          {format.relativeTime(new Date(event.occurredAt), now)}
        </time>
      </button>
    </li>
  );
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const STATUS_LABEL_KEYS = { TODO: 1, IN_PROGRESS: 1, IN_REVIEW: 1, DONE: 1, CANCELLED: 1 };
