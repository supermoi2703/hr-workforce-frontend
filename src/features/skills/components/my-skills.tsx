"use client";

import { useState, type ReactNode } from "react";
import {
  BadgeCheckIcon,
  ChevronRightIcon,
  ClockIcon,
  ListChecksIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
  SearchXIcon,
  SparklesIcon,
  Trash2Icon,
  UserRoundXIcon,
  XIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { TintChip } from "@/components/shared/tint-chip";
import { EmptyState, ErrorState } from "@/components/shared/states";
import { formatDate, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { removeMySkill } from "../api";
import { isProfileRequired } from "../error-messages";
import { useMySkills, useSkillCatalog, useSkillErrorMessage, useSkillMutation } from "../hooks";
import { countByStatus, EMPTY_MY_FILTER, filterMySkills, mySkillView, undeclaredMatches, type MySkillFilter } from "../rules";
import type { EmployeeSkill } from "../types";
import { ConfirmationNote, ConfirmedByLine } from "./confirmation-info";
import { DeclareSkillDialog, type DeclareTarget } from "./declare-skill-dialog";
import { LevelLabel, SkillStatusChip } from "./skill-level";

type MySkillsProps = {
  /** Số kỹ năng chờ tôi xác nhận; không truyền = tôi không có tab "Chờ xác nhận". */
  pendingCount?: number;
  onOpenPending?: () => void;
  /** Ô tìm và chip trạng thái; giữ ở trang nên đổi tab rồi quay lại vẫn còn. */
  filter: MySkillFilter;
  onFilterChange: (filter: MySkillFilter) => void;
};

/**
 * Tab "Kỹ năng của tôi": một hàng tóm tắt gọn (tổng, chip đã / chờ xác nhận, link tới hàng chờ của tôi, nút khai; không
 * băng màu vì chỉ có vài con số), bên dưới là thẻ từng kỹ năng gom theo nhóm. Lời quản lý nằm trong thẻ.
 */
export function MySkills({ pendingCount, onOpenPending, filter, onFilterChange }: MySkillsProps) {
  const t = useTranslations("Skills.Mine");
  const tCategory = useTranslations("Skills.Categories");
  const query = useMySkills();
  const catalog = useSkillCatalog();
  const [target, setTarget] = useState<DeclareTarget | null>(null);
  const [removing, setRemoving] = useState<EmployeeSkill | null>(null);
  const errorMessage = useSkillErrorMessage();
  const remove = useSkillMutation((skill: EmployeeSkill) => removeMySkill(skill.skillId));

  if (query.isPending) return <MySkillsSkeleton />;
  if (query.error && isProfileRequired(query.error)) {
    return <EmptyState className="border border-dashed py-16" icon={<UserRoundXIcon />} title={t("noProfileTitle")} description={t("noProfile")} />;
  }
  if (query.error) return <ErrorState error={query.error} onRetry={() => query.refetch()} />;

  const skills = query.data;
  const counts = countByStatus(skills);
  const filtered = filterMySkills(skills, filter, (category) => tCategory(category));
  const filtering = filter.text.trim() !== "" || filter.status !== "all";
  // Kỹ năng trong danh mục chưa khai mà khớp chữ đang tìm: trả lời "mình có kỹ năng này chưa" và cho khai ngay.
  const suggestions = undeclaredMatches(catalog.data ?? [], skills, filter.text);
  const toggleStatus = (status: MySkillFilter["status"]) =>
    onFilterChange({ ...filter, status: filter.status === status ? "all" : status });
  return (
    <div className="flex flex-col gap-4">
      <section aria-label={t("bannerTitle")} className="flex flex-col gap-2">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <p className="flex items-baseline gap-1.5">
              <span className="text-2xl leading-none font-semibold tracking-tight tabular-nums">{counts.total}</span>
              <span className="text-sm text-muted-foreground">{t("bannerUnit", { count: counts.total })}</span>
            </p>
            {counts.confirmed > 0 && (
              <StatusToggle pressed={filter.status === "confirmed"} onClick={() => toggleStatus("confirmed")}>
                <TintChip icon={BadgeCheckIcon} tone="leave" className="text-success">
                  {t("summaryConfirmed", { count: counts.confirmed })}
                </TintChip>
              </StatusToggle>
            )}
            {counts.pending > 0 && (
              <StatusToggle pressed={filter.status === "pending"} onClick={() => toggleStatus("pending")}>
                <TintChip icon={ClockIcon} tone="approval" className="text-warning">
                  {t("summaryPending", { count: counts.pending })}
                </TintChip>
              </StatusToggle>
            )}
            {pendingCount && onOpenPending ? (
              <Button variant="link" size="sm" className="h-auto px-0" onClick={onOpenPending}>
                <ListChecksIcon data-icon="inline-start" />
                {t("toConfirm", { count: pendingCount })}
                <ChevronRightIcon data-icon="inline-end" />
              </Button>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {skills.length > 0 && (
              <div className="relative w-full sm:w-64">
                <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                <Input
                  type="search"
                  value={filter.text}
                  onChange={(event) => onFilterChange({ ...filter, text: event.target.value })}
                  onKeyDown={(event) => event.key === "Escape" && onFilterChange({ ...filter, text: "" })}
                  placeholder={t("search")}
                  aria-label={t("search")}
                  className="pr-8 pl-8 [&::-webkit-search-cancel-button]:hidden"
                />
                {filter.text && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    className="absolute top-1/2 right-1 -translate-y-1/2"
                    aria-label={t("searchClear")}
                    onClick={() => onFilterChange({ ...filter, text: "" })}
                  >
                    <XIcon />
                  </Button>
                )}
              </div>
            )}
            <Button onClick={() => setTarget({ mode: "create" })}>
              <PlusIcon data-icon="inline-start" /> {t("add")}
            </Button>
          </div>
        </div>
        {counts.pending > 0 && <p className="text-sm text-muted-foreground">{t("pendingNote")}</p>}
      </section>

      {skills.length === 0 ? (
        <EmptyState className="border border-dashed py-16" icon={<SparklesIcon />} title={t("emptyTitle")} description={t("empty")} />
      ) : filtered.length === 0 ? (
        <NoMatch
          filter={filter}
          suggestions={suggestions}
          onDeclare={(skillId) => setTarget({ mode: "create", skillId })}
          onClear={() => onFilterChange(EMPTY_MY_FILTER)}
        />
      ) : (
        <>
          <MySkillCards skills={filtered} onEdit={(skill) => setTarget({ mode: "edit", skill })} onRemove={setRemoving} />
          {filtering && suggestions.length > 0 && (
            <SuggestionLine suggestions={suggestions} onDeclare={(skillId) => setTarget({ mode: "create", skillId })} />
          )}
        </>
      )}

      <DeclareSkillDialog target={target} declared={skills} onClose={() => setTarget(null)} />
      <ConfirmDialog
        open={!!removing}
        onOpenChange={(open) => !open && setRemoving(null)}
        title={t("removeTitle", { name: removing?.skillName ?? "" })}
        description={t("removeDescription")}
        confirmLabel={t("remove")}
        destructive
        onConfirm={() =>
          remove.mutateAsync(removing!).then(
            () => toast.success(t("removed", { name: removing?.skillName ?? "" })),
            (error: unknown) => {
              toast.error(errorMessage(error));
              throw error;
            },
          )
        }
      />
    </div>
  );
}

/** Chip trạng thái bấm được để lọc; bấm lại thì bỏ lọc. Đang lọc thì có viền theo màu chữ của chip. */
function StatusToggle({ pressed, onClick, children }: { pressed: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        "cursor-pointer rounded-md ring-offset-2 ring-offset-background transition-shadow outline-none hover:opacity-85 focus-visible:ring-[3px] focus-visible:ring-ring/50",
        pressed && "ring-2 ring-primary",
      )}
    >
      {children}
    </button>
  );
}

/** Tìm không thấy: nói rõ chưa khai, mời khai kỹ năng khớp trong danh mục (chọn sẵn), hoặc bỏ lọc. */
function NoMatch({
  filter,
  suggestions,
  onDeclare,
  onClear,
}: {
  filter: MySkillFilter;
  suggestions: { id: string; name: string }[];
  onDeclare: (skillId: string) => void;
  onClear: () => void;
}) {
  const t = useTranslations("Skills.Mine");
  const text = filter.text.trim();
  const description = !text
    ? t("noMatchStatus")
    : suggestions.length > 0
      ? t("noMatchDeclare", { text })
      : t("noMatchCatalog", { text });
  return (
    <EmptyState
      className="border border-dashed py-12"
      icon={<SearchXIcon />}
      title={text ? t("noMatchTitle", { text }) : t("noMatchStatusTitle")}
      description={description}
      action={
        <div className="flex flex-wrap justify-center gap-2">
          {suggestions.map((skill) => (
            <Button key={skill.id} size="sm" onClick={() => onDeclare(skill.id)}>
              <PlusIcon data-icon="inline-start" /> {t("declareNamed", { name: skill.name })}
            </Button>
          ))}
          <Button size="sm" variant="outline" onClick={onClear}>
            {t("clearFilters")}
          </Button>
        </div>
      }
    />
  );
}

/** Có kết quả nhưng danh mục còn kỹ năng khớp mà mình chưa khai (vd tìm "java" thấy Java, còn JavaScript chưa khai). */
function SuggestionLine({ suggestions, onDeclare }: { suggestions: { id: string; name: string }[]; onDeclare: (skillId: string) => void }) {
  const t = useTranslations("Skills.Mine");
  return (
    <p className="flex flex-wrap items-center gap-x-1 gap-y-1 text-sm text-muted-foreground">
      {t("alsoUndeclared")}
      {suggestions.map((skill) => (
        <Button key={skill.id} variant="link" size="sm" className="h-auto px-1" onClick={() => onDeclare(skill.id)}>
          <PlusIcon data-icon="inline-start" /> {t("declareNamed", { name: skill.name })}
        </Button>
      ))}
    </p>
  );
}

type CardActions = { onEdit: (skill: EmployeeSkill) => void; onRemove: (skill: EmployeeSkill) => void };

/**
 * Mỗi kỹ năng một thẻ trong một lưới chung, xếp theo thứ tự nhóm (trong nhóm mức cao trước); tên nhóm ghi nhỏ ở đầu thẻ.
 * Không chia lưới và không có chip lọc theo nhóm: ô tìm khớp cả tên nhóm (gõ "framework") nên đủ để thu hẹp.
 * Thẻ cùng hàng cao bằng nhau và theo một khuôn: phần nội dung (ghi chú 1 dòng) ở trên, chân thẻ (ai xác nhận / lời quản lý
 * thu gọn / ngày khai) luôn sát đáy, nên các thẻ thẳng hàng dù có thẻ kèm ghi chú.
 */
function MySkillCards({ skills, ...actions }: { skills: EmployeeSkill[] } & CardActions) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {mySkillView(skills, "all").items.map((skill) => (
        <MySkillCard key={skill.skillId} skill={skill} {...actions} />
      ))}
    </ul>
  );
}

function MySkillCard({ skill, onEdit, onRemove }: { skill: EmployeeSkill } & CardActions) {
  const t = useTranslations("Skills.Mine");
  const tCommon = useTranslations("Skills");
  const tCategory = useTranslations("Skills.Categories");
  return (
    <li className="flex flex-col gap-2 rounded-xl border bg-card p-4">
      <div className="flex items-start gap-2">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
          <span className="w-full text-xs text-muted-foreground">{tCategory(skill.category)}</span>
          <span className="font-medium">{skill.skillName}</span>
          <SkillStatusChip skill={skill} />
          {!skill.skillActive && <Badge variant="outline">{tCommon("inactive")}</Badge>}
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={<Button variant="ghost" size="icon-sm" className="-mt-1 -mr-2" aria-label={t("actions", { name: skill.skillName })} />}
          >
            <MoreHorizontalIcon />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => onEdit(skill)}>
              <PencilIcon /> {t("edit")}
            </DropdownMenuItem>
            <DropdownMenuItem variant="destructive" onClick={() => onRemove(skill)}>
              <Trash2Icon /> {t("remove")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <LevelLabel level={skill.level} />
        {skill.yearsExperience !== null && (
          <span className="text-sm text-muted-foreground">{t("yearsShort", { years: formatNumber(skill.yearsExperience) })}</span>
        )}
      </div>
      {skill.note && (
        <p className="truncate text-sm text-muted-foreground" title={skill.note}>
          {skill.note}
        </p>
      )}
      <div className="mt-auto border-t pt-2">
        {skill.confirmedNote ? (
          <ConfirmationNote skill={skill} collapsible />
        ) : skill.confirmed ? (
          <ConfirmedByLine skill={skill} viewer="self" />
        ) : (
          <p className="text-xs text-muted-foreground">{t("declaredOn", { date: formatDate(skill.updatedAt) })}</p>
        )}
      </div>
    </li>
  );
}

function MySkillsSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-hidden>
      <div className="flex items-center justify-between">
        <Skeleton className="h-7 w-72" />
        <Skeleton className="h-8 w-32" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2].map((card) => (
          <div key={card} className="space-y-2.5 rounded-xl border p-4">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-3 w-48" />
            <Skeleton className="h-3 w-28" />
          </div>
        ))}
      </div>
    </div>
  );
}
