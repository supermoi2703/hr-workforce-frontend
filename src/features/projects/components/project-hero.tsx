"use client";

import type { ReactNode } from "react";
import { AlarmClockIcon, FolderKanbanIcon, ListChecksIcon, RepeatIcon, UsersIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { HeroBanner, HeroBannerBadge, type HeroBannerStat } from "@/components/shared/hero-banner";
import { UserAvatar } from "@/components/shared/user-avatar";
import { formatDate, todayIsoDate } from "@/lib/format";
import { deadlineState, progressPercent, projectHealth } from "../rules";
import type { Project, ProjectMember } from "../types";
import { useOverview } from "../work-hooks";
import { BOARD_STATUSES } from "../work-types";
import { HealthChip } from "./health-chip";

const MAX_AVATARS = 5;

/**
 * Băng đầu trang chi tiết dự án (khối màu đặc duy nhất của trang, tone `project`): tên, mã, trạng thái, vai trò của tôi,
 * sức khoẻ; PM, loại, thời gian; % tiến độ và số phụ; avatar người đang làm. Số liệu lấy từ tổng quan (dùng chung cache
 * với tab Tổng quan); người không xem được tổng quan chỉ thấy phần thông tin.
 */
export function ProjectHero({
  project,
  members,
  actions,
}: {
  project: Project;
  members: ProjectMember[] | undefined;
  actions?: ReactNode;
}) {
  const t = useTranslations("Projects.Hero");
  const tStatus = useTranslations("Projects.statuses");
  const tDeadline = useTranslations("Projects.deadline");
  const tRole = useTranslations("Projects.roles");
  const tType = useTranslations("Projects.types");
  const tColumns = useTranslations("Projects.Columns");
  const today = todayIsoDate();
  const overview = useOverview(project.id, project.can.viewTaskContent || project.can.viewAllocation);
  const o = overview.data;

  const deadline = deadlineState(project, today);
  const total = o ? BOARD_STATUSES.reduce((sum, status) => sum + (o.byStatus[status] ?? 0), 0) : 0;
  const done = o?.byStatus.DONE ?? 0;
  const health = o ? projectHealth({ open: total - done, overdue: o.overdue, closed: project.status === "CLOSED" }) : null;

  const stats: HeroBannerStat[] = o
    ? [
        { key: "open", icon: ListChecksIcon, label: t("open", { count: total - done }) },
        { key: "overdue", icon: AlarmClockIcon, label: t("overdue", { count: o.overdue }) },
        { key: "members", icon: UsersIcon, label: t("members", { count: project.memberCount }) },
        ...(o.activeSprint
          ? [{ key: "sprint", icon: RepeatIcon, label: t("sprint", { name: o.activeSprint.name, done: o.activeSprint.doneCount, total: o.activeSprint.taskCount }) }]
          : []),
      ]
    : [{ key: "members", icon: UsersIcon, label: t("members", { count: project.memberCount }) }];

  return (
    <HeroBanner
      tone="project"
      icon={FolderKanbanIcon}
      className="rounded-xl"
      path={[
        { key: "list", label: t("path"), href: "/projects" },
        { key: "code", label: project.code },
      ]}
      title={project.name}
      badges={
        <span className="flex flex-wrap items-center gap-1.5">
          <HeroBannerBadge>{deadline ? tDeadline(deadline) : tStatus(project.status)}</HeroBannerBadge>
          {project.myRole && <HeroBannerBadge>{tRole(project.myRole)}</HeroBannerBadge>}
          {health && <HealthChip health={health} onHero />}
        </span>
      }
      description={
        <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
          {project.pm && (
            <span className="inline-flex items-center gap-1.5">
              <UserAvatar name={project.pm.fullName} seed={project.pm.id} imageUrl={project.pm.avatarUrl} size="sm" className="ring-1 ring-hero-foreground/50" />
              {t("pm", { name: project.pm.fullName })}
            </span>
          )}
          <span aria-hidden>·</span>
          <span>
            {tType(project.type)}
            {project.billable && ` · ${tColumns("billable")}`}
          </span>
          <span aria-hidden>·</span>
          <span>
            {formatDate(project.startDate)} → {project.endDate ? formatDate(project.endDate) : tColumns("noEndDate")}
          </span>
        </span>
      }
      value={o && total > 0 ? `${progressPercent(done, total)}%` : undefined}
      valueLabel={o && total > 0 ? t("progress", { done, total }) : undefined}
      stats={stats}
      aside={<MemberAvatars members={members} today={today} />}
      actions={actions}
    />
  );
}

/** Tối đa 5 avatar người đang làm (không tính người quan sát, dòng đã kết thúc), dư thì "+n". */
function MemberAvatars({ members, today }: { members: ProjectMember[] | undefined; today: string }) {
  const t = useTranslations("Projects.Hero");
  const seen = new Set<string>();
  const people = (members ?? []).filter((member) => {
    if (member.role === "OBSERVER" || (member.toDate !== null && member.toDate < today) || seen.has(member.employee.id)) return false;
    seen.add(member.employee.id);
    return true;
  });
  if (people.length === 0) return null;
  const shown = people.slice(0, MAX_AVATARS);
  const rest = people.length - shown.length;
  return (
    <div className="flex items-center -space-x-1.5" aria-label={t("avatars", { count: people.length })}>
      {shown.map((member) => (
        <span key={member.employee.id} title={member.employee.fullName} className="relative rounded-full transition-transform hover:z-10 hover:-translate-y-0.5">
          <UserAvatar name={member.employee.fullName} seed={member.employee.id} imageUrl={member.employee.avatarUrl} className="ring-2 ring-hero-foreground/70" />
        </span>
      ))}
      {rest > 0 && (
        <span className="relative flex size-8 items-center justify-center rounded-full bg-hero-foreground/20 text-xs font-semibold ring-2 ring-hero-foreground/70">
          +{rest}
        </span>
      )}
    </div>
  );
}
