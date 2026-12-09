"use client";

import { useState } from "react";
import Link from "next/link";
import { CalendarXIcon, CrownIcon, EyeIcon, PencilIcon, UserIcon, UserMinusIcon, UserPlusIcon, UsersIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState, ErrorState } from "@/components/shared/states";
import { IconTile } from "@/components/shared/icon-tile";
import { TintChip } from "@/components/shared/tint-chip";
import { UserAvatar } from "@/components/shared/user-avatar";
import { cn } from "@/lib/utils";
import { useCurrentUser } from "@/lib/auth/auth-provider";
import { formatDate, todayIsoDate } from "@/lib/format";
import { extensionStart, isRunningMember } from "../allocation-rules";
import { removeProjectObserver } from "../api";
import { useProjectErrorMessage, useProjectMutation } from "../hooks";
import { hasHiddenLoad } from "../rules";
import { hoursText } from "../work-rules";
import type { Project, ProjectMember, ProjectRole } from "../types";
import type { WorkloadZone } from "../work-types";
import { EndAllocationDialog, ProposeAllocationDialog } from "./allocation-dialogs";
import { MemberSkills } from "./member-skills";
import { AddObserverDialog } from "./project-edit-dialogs";

type ProjectMembersProps = {
  project: Project;
  members: ProjectMember[] | undefined;
  isPending: boolean;
  error: unknown;
  onRetry: () => void;
};

/**
 * Người tham gia. Dự án đã đóng thì mọi người đã rời, nên hiện người có hiệu lực ngày đóng. Cột % trống khi người xem
 * không được xem (backend trả null). Thành viên vào dự án qua đề xuất phân bổ (3.4): mỗi giai đoạn một dòng, nên một người
 * có thể có nhiều dòng (50% tới 30/11, 100% từ 01/12). Người quản lý thành viên đổi %, gia hạn, kết thúc sớm ở từng dòng.
 */
export function ProjectMembers({ project, members, isPending, error, onRetry }: ProjectMembersProps) {
  const t = useTranslations("Projects.Members");
  const tAllocations = useTranslations("Allocations");
  const { hasPermission } = useCurrentUser();
  const errorMessage = useProjectErrorMessage();
  const [adding, setAdding] = useState(false);
  const [proposing, setProposing] = useState(false);
  const [removing, setRemoving] = useState<ProjectMember | null>(null);
  const [changing, setChanging] = useState<ProjectMember | null>(null);
  const [ending, setEnding] = useState<ProjectMember | null>(null);
  const remove = useProjectMutation((employeeId: string) => removeProjectObserver(project.id, employeeId));
  const canObserve = project.can.manageObservers;
  const canStaff = project.can.manageMembers && project.status === "ACTIVE";
  const canManage = canObserve || canStaff;
  const today = todayIsoDate();
  const profileLinks = hasPermission("employee:read");
  const tRoles = useTranslations("Projects.roles");
  const tZone = useTranslations("Timeline.zone");
  const current = (members ?? []).filter((member) => member.toDate === null || member.toDate >= today);
  const workers = new Set(current.filter((member) => member.role !== "OBSERVER").map((member) => member.employee.id));
  const observers = new Set(current.filter((member) => member.role === "OBSERVER").map((member) => member.employee.id));
  const zones = { GREEN: 0, YELLOW: 0, RED: 0 } as Record<WorkloadZone, number>;
  current.forEach((member) => {
    if (member.role !== "OBSERVER" && member.zone) zones[member.zone] += 1;
  });
  const showZones = current.some((member) => member.zone !== null);
  const showSkills = (members ?? []).some((member) => member.skills != null);
  const changingFrom = changing ? extensionStart(members ?? [], changing.employee.id, project.endDate) : null;

  return (
    <section className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-heading text-lg font-semibold">{t("title")}</h2>
          {project.closedOn && <p className="text-sm text-muted-foreground">{t("onClosedDate")}</p>}
        </div>
        {(canObserve || canStaff) && (
          <div className="flex flex-wrap items-center gap-2">
            {canObserve && (
              <Button variant="outline" size="sm" onClick={() => setAdding(true)}>
                <EyeIcon /> {t("addObserver")}
              </Button>
            )}
            {canStaff && (
              <Button size="sm" onClick={() => setProposing(true)}>
                <UserPlusIcon /> {tAllocations("propose")}
              </Button>
            )}
          </div>
        )}
      </div>

      {!isPending && !error && (members?.length ?? 0) > 0 && (
        <div className="grid gap-3 sm:grid-cols-3">
          <SummaryTile icon={UsersIcon} label={t("summaryWorkers")} value={workers.size} />
          <SummaryTile icon={EyeIcon} label={t("summaryObservers")} value={observers.size} />
          {showZones && (
            <div className="flex items-center gap-3 rounded-xl border bg-card p-3">
              <IconTile icon={UserIcon} tone="project" />
              <div className="grid gap-1">
                <p className="text-xs text-muted-foreground">{t("summaryLoad")}</p>
                <p className="flex flex-wrap gap-1.5">
                  {(["GREEN", "YELLOW", "RED"] as const).map((zone) => (
                    <span
                      key={zone}
                      className={cn(
                        "inline-flex h-5 items-center gap-1 rounded-full px-2 text-xs font-medium",
                        zones[zone] > 0 ? ZONE_CHIP[zone] : "bg-muted text-muted-foreground",
                      )}
                    >
                      <span className={cn("size-1.5 rounded-full", zones[zone] > 0 ? ZONE_DOT[zone] : "bg-muted-foreground/40")} aria-hidden />
                      {zones[zone]} {tZone(zone)}
                    </span>
                  ))}
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {isPending ? (
        <div className="space-y-2" aria-hidden>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      ) : error ? (
        <ErrorState error={error} onRetry={onRetry} />
      ) : !members?.length ? (
        <EmptyState className="border border-dashed py-10" title={t("empty")} />
      ) : (
        <>
          <div className="overflow-x-auto rounded-xl border bg-card">
            <Table>
              <TableHeader className="bg-muted/40">
                <TableRow className="hover:bg-transparent">
                  <TableHead>{t("person")}</TableHead>
                  <TableHead>{t("role")}</TableHead>
                  <TableHead className="text-right" title={t("loadHint")}>
                    {t("load")}
                  </TableHead>
                  {showSkills && <TableHead>{t("skills")}</TableHead>}
                  <TableHead>{t("period")}</TableHead>
                  {canManage && (
                    <TableHead className="w-24">
                      <span className="sr-only">{t("actions")}</span>
                    </TableHead>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {members.map((member) => (
                  <TableRow key={`${member.employee.id}-${member.role}-${member.fromDate}`}>
                    <TableCell>
                      <span className="flex min-w-44 items-center gap-2.5">
                        <UserAvatar name={member.employee.fullName} seed={member.employee.id} imageUrl={member.employee.avatarUrl} size="sm" />
                        <span className="min-w-0">
                          {profileLinks ? (
                            <Link href={`/employees/${member.employee.id}`} className="block truncate font-medium hover:underline">
                              {member.employee.fullName}
                            </Link>
                          ) : (
                            <span className="block truncate font-medium">{member.employee.fullName}</span>
                          )}
                          <span className="block font-mono text-xs text-muted-foreground">{member.employee.employeeCode}</span>
                        </span>
                      </span>
                    </TableCell>
                    <TableCell>
                      <RoleChip role={member.role} label={tRoles(member.role)} />
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {member.projectMinutesPerWeek === null || member.zone === null ? (
                        "—"
                      ) : (
                        <span
                          title={tZone(member.zone)}
                          className={cn("inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium", ZONE_CHIP[member.zone])}
                        >
                          <span className={cn("size-1.5 rounded-full", ZONE_DOT[member.zone])} aria-hidden />
                          {t("perWeek", { hours: hoursText(member.projectMinutesPerWeek) })}
                        </span>
                      )}
                    </TableCell>
                    {showSkills && (
                      <TableCell>
                        {member.role === "OBSERVER" ? (
                          <span className="text-muted-foreground">—</span>
                        ) : (
                          <MemberSkills name={member.employee.fullName} skills={member.skills ?? []} />
                        )}
                      </TableCell>
                    )}
                    <TableCell className="whitespace-nowrap">
                      <span className="inline-flex flex-wrap items-center gap-2">
                        <span className="tabular-nums">
                          {formatDate(member.fromDate)} –{" "}
                          {member.toDate ? formatDate(member.toDate) : member.role === "PM" ? t("untilPmChange") : t("noEnd")}
                        </span>
                        {member.toDate && member.toDate >= today && member.role !== "PM" && (
                          <span className="inline-flex h-5 items-center rounded-full bg-warning/10 px-2 text-xs font-medium text-warning">
                            {t("leaving", { date: formatDate(member.toDate).slice(0, 5) })}
                          </span>
                        )}
                        {member.toDate && member.toDate < today && (
                          <span className="inline-flex h-5 items-center rounded-full bg-muted px-2 text-xs text-muted-foreground">{t("left")}</span>
                        )}
                      </span>
                    </TableCell>
                    {canManage && (
                      <TableCell>
                        <span className="flex justify-end gap-1">
                          {canObserve && member.role === "OBSERVER" && (
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label={t("removeObserverOf", { name: member.employee.fullName })}
                              onClick={() => setRemoving(member)}
                            >
                              <UserMinusIcon />
                            </Button>
                          )}
                          {canStaff && isRunningMember(member, today) && (
                            <>
                              {/* Chỉ gia hạn được khi người này có ngày kết thúc: khoảng nằm trọn trong thời gian đang tham
                                  gia thì backend từ chối (ALLOCATION_ALREADY_MEMBER); rút ngắn dùng nút Kết thúc. */}
                              {extensionStart(members ?? [], member.employee.id, project.endDate) !== null && (
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  aria-label={tAllocations("changeOf", { name: member.employee.fullName })}
                                  title={tAllocations("change")}
                                  onClick={() => setChanging(member)}
                                >
                                  <PencilIcon />
                                </Button>
                              )}
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                aria-label={tAllocations("endOf", { name: member.employee.fullName })}
                                title={tAllocations("end")}
                                onClick={() => setEnding(member)}
                              >
                                <CalendarXIcon />
                              </Button>
                            </>
                          )}
                        </span>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          {hasHiddenLoad(members) && <p className="text-sm text-muted-foreground">{t("loadHidden")}</p>}
        </>
      )}

      <AddObserverDialog
        project={project}
        open={adding}
        onOpenChange={setAdding}
        memberIds={(members ?? []).map((member) => member.employee.id)}
      />
      <ConfirmDialog
        open={!!removing}
        onOpenChange={(open) => !open && setRemoving(null)}
        title={t("removeObserverTitle")}
        description={removing ? t("removeObserverDescription", { name: removing.employee.fullName }) : undefined}
        confirmLabel={t("removeObserver")}
        destructive
        onConfirm={() =>
          removing
            ? remove.mutateAsync(removing.employee.id).catch((failure) => {
                toast.error(errorMessage(failure));
                throw failure;
              })
            : undefined
        }
      />
      <ProposeAllocationDialog
        project={project}
        open={!!changing}
        onOpenChange={(open) => !open && setChanging(null)}
        person={changing?.employee}
        initialPeriod={changingFrom ? { from: changingFrom, to: project.endDate } : null}
      />
      <ProposeAllocationDialog project={project} open={proposing} onOpenChange={setProposing} />
      <EndAllocationDialog project={project} member={ending} onClose={() => setEnding(null)} />
    </section>
  );
}

const ZONE_CHIP: Record<WorkloadZone, string> = {
  GREEN: "bg-success/10 text-success",
  YELLOW: "bg-pending/20 text-warning",
  RED: "bg-destructive/10 text-destructive",
};
const ZONE_DOT: Record<WorkloadZone, string> = { GREEN: "bg-success", YELLOW: "bg-pending", RED: "bg-destructive" };

/** Vai trò trong dự án: PM vương miện màu chính, thành viên xám, người quan sát viền nét đứt. */
function RoleChip({ role, label }: { role: ProjectRole; label: string }) {
  if (role === "PM") return <TintChip icon={CrownIcon} tone="project">{label}</TintChip>;
  if (role === "OBSERVER") {
    return (
      <TintChip icon={EyeIcon} tone="neutral" className="border border-dashed border-muted-foreground/40 bg-transparent">
        {label}
      </TintChip>
    );
  }
  return <TintChip icon={UserIcon} tone="neutral">{label}</TintChip>;
}

function SummaryTile({ icon, label, value }: { icon: typeof UsersIcon; label: string; value: number }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border bg-card p-3">
      <IconTile icon={icon} tone="project" />
      <div>
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-xl font-semibold tabular-nums">{value}</p>
      </div>
    </div>
  );
}
