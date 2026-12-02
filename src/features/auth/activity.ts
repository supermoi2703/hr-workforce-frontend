import type { SecurityAction } from "./types";

/** Nhóm sự kiện bảo mật, để chọn icon ở trang Tài khoản, tab Hoạt động. */
export type ActivityKind = "login" | "logout" | "session" | "password" | "lock" | "link" | "account" | "other";

const KIND_OF: Record<SecurityAction, ActivityKind> = {
  LOGIN_SUCCESS: "login",
  LOGIN_FAILED: "login",
  LOGIN_LOCKED_OUT: "lock",
  LOGOUT: "logout",
  LOGOUT_ALL: "logout",
  SESSION_REVOKED: "session",
  SESSIONS_REVOKED_BY_ADMIN: "session",
  REFRESH_TOKEN_REUSE_DETECTED: "session",
  ACCOUNT_ACTIVATED: "account",
  GOOGLE_LINKED: "link",
  PASSWORD_RESET_REQUESTED: "password",
  PASSWORD_RESET: "password",
  PASSWORD_CHANGED: "password",
  PASSWORD_CHANGE_FAILED: "password",
  USER_LOCKED: "lock",
  USER_UNLOCKED: "lock",
  USER_DISABLED: "lock",
  USER_ENABLED: "lock",
  USER_ROLES_CHANGED: "account",
};

/** Nhóm của một action; action backend mới thêm mà frontend chưa biết thì `other` (icon chung). */
export function activityKind(action: string): ActivityKind {
  return KIND_OF[action as SecurityAction] ?? "other";
}
