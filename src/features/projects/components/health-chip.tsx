"use client";

import { CircleAlertIcon, CircleCheckIcon, TriangleAlertIcon, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import type { ProjectHealth } from "../rules";

export const HEALTH_TONE: Record<ProjectHealth, { icon: LucideIcon; chip: string; dot: string; bar: string }> = {
  ON_TRACK: { icon: CircleCheckIcon, chip: "bg-success/10 text-success", dot: "bg-success", bar: "bg-success" },
  AT_RISK: { icon: TriangleAlertIcon, chip: "bg-warning/10 text-warning", dot: "bg-pending", bar: "bg-pending" },
  OFF_TRACK: { icon: CircleAlertIcon, chip: "bg-destructive/10 text-destructive", dot: "bg-destructive", bar: "bg-destructive" },
};

/**
 * Nhãn sức khoẻ dự án (kiểu Linear: On track / At risk / Off track), tính từ việc trễ hạn (`projectHealth`). Tooltip nêu
 * luật để người xem biết vì sao. `onHero`: bản đặt trên băng màu (nền trắng mờ, chữ trắng, chấm màu).
 */
export function HealthChip({ health, onHero = false, className }: { health: ProjectHealth; onHero?: boolean; className?: string }) {
  const t = useTranslations("Projects.health");
  const tone = HEALTH_TONE[health];
  const Icon = tone.icon;
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <span
            tabIndex={0}
            className={cn(
              "inline-flex h-5 w-fit shrink-0 cursor-default items-center gap-1 rounded-full px-2 text-xs font-medium whitespace-nowrap",
              onHero ? "border border-hero-foreground/30 bg-hero-foreground/15 text-hero-foreground" : tone.chip,
              className,
            )}
          />
        }
      >
        {onHero ? <span aria-hidden className={cn("size-2 rounded-full ring-1 ring-hero-foreground/60", tone.dot)} /> : <Icon className="size-3" aria-hidden />}
        {t(health)}
      </TooltipTrigger>
      <TooltipContent className="max-w-64">{t("rule")}</TooltipContent>
    </Tooltip>
  );
}
