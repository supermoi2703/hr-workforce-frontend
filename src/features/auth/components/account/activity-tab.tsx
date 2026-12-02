"use client";

import {
  KeyRoundIcon,
  LinkIcon,
  LockIcon,
  LogInIcon,
  LogOutIcon,
  MonitorXIcon,
  ShieldIcon,
  UserCheckIcon,
  type LucideIcon,
} from "lucide-react";
import { useFormatter, useNow, useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { useDataTableState } from "@/components/shared/data-table/data-table";
import { DataTablePagination } from "@/components/shared/data-table/data-table-pagination";
import { ListSkeleton } from "@/components/shared/skeletons";
import { EmptyState, ErrorState } from "@/components/shared/states";
import { formatDateTime } from "@/lib/format";
import { formatDevice } from "@/lib/user-agent";
import { cn } from "@/lib/utils";
import { activityKind, type ActivityKind } from "../../activity";
import { useMyActivity } from "../../hooks";
import { SECURITY_ACTIONS, type SecurityAction, type SecurityActivity } from "../../types";

const isKnownAction = (action: string): action is SecurityAction =>
  (SECURITY_ACTIONS as readonly string[]).includes(action);

const KIND_ICON: Record<ActivityKind, LucideIcon> = {
  login: LogInIcon,
  logout: LogOutIcon,
  session: MonitorXIcon,
  password: KeyRoundIcon,
  lock: LockIcon,
  link: LinkIcon,
  account: UserCheckIcon,
  other: ShieldIcon,
};

/** Lịch sử bảo mật của chính mình (đăng nhập, đổi mật khẩu, khóa tài khoản...), mới nhất trước, phân trang server. */
export function ActivityTab() {
  const t = useTranslations("Account.Activity");
  const tDevices = useTranslations("Devices");
  const tActions = useTranslations("AuditActions");
  const format = useFormatter();
  const now = useNow({ updateInterval: 60_000 });
  const tableState = useDataTableState();
  const query = useMyActivity(tableState.pageParams);

  function row(entry: SecurityActivity, index: number) {
    const Icon = KIND_ICON[activityKind(entry.action)];
    const failed = entry.outcome === "FAILURE";
    // Action backend mới thêm mà frontend chưa có bản dịch: hiện nguyên mã.
    const label = isKnownAction(entry.action) ? tActions(entry.action) : entry.action;
    const details = [formatDevice(entry.userAgent, tDevices("unknownDevice")), entry.ipAddress].filter(Boolean);
    return (
      <li key={`${entry.createdAt}-${index}`} className="flex items-center gap-3 px-4 py-3">
        <span
          className={cn(
            "flex size-9 shrink-0 items-center justify-center rounded-lg",
            failed ? "bg-destructive/10 text-destructive" : "bg-muted text-muted-foreground",
          )}
        >
          <Icon className="size-4" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
            <span className="truncate">{label}</span>
            {failed && <Badge variant="destructive">{t("failed")}</Badge>}
          </p>
          <p className="truncate text-xs text-muted-foreground">{details.join(" · ")}</p>
        </div>
        <div className="shrink-0 text-right text-xs text-muted-foreground">
          <time dateTime={entry.createdAt} className="block whitespace-nowrap tabular-nums">
            {formatDateTime(entry.createdAt)}
          </time>
          <span className="whitespace-nowrap">{format.relativeTime(new Date(entry.createdAt), now)}</span>
        </div>
      </li>
    );
  }

  const page = query.data;
  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <p className="text-sm text-muted-foreground">{t("description")}</p>
      {query.isPending ? (
        <ListSkeleton rows={6} />
      ) : query.isError && !page ? (
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      ) : page && page.content.length > 0 ? (
        <>
          <ul className="divide-y overflow-hidden rounded-xl border bg-card">{page.content.map(row)}</ul>
          <DataTablePagination
            page={page}
            pagination={tableState.pagination}
            onPaginationChange={tableState.bind.onPaginationChange}
          />
        </>
      ) : (
        <EmptyState title={t("empty")} />
      )}
    </div>
  );
}
