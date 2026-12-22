import { useId } from "react";

/*
 Logo của HRM Workforce (ba người cao dần). Màu thương hiệu cố định, không lấy từ theme.
 Cùng hình với src/app/icon.svg: đổi ở đây thì đổi cả file đó và apple-icon.png.
 */
export function BrandMark({ className }: { className?: string }) {
  const id = useId();
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-blue`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3B82F6" />
          <stop offset="1" stopColor="#1D4ED8" />
        </linearGradient>
        <linearGradient id={`${id}-amber`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FDE68A" />
          <stop offset="1" stopColor="#FCD34D" />
        </linearGradient>
      </defs>
      <g fill="#93C5FD">
        <circle cx="5" cy="15.5" r="4" />
        <rect x="1" y="22" width="8" height="9.5" rx="4" />
      </g>
      <g fill="#60A5FA">
        <circle cx="16" cy="10" r="4" />
        <rect x="12" y="16.5" width="8" height="15" rx="4" />
      </g>
      <circle cx="27" cy="5" r="4.5" fill={`url(#${id}-amber)`} />
      <rect x="23" y="11.5" width="8" height="20" rx="4" fill={`url(#${id}-blue)`} />
    </svg>
  );
}
