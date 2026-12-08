"use client";

import { useTranslations } from "next-intl";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/*
 Khung xương của trang dự án, thay vòng quay lúc tải lần đầu: giữ đúng hình băng đầu trang, hàng tab, cột bảng, ô số
 tổng quan để trang không "nhảy" khi dữ liệu về. Số thẻ mỗi cột cố định theo vị trí (không ngẫu nhiên) để máy chủ và
 trình duyệt vẽ giống nhau. Bảng, danh sách dùng chung TableSkeleton / ListSkeleton ở components/shared.
 */

/** Số thẻ giả mỗi cột, lệch nhau cho đỡ đơn điệu. */
const CARDS_PER_COLUMN = [4, 3, 2, 3] as const;
const TITLE_WIDTHS = ["w-4/5", "w-3/5", "w-2/3", "w-1/2"] as const;
const TAB_WIDTHS = ["w-20", "w-14", "w-16", "w-12", "w-20"] as const;

function Busy({ className, children }: { className?: string; children: React.ReactNode }) {
  const t = useTranslations("States");
  return (
    <div role="status" aria-busy="true" aria-label={t("loading")} className={className}>
      {children}
    </div>
  );
}

/** Cả trang lúc chưa có dự án: băng đầu trang, hàng tab, rồi khối nội dung. */
export function ProjectPageSkeleton() {
  return (
    <Busy className="flex flex-col gap-6">
      <div className="flex items-start gap-3 rounded-xl border bg-card p-5" aria-hidden>
        <Skeleton className="size-10 shrink-0 rounded-lg" />
        <div className="grid flex-1 gap-2">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-6 w-72 max-w-full" />
        </div>
        <Skeleton className="hidden h-8 w-28 sm:block" />
      </div>
      <div className="flex gap-4 border-b pb-3" aria-hidden>
        {TAB_WIDTHS.map((width, index) => (
          <Skeleton key={index} className={cn("h-4", width)} />
        ))}
      </div>
      <OverviewSkeletonBody />
    </Busy>
  );
}

/** Tab Tổng quan: 4 ô số, rồi khối tiến độ và khối hoạt động. */
export function OverviewSkeleton() {
  return (
    <Busy>
      <OverviewSkeletonBody />
    </Busy>
  );
}

function OverviewSkeletonBody() {
  return (
    <div className="grid gap-4" aria-hidden>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((tile) => (
          <div key={tile} className="flex items-center gap-3 rounded-xl border bg-card p-4">
            <Skeleton className="size-11 shrink-0 rounded-lg" />
            <div className="grid flex-1 gap-2">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-7 w-10" />
            </div>
          </div>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="grid gap-3 rounded-xl border bg-card p-4 lg:col-span-2">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-3 w-full rounded-full" />
          {[0, 1, 2, 3].map((line) => (
            <div key={line} className="flex items-center justify-between gap-6">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className={cn("h-3.5", TITLE_WIDTHS[line])} />
            </div>
          ))}
        </div>
        <div className="grid content-start gap-3 rounded-xl border bg-card p-4">
          <Skeleton className="h-4 w-36" />
          {[0, 1, 2, 3].map((line) => (
            <div key={line} className="flex items-center gap-2">
              <Skeleton className="size-6 shrink-0 rounded-full" />
              <Skeleton className={cn("h-3.5", TITLE_WIDTHS[line])} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Tab Bảng: 4 cột nền nhạt, mỗi cột vài thẻ trắng cùng dáng thẻ thật (mã, tiêu đề, chân thẻ có avatar). */
export function BoardSkeleton({ columnClassNames }: { columnClassNames: readonly string[] }) {
  return (
    <Busy className="grid gap-3 md:grid-cols-2 xl:flex">
      {columnClassNames.map((columnClass, column) => (
        <div key={column} className={cn("grid content-start gap-2 rounded-xl p-2 xl:min-w-0 xl:flex-1", columnClass)} aria-hidden>
          <div className="flex items-center gap-2 px-1 py-1.5">
            <Skeleton className="h-5 w-20 rounded-md" />
            <Skeleton className="h-3 w-5" />
          </div>
          {Array.from({ length: CARDS_PER_COLUMN[column % CARDS_PER_COLUMN.length] }, (_, card) => (
            <div key={card} className="grid gap-2.5 rounded-lg border bg-card p-3">
              <Skeleton className="h-3 w-16" />
              <Skeleton className={cn("h-4", TITLE_WIDTHS[(column + card) % TITLE_WIDTHS.length])} />
              <div className="flex items-center gap-2">
                <Skeleton className="h-5 w-20 rounded-full" />
                <Skeleton className="ml-auto size-6 rounded-full" />
              </div>
            </div>
          ))}
        </div>
      ))}
    </Busy>
  );
}

/** Hộp chi tiết việc: tiêu đề, lưới thuộc tính và cột hoạt động. */
export function TaskDetailSkeleton() {
  return (
    <Busy className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className="grid shrink-0 gap-2.5 border-b px-4 py-3 pr-12 sm:px-6 sm:pr-12" aria-hidden>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <Skeleton className="h-7 w-24 rounded-full" />
          <Skeleton className="h-3 w-36" />
        </div>
        <Skeleton className="h-6 w-3/4 sm:h-7" />
        <div className="flex flex-wrap gap-1.5">
          <Skeleton className="h-7 w-12" />
          <Skeleton className="h-7 w-20" />
          <Skeleton className="h-7 w-24" />
        </div>
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden lg:grid-cols-[minmax(0,1fr)_22rem]" aria-hidden>
        <div className="grid content-start gap-6 p-4 sm:px-6">
          <div className="grid gap-3">
            <div className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
              {Array.from({ length: 6 }, (_, index) => (
                <div key={index} className="grid gap-1">
                  <Skeleton className="h-3 w-16 max-w-full" />
                  <Skeleton className={cn("h-5", TITLE_WIDTHS[index % TITLE_WIDTHS.length])} />
                </div>
              ))}
            </div>
            <div className="grid gap-1.5">
              <div className="flex justify-between gap-3">
                <Skeleton className="h-3 w-28" />
                <Skeleton className="h-3 w-16" />
              </div>
              <Skeleton className="h-1.5 w-full rounded-full" />
            </div>
          </div>
          <div className="grid gap-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-3.5 w-4/5" />
            <Skeleton className="h-3.5 w-3/5" />
          </div>
          {[0, 1, 2].map((section) => (
            <div key={section} className="grid gap-2">
              <div className="flex items-center justify-between gap-3">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-6 w-14" />
              </div>
              <Skeleton className="h-3.5 w-36" />
            </div>
          ))}
        </div>
        <div className="grid content-start gap-3 border-t bg-muted/30 p-4 sm:px-5 lg:border-t-0 lg:border-l">
          <div className="flex items-center justify-between gap-2">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-6 w-20" />
          </div>
          <Skeleton className="h-16 w-full" />
          {[0, 1, 2].map((line) => (
            <div key={line} className="flex items-start gap-2">
              <Skeleton className="size-6 shrink-0 rounded-full" />
              <div className="grid flex-1 gap-1.5">
                <Skeleton className={cn("h-3.5", TITLE_WIDTHS[line])} />
                <Skeleton className="h-3 w-16" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </Busy>
  );
}
