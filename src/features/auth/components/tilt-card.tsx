"use client";

import { useRef, type PointerEvent, type ReactNode } from "react";
import { cn } from "@/lib/utils";

const MAX_TILT_DEG = 10;

/**
 * Nghiêng 3D theo con trỏ: góc nào bị trỏ thì góc đó lùi vào trong như bị ấn xuống, kèm vệt sáng bám theo con trỏ.
 * Vị trí con trỏ ghi thẳng vào CSS variable nên di chuột không làm React render lại. Chỉ chuột mới nghiêng (cảm ứng thì không).
 */
export function TiltCard({ enabled, className, children }: { enabled: boolean; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  function reset() {
    const el = ref.current;
    if (!el) return;
    el.style.setProperty("--rx", "0");
    el.style.setProperty("--ry", "0");
  }

  function onMove(event: PointerEvent<HTMLDivElement>) {
    const el = ref.current;
    if (!enabled || !el || event.pointerType !== "mouse") return;
    const box = el.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width; // 0..1
    const y = (event.clientY - box.top) / box.height;
    el.style.setProperty("--ry", String((x - 0.5) * 2)); // -1 (trái) .. 1 (phải)
    el.style.setProperty("--rx", String((y - 0.5) * 2)); // -1 (trên) .. 1 (dưới)
    el.style.setProperty("--gx", String(x * 100));
    el.style.setProperty("--gy", String(y * 100));
  }

  return (
    <div
      ref={ref}
      onPointerMove={onMove}
      onPointerLeave={reset}
      className={cn("group relative size-full transition-transform duration-200 ease-out will-change-transform", className)}
      style={{
        // rotateX dương làm mép trên lùi ra sau, rotateY dương làm mép phải lùi ra sau: trỏ vào mép nào, mép đó lùi vào.
        transform: `perspective(900px) rotateX(calc(var(--rx, 0) * -${MAX_TILT_DEG}deg)) rotateY(calc(var(--ry, 0) * ${MAX_TILT_DEG}deg))`,
      }}
    >
      {children}
      {enabled && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-0 transition-opacity duration-200 group-hover:opacity-100"
          style={{
            background:
              "radial-gradient(circle at calc(var(--gx, 50) * 1%) calc(var(--gy, 50) * 1%), rgb(255 255 255 / 0.28), transparent 55%)",
          }}
        />
      )}
    </div>
  );
}
