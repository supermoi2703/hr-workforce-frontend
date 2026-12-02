"use client";

import { useTranslations } from "next-intl";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/*
 Khung xương khi đang tải: giữ đúng hình dạng của nội dung sắp hiện (bảng, trang chi tiết, danh sách) thay cho vòng
 quay, để trang không "nhảy" khi dữ liệu về. Độ dài thanh lấy theo vị trí (không ngẫu nhiên) nên máy chủ và trình
 duyệt vẽ giống nhau. Trình đọc màn hình chỉ nghe một câu "Đang tải dữ liệu..." cho cả khối.
 */

/** Chiều rộng thay đổi theo vị trí cho đỡ đơn điệu. */
const WIDTHS = ["w-3/4", "w-1/2", "w-2/3", "w-5/6", "w-2/5", "w-3/5"] as const;

function widthAt(index: number): string {
  return WIDTHS[index % WIDTHS.length];
}

function Busy({ className, children }: { className?: string; children: React.ReactNode }) {
  const t = useTranslations("States");
  return (
    <div role="status" aria-busy="true" aria-label={t("loading")} className={className}>
      {children}
    </div>
  );
}

type TableSkeletonProps = {
  /** Số cột của bảng thật. */
  columns: number;
  rows?: number;
  className?: string;
};

/** Thay cho `DataTable` lúc tải lần đầu: khung bảng có dòng tiêu đề và `rows` dòng. */
export function TableSkeleton({ columns, rows = 8, className }: TableSkeletonProps) {
  return (
    <Busy className={cn("overflow-hidden rounded-lg border", className)}>
      <div className="flex gap-4 border-b px-3 py-3" aria-hidden>
        {Array.from({ length: columns }, (_, column) => (
          <Skeleton key={column} className="h-3.5 flex-1" />
        ))}
      </div>
      {Array.from({ length: rows }, (_, row) => (
        <div key={row} className="flex items-center gap-4 border-b px-3 py-3.5 last:border-b-0" aria-hidden>
          {Array.from({ length: columns }, (_, column) => (
            <div key={column} className="flex flex-1 items-center gap-2.5">
              {column === 0 && <Skeleton className="size-6 shrink-0 rounded-full" />}
              <Skeleton className={cn("h-3.5", widthAt(row + column))} />
            </div>
          ))}
        </div>
      ))}
    </Busy>
  );
}

/** Thay cho trang chi tiết: đầu trang (ảnh + tên), thanh tab, hai khối nội dung. */
export function DetailSkeleton({ className }: { className?: string }) {
  return (
    <Busy className={cn("flex flex-col gap-5", className)}>
      <div className="flex items-center gap-3" aria-hidden>
        <Skeleton className="size-10 shrink-0 rounded-full" />
        <div className="grid flex-1 gap-2">
          <Skeleton className="h-5 w-56 max-w-full" />
          <Skeleton className="h-3.5 w-72 max-w-full" />
        </div>
      </div>
      <div className="flex gap-2" aria-hidden>
        <Skeleton className="h-8 w-24" />
        <Skeleton className="h-8 w-24" />
        <Skeleton className="h-8 w-24" />
      </div>
      <div className="grid gap-4 lg:grid-cols-2" aria-hidden>
        {[0, 1].map((block) => (
          <div key={block} className="grid gap-3 rounded-xl border bg-card p-4">
            <Skeleton className="h-4 w-32" />
            {Array.from({ length: 4 }, (_, line) => (
              <div key={line} className="flex items-center justify-between gap-6">
                <Skeleton className="h-3.5 w-24" />
                <Skeleton className={cn("h-3.5", widthAt(block + line))} />
              </div>
            ))}
          </div>
        ))}
      </div>
    </Busy>
  );
}

/** Thay cho danh sách dạng thẻ hoặc dòng (không phải bảng). */
export function ListSkeleton({ rows = 5, className }: { rows?: number; className?: string }) {
  return (
    <Busy className={cn("grid gap-3", className)}>
      {Array.from({ length: rows }, (_, row) => (
        <div key={row} className="flex items-center gap-3 rounded-xl border bg-card p-4" aria-hidden>
          <Skeleton className="size-9 shrink-0 rounded-lg" />
          <div className="grid flex-1 gap-2">
            <Skeleton className={cn("h-4", widthAt(row))} />
            <Skeleton className={cn("h-3", widthAt(row + 2))} />
          </div>
        </div>
      ))}
    </Busy>
  );
}
