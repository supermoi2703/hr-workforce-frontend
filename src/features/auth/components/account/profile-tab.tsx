"use client";

import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { DetailList, DetailRow } from "@/components/shared/detail-list";
import { UserStatusBadge } from "@/components/shared/user-status-badge";
import { AvatarField } from "@/features/employees/avatar/avatar-field";
import { useCurrentUser } from "@/lib/auth/auth-provider";
import { ROLES, type RoleCode } from "@/lib/auth/types";

/** Thông tin tài khoản (chỉ xem: backend chưa có API sửa hồ sơ). Lấy từ phiên đăng nhập, không gọi thêm API. */
export function ProfileTab() {
  const t = useTranslations("Account.Profile");
  const tRole = useTranslations("Roles");
  const { user } = useCurrentUser();
  if (!user) return null;

  return (
    <div className="max-w-2xl space-y-4">
      {/* Khối đầu: ảnh cùng tên và email, để thấy ngay đây là tài khoản của ai. */}
      <div className="rounded-xl border bg-card p-5">
        <AvatarField
          heading={
            <div className="min-w-0">
              <p className="truncate font-heading text-lg font-semibold tracking-tight">{user.displayName}</p>
              <p className="truncate text-sm break-all text-muted-foreground">{user.email}</p>
            </div>
          }
        />
      </div>
      <DetailList>
        <DetailRow label={t("roles")}>
          <span className="flex flex-wrap gap-1.5">
            {user.roles.map((role) => (
              <Badge key={role} variant="secondary">
                {/* Role tự tạo (ngoài 4 role hệ thống) chưa có bản dịch: hiện nguyên mã. */}
                {ROLES.includes(role as RoleCode) ? tRole(role as RoleCode) : role}
              </Badge>
            ))}
          </span>
        </DetailRow>
        <DetailRow label={t("status")}>
          <UserStatusBadge status={user.status} />
        </DetailRow>
      </DetailList>
      <p className="text-sm text-muted-foreground">{t("note")}</p>
    </div>
  );
}
