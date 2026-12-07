"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRightIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button, buttonVariants } from "@/components/ui/button";

/** Số dòng tối đa của một danh sách người trên dashboard. */
export const PREVIEW_ROWS = 8;

/** Danh sách ngắn (vắng trong tuần): hiện 8 dòng đầu, bấm một lần xem hết. */
export function useExpandable<T>(rows: T[]) {
  const [expanded, setExpanded] = useState(false);
  const shown = expanded ? rows : rows.slice(0, PREVIEW_ROWS);
  return {
    shown,
    expanded,
    more: rows.length > shown.length,
    total: rows.length,
    showAll: () => setExpanded(true),
    collapse: () => setExpanded(false),
  };
}

export function ExpandButton({ list }: { list: ReturnType<typeof useExpandable> }) {
  const t = useTranslations("Dashboard.Common");
  if (!list.more && !list.expanded) return null;
  return (
    <div className="flex flex-wrap items-center gap-1">
      {list.more && (
        <Button variant="ghost" size="sm" onClick={list.showAll}>
          {t("showAll", { count: list.total })}
        </Button>
      )}
      {list.expanded && (
        <Button variant="ghost" size="sm" onClick={list.collapse}>
          {t("showLess")}
        </Button>
      )}
    </div>
  );
}

/**
 * Chân danh sách dài (đội, chưa có việc): dashboard chỉ nêu người cần chú ý, không bung hàng trăm dòng. Phần còn lại xem ở
 * trang Phân bổ nhân sự (chế độ Theo đội: lọc, tìm, bảng tải theo tuần); `hint` nói thêm nguồn khác (vd. file Excel).
 */
export function MoreFooter({ remaining, hint }: { remaining: number; hint?: string }) {
  const t = useTranslations("Dashboard.Common");
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-sm text-muted-foreground">
      <span>
        {remaining > 0 && t("remaining", { count: remaining })}
        {remaining > 0 && hint && " · "}
        {hint}
      </span>
      <Link href="/allocations?mode=team" className={buttonVariants({ variant: "ghost", size: "sm" })}>
        {t("openAllocations")}
        <ArrowRightIcon data-icon="inline-end" />
      </Link>
    </div>
  );
}
