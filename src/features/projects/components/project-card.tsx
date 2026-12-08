"use client";

import Link from "next/link";
import { AlarmClockIcon, BanknoteIcon, UsersIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { UserAvatar } from "@/components/shared/user-avatar";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { cardProgress, type CardProgress } from "../rules";
import type { ProjectListItem } from "../types";
import { HEALTH_TONE, HealthChip } from "./health-chip";
import { ProjectRoleBadge, ProjectStatusBadge } from "./project-badges";

/**
 * Thẻ một dự án ở danh sách `/projects`: thông tin chung (ai cũng xem được) và tiến độ việc (chỉ người được xem số liệu
 * của dự án). Cả thẻ bấm được nhờ link tên dự án phủ toàn thẻ; chip sức khoẻ nằm trên lớp đó để vẫn rê chuột xem luật.
 */
export function ProjectCard({ project, today }: { project: ProjectListItem; today: string }) {
  const t = useTranslations("Projects.List");
  const tColumns = useTranslations("Projects.Columns");
  const progress = cardProgress(project);

  return (
    <article className="relative flex h-full w-full min-w-0 flex-col gap-3 rounded-xl border bg-card p-4 shadow-xs transition-colors focus-within:border-primary hover:border-primary/60">
      <div className="flex items-start justify-between gap-2">
        <span className="flex min-w-0 items-center gap-2 pt-0.5">
          <span className="font-mono text-xs text-muted-foreground">{project.code}</span>
          {project.myRole && <ProjectRoleBadge role={project.myRole} />}
        </span>
        <ProjectStatusBadge project={project} today={today} />
      </div>

      <h3 className="line-clamp-2 text-base leading-snug font-semibold">
        <Link
          href={`/projects/${project.code}`}
          className="outline-none after:absolute after:inset-0 after:rounded-xl after:content-['']"
        >
          {project.name}
        </Link>
      </h3>

      <div className="flex flex-col gap-1.5 text-sm text-muted-foreground">
        <span className="flex min-w-0 items-center gap-2">
          {project.pm ? (
            <>
              <UserAvatar name={project.pm.fullName} seed={project.pm.id} imageUrl={project.pm.avatarUrl} size="sm" />
              <span className="shrink-0 text-foreground">{project.pm.fullName}</span>
            </>
          ) : (
            <span className="shrink-0">{t("pmLabel")}: —</span>
          )}
          {project.ownerDepartment && (
            <span className="min-w-0 truncate" title={project.ownerDepartment.name}>
              · {project.ownerDepartment.name}
            </span>
          )}
        </span>
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="whitespace-nowrap">
            <time dateTime={project.startDate}>{formatDate(project.startDate)}</time>
            {" – "}
            {project.endDate ? <time dateTime={project.endDate}>{formatDate(project.endDate)}</time> : tColumns("noEndDate")}
          </span>
          <span className="flex items-center gap-1 whitespace-nowrap">
            <UsersIcon className="size-3.5" aria-hidden /> {t("members", { count: project.memberCount })}
          </span>
          {project.billable && (
            <span className="flex items-center gap-1 whitespace-nowrap">
              <BanknoteIcon className="size-3.5" aria-hidden /> {tColumns("billable")}
            </span>
          )}
        </span>
      </div>

      <div className="mt-auto border-t pt-3">
        <ProgressBlock progress={progress} />
      </div>
    </article>
  );
}

/** Khối tiến độ cao cố định để các thẻ trong một hàng bằng nhau dù có hay không có số liệu. */
function ProgressBlock({ progress }: { progress: CardProgress | null }) {
  const t = useTranslations("Projects.List");
  if (!progress) {
    return <p className="flex min-h-12 items-center text-xs text-muted-foreground">{t("progressHidden")}</p>;
  }
  if (progress.total === 0) {
    return <p className="flex min-h-12 items-center text-sm text-muted-foreground">{t("noTasks")}</p>;
  }
  return (
    <div className="flex min-h-12 flex-col justify-center gap-2">
      <div className="flex items-center gap-3">
        <ProgressBar progress={progress} className="flex-1" />
        <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
          {t("progressTasks", { done: progress.done, total: progress.total })} ·{" "}
          <span className="font-semibold text-foreground">{progress.percent}%</span>
        </span>
      </div>
      {(progress.health || progress.overdue > 0) && (
        <div className="relative z-10 flex items-center gap-2 text-xs">
          {progress.health && <HealthChip health={progress.health} />}
          {progress.overdue > 0 && (
            <span className="flex items-center gap-1 text-muted-foreground">
              <AlarmClockIcon className="size-3.5" aria-hidden />
              {t("overdueTasks", { count: progress.overdue })}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

/** Thanh % việc xong, màu theo sức khoẻ (dự án đóng hoặc không còn việc mở: màu chính). */
export function ProgressBar({ progress, className }: { progress: CardProgress; className?: string }) {
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={progress.percent}
      className={cn("h-2 overflow-hidden rounded-full bg-muted", className)}
    >
      <div
        className={cn("h-full rounded-full", progress.health ? HEALTH_TONE[progress.health].bar : "bg-primary")}
        style={{ width: `${progress.percent}%` }}
      />
    </div>
  );
}
