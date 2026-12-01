"use client";

import { useQuery } from "@tanstack/react-query";
import { http } from "@/lib/api/http-client";
import { useAuthMode, useCurrentUser } from "@/lib/auth/auth-provider";

/*
 Ảnh đại diện của người đang đăng nhập. Đặt ở lib vì cả menu trên header (components/shared) lẫn trang Tài khoản
 (features) đều dùng.
 */

/** AvatarResponse của backend: link xem có hạn ngắn, null nếu chưa có ảnh. */
export type MyAvatar = { avatarUrl: string | null };

export const MY_AVATAR_PATH = "/api/employees/me/avatar";

export const myAvatarKey = ["employees", "me", "avatar"] as const;

// Link có hạn 10 phút ở backend; làm mới sớm hơn để ảnh không bị hỏng khi để trang lâu.
const AVATAR_STALE_MS = 8 * 60 * 1000;

/** Chỉ gọi khi đăng nhập thật và tài khoản có hồ sơ nhân viên (không thì không có ảnh). */
export function useMyAvatar() {
  const { user } = useCurrentUser();
  const { mode } = useAuthMode();

  return useQuery({
    queryKey: myAvatarKey,
    queryFn: ({ signal }) => http.get<MyAvatar>(MY_AVATAR_PATH, { signal }),
    enabled: mode === "backend" && Boolean(user?.employeeId),
    staleTime: AVATAR_STALE_MS,
    refetchInterval: AVATAR_STALE_MS,
    retry: false,
  });
}
