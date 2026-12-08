"use client";

import type { ReactNode } from "react";
import {
  Building2Icon,
  CalendarRangeIcon,
  CrownIcon,
  FileTextIcon,
  FolderKanbanIcon,
  FolderXIcon,
  MapPinIcon,
  RepeatIcon,
  TriangleAlertIcon,
  type LucideIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { IconTile } from "@/components/shared/icon-tile";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { formatDate } from "@/lib/format";
import type { Project } from "../types";
import { setSprintMode } from "../work-api";
import { useWorkErrorMessage, useWorkMutation } from "../work-hooks";

/**
 * Tab Thông tin / Cài đặt: lưới thẻ nhỏ có icon (loại, phòng, văn phòng, PM, thời gian), mô tả; với người có quyền thêm
 * công tắc sprint và khối "Vùng nguy hiểm" (đóng dự án, mở hộp xác nhận ở trang chi tiết).
 */
export function ProjectInfo({ project, onCloseProject }: { project: Project; onCloseProject?: () => void }) {
  const t = useTranslations("Projects.Detail");
  const tType = useTranslations("Projects.types");
  const tColumns = useTranslations("Projects.Columns");
  const errorMessage = useWorkErrorMessage();
  const toggleSprint = useWorkMutation((enabled: boolean) => setSprintMode(project.id, enabled));
  const { can } = project;

  return (
    <div className="grid gap-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <InfoCard icon={FolderKanbanIcon} label={t("type")}>
          {tType(project.type)}
          {project.billable && (
            <span className="ml-2 inline-flex h-5 items-center rounded-full bg-primary/10 px-2 text-xs font-medium text-primary">
              {tColumns("billable")}
            </span>
          )}
        </InfoCard>
        <InfoCard icon={Building2Icon} label={t("department")}>
          {project.ownerDepartment?.name ?? "—"}
        </InfoCard>
        <InfoCard icon={MapPinIcon} label={t("office")}>
          {project.office?.name ?? "—"}
        </InfoCard>
        <InfoCard icon={CrownIcon} label={t("pm")}>
          {project.pm ? (
            <span className="flex items-center gap-2">
              <UserAvatar name={project.pm.fullName} seed={project.pm.id} imageUrl={project.pm.avatarUrl} size="sm" />
              {project.pm.fullName}
            </span>
          ) : (
            "—"
          )}
        </InfoCard>
        <InfoCard icon={CalendarRangeIcon} label={t("period")}>
          {formatDate(project.startDate)} → {project.endDate ? formatDate(project.endDate) : tColumns("noEndDate")}
        </InfoCard>
        {project.closedOn && (
          <InfoCard icon={FolderXIcon} label={t("closedOn")}>
            {formatDate(project.closedOn)}
          </InfoCard>
        )}
      </div>

      <section className="rounded-xl border bg-card p-4">
        <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold">
          <FileTextIcon className="size-4 text-primary" aria-hidden /> {t("description")}
        </h3>
        {can.viewTaskContent ? (
          project.description ? (
            <p className="text-sm whitespace-pre-wrap">{project.description}</p>
          ) : (
            <p className="text-sm text-muted-foreground">{t("noDescription")}</p>
          )
        ) : (
          <p className="text-sm text-muted-foreground">{t("descriptionHidden")}</p>
        )}
      </section>

      {can.manageSprint && (
        <section className="flex flex-wrap items-center gap-4 rounded-xl border bg-card p-4">
          <IconTile icon={RepeatIcon} tone="project" />
          <label htmlFor="project-sprint-mode" className="min-w-0 flex-1 cursor-pointer">
            <span className="block text-sm font-semibold">{t("sprintTitle")}</span>
            <span className="block text-sm text-muted-foreground">{t("sprintHint")}</span>
          </label>
          <Checkbox
            id="project-sprint-mode"
            className="size-5"
            checked={project.sprintEnabled}
            onCheckedChange={(checked) => toggleSprint.mutate(checked === true, { onError: (error) => toast.error(errorMessage(error)) })}
          />
        </section>
      )}

      {can.close && project.status === "ACTIVE" && onCloseProject && (
        <section className="flex flex-wrap items-center gap-4 rounded-xl border border-destructive/30 bg-destructive/5 p-4">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-destructive/10 text-destructive">
            <TriangleAlertIcon className="size-4" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-destructive">{t("dangerTitle")}</p>
            <p className="text-sm text-muted-foreground">{t("closeDescription")}</p>
          </div>
          <Button variant="destructive" onClick={onCloseProject}>
            <FolderXIcon /> {t("close")}
          </Button>
        </section>
      )}
    </div>
  );
}

function InfoCard({ icon, label, children }: { icon: LucideIcon; label: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border bg-card p-4">
      <IconTile icon={icon} tone="project" />
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <div className="mt-0.5 text-sm font-medium">{children}</div>
      </div>
    </div>
  );
}
