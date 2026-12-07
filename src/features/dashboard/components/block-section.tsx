import { useId, type ReactNode } from "react";
import { cn } from "@/lib/utils";

type BlockSectionProps = {
  /** Tên khối: chỉ cho trình đọc màn hình (trùng tên tab đang chọn). */
  title: string;
  /** Chữ nhỏ bên phải hàng điều khiển (vd. kỳ · số người). */
  description?: ReactNode;
  /** Bộ lọc bên trái hàng điều khiển. */
  toolbar?: ReactNode;
  /** Nút ở cuối hàng (vd. Xuất Excel). */
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
};

/**
 * Một khối (tab) của trang /dashboard. Một hàng điều khiển: bộ lọc bên trái, kỳ · số người và nút bên phải; màn hẹp tự xuống
 * dòng. Không dính khi cuộn. Tiêu đề h2 chỉ cho trình đọc màn hình vì trùng tên tab.
 */
export function BlockSection({ title, description, toolbar, actions, children, className }: BlockSectionProps) {
  const id = useId();
  const hasBar = Boolean(toolbar || description || actions);
  return (
    <section aria-labelledby={id} className={cn("grid gap-3", className)}>
      <h2 id={id} className="sr-only">
        {title}
      </h2>
      {hasBar && (
        <div className="flex flex-wrap items-center gap-2">
          {toolbar}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 sm:ml-auto">
            {description && <p className="text-sm text-muted-foreground">{description}</p>}
            {actions}
          </div>
        </div>
      )}
      {children}
    </section>
  );
}

/** Khung trắng chứa một biểu đồ hoặc bảng trong khối. */
export function Panel({
  title,
  description,
  actions,
  children,
  className,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("grid min-w-0 content-start gap-4 rounded-xl border bg-card p-4", className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-0.5">
          <h3 className="text-sm font-medium">{title}</h3>
          {description && <p className="text-xs text-muted-foreground">{description}</p>}
        </div>
        {actions}
      </div>
      {children}
    </div>
  );
}
