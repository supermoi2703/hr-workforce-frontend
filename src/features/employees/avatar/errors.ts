import { isApiError } from "@/lib/api/errors";
import { StorageUploadError } from "@/features/files/api";
import { FileValidationError } from "@/features/files/upload";
import { AvatarImageError } from "./image";

/** Khóa trong namespace "Account.Avatar.errors"; null = dùng thông báo lỗi chung của hệ thống. */
export type AvatarErrorKey = "type" | "size" | "unreadable" | "upload" | "invalid";

export function avatarErrorKey(error: unknown): AvatarErrorKey | null {
  if (error instanceof AvatarImageError) return error.code;
  if (error instanceof FileValidationError) return error.code === "FILE_TOO_LARGE" ? "size" : "type";
  if (error instanceof StorageUploadError) return "upload";
  if (isApiError(error)) {
    if (error.code === "EMPLOYEE_AVATAR_INVALID" || error.code === "FILE_UPLOAD_INCOMPLETE") return "invalid";
    if (error.code === "STORAGE_UNAVAILABLE") return "upload";
  }
  return null;
}
