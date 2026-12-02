import { ClipboardCheckIcon, FolderKanbanIcon, TimerIcon, TreePalmIcon, type LucideIcon } from "lucide-react";
import type { DomainTone } from "@/components/shared/icon-tile";

export type PhotoSlide = {
  /** Khóa chữ trong `Auth.Showcase.slides`. */
  key: "attendance" | "leave" | "approval" | "projects";
  /** Ảnh nằm trong `public/login/` (WebP 4:3, rộng 1600px). */
  src: string;
  icon: LucideIcon;
  tone: DomainTone;
};

export const SLIDES: readonly PhotoSlide[] = [
  { key: "attendance", src: "/login/slide-1.webp", icon: TimerIcon, tone: "time" },
  { key: "leave", src: "/login/slide-2.webp", icon: TreePalmIcon, tone: "leave" },
  { key: "approval", src: "/login/slide-3.webp", icon: ClipboardCheckIcon, tone: "approval" },
  { key: "projects", src: "/login/slide-4.webp", icon: FolderKanbanIcon, tone: "project" },
];

/** Số thẻ nhìn thấy cùng lúc (thẻ trên cùng và hai thẻ lấp ló phía sau). */
const VISIBLE = 3;
const STEP_Y = 14;
const STEP_SCALE = 0.05;

export type StackSlot = {
  /** 0 là thẻ trên cùng. */
  position: number;
  opacity: number;
  transform: string;
  zIndex: number;
};

/**
 * Vị trí một thẻ trong chồng. Thẻ trên cùng thẳng; hai thẻ sau dịch lên, thu nhỏ, xoay lệch nhẹ xen kẽ; thẻ vừa bị lật đi
 * trượt sang phải và mờ dần; các thẻ còn lại nằm ẩn phía sau. Chỉ dùng transform và opacity để chạy mượt.
 */
export function stackSlot(index: number, active: number, count: number): StackSlot {
  const position = (((index - active) % count) + count) % count;
  const zIndex = count - position;

  if (position === 0) return { position, opacity: 1, transform: "translate3d(0,0,0) scale(1) rotate(0deg)", zIndex };

  // Thẻ vừa rời chồng (chỉ khi có đủ thẻ để phân biệt với thẻ ẩn phía sau).
  if (count > VISIBLE + 1 && position === count - 1) {
    return { position, opacity: 0, transform: "translate3d(60%,-8px,0) scale(0.96) rotate(8deg)", zIndex };
  }

  const depth = Math.min(position, VISIBLE);
  const tilt = position % 2 === 1 ? -2 : 2;
  return {
    position,
    opacity: position < VISIBLE ? 1 - position * 0.25 : 0,
    transform: `translate3d(0,${-depth * STEP_Y}px,0) scale(${1 - depth * STEP_SCALE}) rotate(${tilt}deg)`,
    zIndex,
  };
}
