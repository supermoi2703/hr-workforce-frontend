import type { DomainTone } from "@/components/shared/icon-tile";
import type { AuditCategory } from "./types";

/**
 * Màu của từng nhóm hành động trên nhật ký (cùng bảng màu theo nhóm chức năng của cả hệ thống). Nhóm backend mới thêm mà
 * chưa có ở đây dùng màu xám.
 */
export const CATEGORY_TONE: Record<AuditCategory, DomainTone> = {
  AUTHENTICATION: "project",
  ACCOUNT: "people",
  ADMINISTRATION: "neutral",
  WORKFLOW: "approval",
};

export function categoryTone(category: string): DomainTone {
  return CATEGORY_TONE[category as AuditCategory] ?? "neutral";
}
