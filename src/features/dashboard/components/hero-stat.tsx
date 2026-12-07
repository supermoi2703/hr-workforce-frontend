"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { AlertTriangleIcon, ArrowDownRightIcon, ArrowUpRightIcon, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Change } from "../rules";

type HeroStatProps = {
  label: string;
  value: ReactNode;
  icon: LucideIcon;
  /** Nhãn cảnh báo trong ô (vd. "Cần xử lý" khi có người quá tải). Màu ô theo vị trí, không đổi theo cảnh báo. */
  alert?: string;
  /** Dòng phụ dưới số (vd. "4 tuần tới"); hiện khi không có nhãn so sánh. */
  detail?: ReactNode;
  /** Nhãn so sánh: mũi tên + số + chữ nói so với cái gì. Không đổi (flat) thì không hiện. */
  change?: Change | null;
  changeLabel?: string;
  /** Hướng tăng là tốt hay xấu (vd. người nghỉ tăng là xấu): chỉ đổi độ đậm của nhãn, chữ đã nói đủ. */
  upIsGood?: boolean;
  /** Đơn vị của số chênh lệch (vd. "%" hay " điểm"). */
  changeUnit?: string;
  href?: string;
  className?: string;
};

/** Thẻ số màu đặc trong `HeroRow` (chỉ ở tab Tổng quan): nền lấy theo vị trí trong hàng, chữ trắng, icon nhỏ ở góc trên phải. */
export function HeroStat({
  label,
  value,
  icon: Icon,
  alert,
  detail,
  change,
  changeLabel,
  upIsGood = true,
  changeUnit = "",
  href,
  className,
}: HeroStatProps) {
  const shownChange = change && change.direction !== "flat" ? change : null;
  const ArrowIcon = shownChange?.direction === "up" ? ArrowUpRightIcon : ArrowDownRightIcon;
  const bad = shownChange ? (shownChange.direction === "up") !== upIsGood : false;

  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <span className="text-sm font-medium text-hero-foreground/90">{label}</span>
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-hero-foreground/15" aria-hidden>
          <Icon className="size-5" />
        </span>
      </div>
      <span className="-mt-2 text-3xl font-semibold tracking-tight">{value}</span>
      <div className="flex min-h-5 flex-wrap items-center gap-2 text-xs text-hero-foreground/85">
        {alert && (
          <span className="inline-flex items-center gap-1 rounded-full bg-hero-foreground px-2 py-0.5 font-semibold text-stat-alert">
            <AlertTriangleIcon className="size-3.5" aria-hidden />
            {alert}
          </span>
        )}
        {shownChange && (
          <span
            className={cn(
              "inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 font-semibold",
              bad ? "bg-hero-foreground text-stat-ink" : "bg-hero-foreground/20 text-hero-foreground",
            )}
          >
            <ArrowIcon className="size-3.5" aria-hidden />
            {shownChange.value > 0 ? "+" : ""}
            {shownChange.value}
            {changeUnit}
          </span>
        )}
        {shownChange && changeLabel && <span>{changeLabel}</span>}
        {!shownChange && detail}
      </div>
    </>
  );

  const classes = cn(
    "grid min-h-32 content-between gap-1 rounded-xl p-4 text-hero-foreground shadow-sm",
    className,
  );
  return href ? (
    <Link href={href} className={cn(classes, "transition-[filter] hover:brightness-110 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none")}>
      {body}
    </Link>
  ) : (
    <div className={classes}>{body}</div>
  );
}

/** Số cột màn rộng theo số thẻ, để hàng luôn kín (tab Tổng quan có 1–4 thẻ tuỳ khối người xem được). */
const HERO_COLUMNS: Record<number, string> = {
  1: "xl:grid-cols-1",
  2: "sm:grid-cols-2 xl:grid-cols-2",
  3: "sm:grid-cols-3 xl:grid-cols-3",
  4: "sm:grid-cols-2 xl:grid-cols-4",
};

/**
 * Hàng thẻ màu đặc: 1 cột trên điện thoại, 2 trên tablet, đủ hàng trên desktop. Ô thứ 1–4 lần lượt xanh dương, tím, xanh
 * ngọc, cam (`.hero-row` ở globals.css): màu để phân biệt ô khi lướt, không mang nghĩa; cảnh báo nói bằng nhãn `alert`.
 */
export function HeroRow({ children, count = 4 }: { children: ReactNode; count?: number }) {
  return <div className={cn("hero-row grid grid-cols-1 gap-3", HERO_COLUMNS[count] ?? HERO_COLUMNS[4])}>{children}</div>;
}
