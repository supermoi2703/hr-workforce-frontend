const STORAGE_KEY = "hrm.kiosk.office";

/** Văn phòng người quản lý chọn lần trước trên trang Máy chấm công (null nếu chưa có hoặc trình duyệt chặn storage). */
export function readKioskOfficeChoice(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export function writeKioskOfficeChoice(officeId: string) {
  try {
    window.localStorage.setItem(STORAGE_KEY, officeId);
  } catch {
    // Trình duyệt chặn storage: vẫn chọn được trong phiên hiện tại.
  }
}
