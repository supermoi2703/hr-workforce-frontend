"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { IconTile } from "@/components/shared/icon-tile";
import { cn } from "@/lib/utils";
import { SLIDES, stackSlot } from "../photo-stack";
import { TiltCard } from "./tilt-card";

const INTERVAL_MS = 2500;

/**
 * Chồng thẻ ảnh: thẻ trên cùng tự bay ra sau cùng mỗi vài giây, rê chuột vào thì dừng và thẻ nghiêng 3D.
 * Không tự lật khi người dùng bật "giảm chuyển động" của hệ điều hành hoặc khi tab đang ẩn.
 */
export function PhotoStack() {
  const t = useTranslations("Auth.Showcase");
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) setActive((current) => (current + 1) % SLIDES.length);
    }, INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [paused, active]);

  return (
    // overflow-x-clip: thẻ vừa lật trượt sang phải ngoài khung, nếu không cắt sẽ sinh thanh cuộn ngang làm trang giật và vỡ bố cục.
    <div className="flex flex-col items-center gap-6 overflow-x-clip px-2">
      <div
        aria-hidden
        className="relative mt-8 aspect-[4/3] w-full max-w-xl"
        onPointerEnter={() => setPaused(true)}
        onPointerLeave={() => setPaused(false)}
      >
        {SLIDES.map((slide, index) => {
          const slot = stackSlot(index, active, SLIDES.length);
          const top = slot.position === 0;
          return (
            <div
              key={slide.key}
              className="absolute inset-0 transition-[transform,opacity] duration-500 ease-out will-change-transform"
              style={{ transform: slot.transform, opacity: slot.opacity, zIndex: slot.zIndex }}
            >
              <TiltCard enabled={top} className="overflow-hidden rounded-xl border bg-muted bg-gradient-to-br from-muted to-accent shadow-md">
                <Image
                  src={slide.src}
                  alt=""
                  fill
                  sizes="576px"
                  // Phục vụ nguyên file (đã nén WebP sẵn) thay vì để Next nén lại ở chất lượng 75 làm ảnh mờ; tải lười nên máy
                  // hẹp (nửa phải bị ẩn) không tải.
                  unoptimized
                  className="object-cover"
                  draggable={false}
                />
                {/* Lớp tối nhẹ ở đáy để nhãn dễ đọc trên mọi ảnh và cả chế độ tối. */}
                <span className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/40 to-transparent" />
                <span className="absolute bottom-3 left-3 flex items-center gap-2 rounded-lg bg-card/90 py-1 pr-3 pl-1 text-sm font-medium shadow-sm backdrop-blur">
                  <IconTile icon={slide.icon} tone={slide.tone} className="size-6" />
                  {t(`slides.${slide.key}`)}
                </span>
              </TiltCard>
            </div>
          );
        })}
      </div>

      <div className="flex items-center gap-1.5">
        {SLIDES.map((slide, index) => (
          <button
            key={slide.key}
            type="button"
            aria-label={t("goTo", { n: index + 1 })}
            aria-current={index === active}
            onClick={() => setActive(index)}
            className={cn(
              "h-1.5 rounded-full bg-foreground/20 transition-all duration-300 outline-none hover:bg-foreground/40 focus-visible:ring-2 focus-visible:ring-ring",
              index === active ? "w-6 bg-primary hover:bg-primary" : "w-1.5",
            )}
          />
        ))}
      </div>
    </div>
  );
}
