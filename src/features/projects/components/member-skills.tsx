"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import type { MemberSkill } from "../types";

/** Số kỹ năng hiện thẳng trong ô; còn lại mở danh sách đầy đủ. */
const VISIBLE_SKILLS = 3;

/**
 * Kỹ năng của một thành viên trong tab Thành viên (chỉ người điều phối nhận được dữ liệu). Mức chưa xác nhận dùng viền
 * nét đứt và ghi "tự khai" trong tooltip.
 */
export function MemberSkills({ name, skills }: { name: string; skills: MemberSkill[] }) {
  const t = useTranslations("Projects.Members");
  if (skills.length === 0) return <span className="text-muted-foreground">—</span>;
  const shown = skills.slice(0, VISIBLE_SKILLS);
  const rest = skills.length - shown.length;
  return (
    <span className="flex min-w-40 flex-wrap items-center gap-1">
      {shown.map((skill) => (
        <SkillChip key={skill.skillId} skill={skill} />
      ))}
      {rest > 0 && (
        <Popover>
          <PopoverTrigger
            render={<Button variant="ghost" size="xs" className="h-6 px-1.5 text-xs text-muted-foreground" />}
            aria-label={t("allSkillsOf", { name })}
          >
            {t("moreSkills", { count: rest })}
          </PopoverTrigger>
          <PopoverContent align="start" className="w-72 gap-2">
            <PopoverTitle className="text-sm">{t("allSkillsOf", { name })}</PopoverTitle>
            <span className="flex flex-wrap gap-1">
              {skills.map((skill) => (
                <SkillChip key={skill.skillId} skill={skill} />
              ))}
            </span>
            <span className="text-xs text-muted-foreground">{t("skillsLegend")}</span>
          </PopoverContent>
        </Popover>
      )}
    </span>
  );
}

function SkillChip({ skill }: { skill: MemberSkill }) {
  const t = useTranslations("Projects.Members");
  return (
    <span
      title={skill.confirmed ? t("skillConfirmed", { level: skill.level }) : t("skillSelfDeclared", { level: skill.level })}
      className={cn(
        "inline-flex h-6 items-center gap-1 rounded-full border px-2 text-xs whitespace-nowrap",
        skill.confirmed ? "border-transparent bg-muted" : "border-dashed",
      )}
    >
      {skill.name}
      <span className="font-medium tabular-nums text-muted-foreground">{skill.level}</span>
    </span>
  );
}
