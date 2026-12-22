import type { IncidentDraft } from "./types";

// Ô nhập giờ dùng giờ Việt Nam, đồng nhất với ngày công và cách hiển thị của ứng dụng.
const toVietnamTime = (local: string) => `${local}:00+07:00`;

/**
 * Khoảng giờ không hợp lệ: kết thúc không sau bắt đầu, hoặc kết thúc còn ở tương lai.
 * Backend trả cùng mã INVALID_RANGE cho cả hai trường hợp nên kiểm sẵn ở đây để báo ngay khi nhập.
 */
export function isInvalidIncidentRange(startAt: string, endAt: string, now = Date.now()): boolean {
  if (!startAt || !endAt) return false;
  const end = Date.parse(toVietnamTime(endAt));
  return !(Date.parse(toVietnamTime(startAt)) < end) || end > now;
}

export function buildIncident({ officeId, startAt, endAt, reason }: IncidentDraft, now = Date.now()): IncidentDraft | null {
  const trimmedReason = reason.trim();
  if (!officeId || !trimmedReason || !startAt || !endAt) return null;
  if (isInvalidIncidentRange(startAt, endAt, now)) return null;
  return { officeId, startAt: toVietnamTime(startAt), endAt: toVietnamTime(endAt), reason: trimmedReason };
}

export function buildIncidentCancellation(id: string, reason: string) {
  const trimmedReason = reason.trim();
  return trimmedReason ? { id, reason: trimmedReason } : null;
}
