"use client";

import Link from "next/link";
import { IdCardIcon, LogOutIcon, ScanFaceIcon, UserRoundIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuthActions, useAuthMode, useCurrentUser } from "@/lib/auth/auth-provider";
import { useMyAvatar } from "@/lib/my-avatar";
import { avatarSeed } from "@/lib/people";
import { UserAvatar } from "../user-avatar";

export function UserMenu() {
  const t = useTranslations("Shell");
  const { user } = useCurrentUser();
  const { mode } = useAuthMode();
  const { signOut } = useAuthActions();
  const avatar = useMyAvatar();
  if (!user) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" size="icon" className="rounded-full" aria-label={t("account")} />}>
        <UserAvatar name={user.displayName} seed={avatarSeed(user.employeeId, user.id)} imageUrl={avatar.data?.avatarUrl} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="font-normal">
            <div className="font-medium text-foreground">{user.displayName}</div>
            <div className="text-xs text-muted-foreground">{user.email}</div>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        {/* Chỉ tài khoản có gắn hồ sơ nhân viên (Admin / tài khoản kỹ thuật thì không). */}
        {user.employeeId && (
          <>
            <DropdownMenuItem render={<Link href="/profile" />}>
              <IdCardIcon /> {t("myProfile")}
            </DropdownMenuItem>
            <DropdownMenuItem render={<Link href="/attendance/face-consent" />}>
              <ScanFaceIcon /> {t("faceConsent")}
            </DropdownMenuItem>
          </>
        )}
        <DropdownMenuItem render={<Link href="/account" />}>
          <UserRoundIcon /> {t("account")}
        </DropdownMenuItem>
        {/* Chế độ mock không có phiên để đăng xuất. */}
        <DropdownMenuItem disabled={mode === "mock"} onClick={() => void signOut()}>
          <LogOutIcon /> {t("signOut")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
