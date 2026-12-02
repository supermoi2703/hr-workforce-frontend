"use client";

import type { ReactNode } from "react";
import { BriefcaseBusinessIcon, CalendarCheckIcon, MapPinIcon, NetworkIcon, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { UserAvatar } from "@/components/shared/user-avatar";
import { formatDate, todayIsoDate } from "@/lib/format";
import { tenureOf, type OrgLookup } from "../rules";
import type { EmployeeDetail } from "../types";
import { EmployeeStatusBadge } from "./employee-status-badge";

function Fact({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5">
      <Icon className="size-3.5 shrink-0" aria-hidden />
      <span className="truncate">{children}</span>
    </span>
  );
}

/**
 * Đầu trang chi tiết hồ sơ: ảnh, tên, trạng thái, mã và email, rồi một hàng thông tin chính (chức vụ, phòng / team, văn
 * phòng, thời gian làm việc) để biết ngay người này là ai mà không phải mở tab.
 */
export function EmployeeHeader({ employee, lookup }: { employee: EmployeeDetail; lookup: OrgLookup }) {
  const t = useTranslations("Employees.Detail.tenure");
  const tLevel = useTranslations("Employees.levels");

  const position = lookup.position(employee.positionId)?.name;
  const department = lookup.department(employee.departmentId)?.name;
  const team = lookup.team(employee.teamId)?.name;
  const office = lookup.office(employee.officeId)?.name;

  const tenure = tenureOf(employee.hireDate, employee.terminationDate, todayIsoDate());
  const duration =
    tenure.kind === "working"
      ? [
          tenure.years > 0 && t("years", { count: tenure.years }),
          tenure.months > 0 && t("months", { count: tenure.months }),
        ]
          .filter(Boolean)
          .join(" ") || t("lessThanMonth")
      : "";
  const tenureText =
    tenure.kind === "ended"
      ? t("ended", { date: formatDate(employee.terminationDate) })
      : tenure.kind === "future"
        ? t("future", { date: formatDate(employee.hireDate) })
        : t("working", { duration });

  return (
    <div className="flex min-w-0 items-start gap-3">
      <UserAvatar name={employee.fullName} seed={employee.id} imageUrl={employee.avatarUrl} className="size-14" />
      <div className="min-w-0 space-y-1">
        <h1 className="flex flex-wrap items-center gap-2 font-heading text-2xl font-semibold tracking-tight">
          <span className="truncate">{employee.fullName}</span>
          <EmployeeStatusBadge status={employee.status} />
        </h1>
        <p className="truncate text-sm text-muted-foreground">
          <span className="font-mono tabular-nums">{employee.employeeCode}</span> · {employee.workEmail}
        </p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-0.5 text-sm text-muted-foreground">
          {position && (
            <Fact icon={BriefcaseBusinessIcon}>
              {position} · {tLevel(employee.level)}
            </Fact>
          )}
          {department && <Fact icon={NetworkIcon}>{[department, team].filter(Boolean).join(" · ")}</Fact>}
          {office && <Fact icon={MapPinIcon}>{office}</Fact>}
          <Fact icon={CalendarCheckIcon}>{tenureText}</Fact>
        </div>
      </div>
    </div>
  );
}
