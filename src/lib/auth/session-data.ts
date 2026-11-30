/**
 * Dữ liệu tạm của phiên đăng nhập, giữ trong sessionStorage của tab: còn khi F5 hay chuyển trang rồi quay lại, mất khi
 * đóng tab. Đăng xuất hoặc hết phiên thì xoá hết (máy dùng chung không để lại dữ liệu của người trước).
 *
 * Khoá luôn có tiền tố SESSION_DATA_PREFIX để clearSessionData tìm được. sessionStorage có thể bị chặn (chế độ riêng tư,
 * chính sách trình duyệt): lỗi thì coi như không có gì.
 */
export const SESSION_DATA_PREFIX = "hrm.session:";

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

export function readSessionData(key: string): string | null {
  try {
    return storage()?.getItem(SESSION_DATA_PREFIX + key) ?? null;
  } catch {
    return null;
  }
}

export function writeSessionData(key: string, value: string): void {
  try {
    storage()?.setItem(SESSION_DATA_PREFIX + key, value);
  } catch {
    // đầy hoặc bị chặn: lần sau chỉ không khôi phục được
  }
}

/** Xoá mọi dữ liệu tạm của phiên (gọi khi đăng xuất, hết phiên, mở trang mà không còn phiên). */
export function clearSessionData(): void {
  try {
    const store = storage();
    if (!store) return;
    const keys: string[] = [];
    for (let i = 0; i < store.length; i++) {
      const key = store.key(i);
      if (key?.startsWith(SESSION_DATA_PREFIX)) keys.push(key);
    }
    keys.forEach((key) => store.removeItem(key));
  } catch {
    // bị chặn thì cũng không có gì để xoá
  }
}
