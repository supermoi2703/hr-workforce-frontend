"use client";

import { useCallback } from "react";
import { useTranslations } from "next-intl";
import { LEGACY_WARNING, warningMessageKey, warningParams } from "./warnings";

type WarningLike = { code: string; params?: Record<string, unknown> | null; text?: string | null };

/** Nhãn dịch của một mã cảnh báo: LEGACY hiện nguyên văn, mã lạ hiện chính mã. */
export function useWarningLabel() {
  const t = useTranslations("Payroll.warnings");
  const tType = useTranslations("Payroll.warningTypes");
  return useCallback(
    (warning: WarningLike) => {
      if (warning.code === LEGACY_WARNING && warning.text) return warning.text;
      // Không có tham số (bộ lọc, danh sách tổng hợp): câu đầy đủ cần số như {days}, {region} thì dùng tên loại ngắn.
      const typeKey = warning.code as Parameters<typeof tType>[0];
      if (!warning.params && tType.has(typeKey)) return tType(typeKey);
      const key = warningMessageKey(warning.code, warning.params) as Parameters<typeof t>[0];
      return t.has(key) ? t(key, warningParams(warning.params)) : warning.code;
    },
    [t, tType],
  );
}
