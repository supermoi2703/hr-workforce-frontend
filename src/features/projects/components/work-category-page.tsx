"use client";

import { Fragment, useMemo, useState } from "react";
import { ArchiveIcon, ArchiveRestoreIcon, MoreHorizontalIcon, PencilIcon, PlusIcon, SearchIcon, Trash2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, ErrorState } from "@/components/shared/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { deleteWorkCategory, setWorkCategoryActive } from "../work-api";
import { useSkillOptions, useWorkCategoryCatalog, useWorkErrorMessage, useWorkMutation } from "../work-hooks";
import {
  CATEGORY_STATUSES,
  categoryCounts,
  filterCategories,
  formatMinutes,
  groupByPhase,
  nextSortOrder,
  type CategoryStatus,
} from "../work-rules";
import { PHASE_COLOR } from "../timeline/timeline-colors";
import type { WorkCategory } from "../work-types";
import { WorkCategoryFormDialog, type WorkCategoryFormTarget } from "./work-category-form-dialog";

const COLUMN_COUNT = 5;

type Pending = { kind: "toggle" | "delete"; category: WorkCategory } | null;

/**
 * Trang /work-categories (work-category:manage: ADMIN, MANAGER): bảng nhóm công việc gom theo giai đoạn (màu chấm như
 * thanh Gantt), cột giờ mặc định thẳng hàng để so, kỹ năng gợi ý kèm mức, số việc đang dùng. Nhóm đã có việc chỉ ngừng dùng; nhóm chưa việc nào dùng
 * (tạo nhầm) xoá được. Danh mục nhỏ (~10–30 nhóm) nên tải một lần, lọc ở frontend. Luật: README backend module project
 * mục 7.1.
 */
export function WorkCategoryPage() {
  const t = useTranslations("ProjectWork.Categories");
  const tWork = useTranslations("ProjectWork");
  const query = useWorkCategoryCatalog();
  const skillOptions = useSkillOptions();
  const errorMessage = useWorkErrorMessage();
  const [status, setStatus] = useState<CategoryStatus>("active");
  const [text, setText] = useState("");
  const [form, setForm] = useState<WorkCategoryFormTarget>(null);
  const [pending, setPending] = useState<Pending>(null);
  // Giữ mục vừa chọn để chữ trong hộp xác nhận không đổi khi hộp đang đóng (pending đã về null).
  const [lastPending, setLastPending] = useState<Pending>(null);
  const toggle = useWorkMutation((category: WorkCategory) => setWorkCategoryActive(category.id, !category.active));
  const remove = useWorkMutation((category: WorkCategory) => deleteWorkCategory(category.id));

  const all = useMemo(() => query.data ?? [], [query.data]);
  const counts = useMemo(() => categoryCounts(all), [all]);
  const groups = useMemo(() => groupByPhase(filterCategories(all, { status, text })), [all, status, text]);
  const skillNames = useMemo(() => new Map((skillOptions.data ?? []).map((skill) => [skill.id, skill.name])), [skillOptions.data]);

  function ask(next: NonNullable<Pending>) {
    setPending(next);
    setLastPending(next);
  }
  const shown = pending ?? lastPending;

  function confirm() {
    const target = pending!;
    const action =
      target.kind === "delete"
        ? remove.mutateAsync(target.category).then(() => toast.success(t("deleted", { name: target.category.name })))
        : toggle.mutateAsync(target.category).then((result) => toast.success(t(result.active ? "activated" : "deactivated", { name: result.name })));
    return action.catch((error: unknown) => {
      toast.error(errorMessage(error));
      throw error;
    });
  }

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={
          <Button onClick={() => setForm("create")}>
            <PlusIcon /> {t("add")}
          </Button>
        }
      />

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <Tabs value={status} onValueChange={(value) => setStatus(value as CategoryStatus)}>
          <TabsList aria-label={t("status")}>
            {CATEGORY_STATUSES.map((value) => (
              <TabsTrigger key={value} value={value}>
                {t(`statusFilter.${value}`)}
                <span className="text-muted-foreground tabular-nums">{counts[value]}</span>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <div className="relative w-full sm:ml-auto sm:w-64">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            type="search"
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder={t("search")}
            aria-label={t("search")}
            className="bg-card pl-8"
          />
        </div>
      </div>

      {query.isPending ? (
        <div className="space-y-2" aria-hidden>
          {[0, 1, 2, 3, 4, 5].map((row) => (
            <Skeleton key={row} className="h-12 w-full" />
          ))}
        </div>
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      ) : groups.length === 0 ? (
        <EmptyState
          className="border border-dashed py-12"
          title={text ? t("noMatchTitle") : status === "inactive" ? t("noInactiveTitle") : t("emptyTitle")}
          description={text ? t("noMatch") : status === "inactive" ? t("noInactive") : t("empty")}
        />
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="md:w-[42%]">{t("name")}</TableHead>
                <TableHead className="w-20 text-right">{t("hours")}</TableHead>
                <TableHead className="hidden md:table-cell">{t("skills")}</TableHead>
                <TableHead className="hidden w-28 text-right sm:table-cell">{t("used")}</TableHead>
                <TableHead className="w-12">
                  <span className="sr-only">{t("actions")}</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {groups.map((group) => (
                <Fragment key={group.phase}>
                  <TableRow className="bg-muted/60 hover:bg-muted/60">
                    <TableCell colSpan={COLUMN_COUNT} className="border-l-4 py-2.5" style={{ borderLeftColor: PHASE_COLOR[group.phase] }}>
                      <span className="flex items-center gap-2">
                        <span className="text-sm font-semibold">{tWork(`phase.${group.phase}`)}</span>
                        <Badge variant="secondary" className="tabular-nums">
                          {t("groupCount", { count: group.items.length })}
                        </Badge>
                      </span>
                    </TableCell>
                  </TableRow>
                  {group.items.map((category) => (
                    <CategoryRow
                      key={category.id}
                      category={category}
                      skillNames={skillNames}
                      onEdit={() => setForm(category)}
                      onToggle={() => ask({ kind: "toggle", category })}
                      onDelete={() => ask({ kind: "delete", category })}
                    />
                  ))}
                </Fragment>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <WorkCategoryFormDialog target={form} nextSortOrder={nextSortOrder(all)} onClose={() => setForm(null)} />
      <ConfirmDialog
        open={!!pending}
        onOpenChange={(open) => !open && setPending(null)}
        title={
          shown?.kind === "delete"
            ? t("deleteTitle", { name: shown.category.name })
            : t(shown?.category.active ? "deactivateTitle" : "activateTitle", { name: shown?.category.name ?? "" })
        }
        description={
          shown?.kind === "delete"
            ? t("deleteDescription")
            : shown?.category.active
              ? t("deactivateDescription", { count: shown.category.taskCount })
              : t("activateDescription")
        }
        confirmLabel={shown?.kind === "delete" ? t("delete") : shown?.category.active ? t("deactivate") : t("activate")}
        destructive={shown?.kind === "delete" || !!shown?.category.active}
        onConfirm={confirm}
      />
    </div>
  );
}

function CategoryRow({
  category,
  skillNames,
  onEdit,
  onToggle,
  onDelete,
}: {
  category: WorkCategory;
  skillNames: Map<string, string>;
  onEdit: () => void;
  onToggle: () => void;
  onDelete: () => void;
}) {
  const t = useTranslations("ProjectWork.Categories");
  const tWork = useTranslations("ProjectWork");
  const used = category.taskCount > 0;
  const muted = !category.active && "text-muted-foreground";

  return (
    <TableRow>
      <TableCell className="py-3 whitespace-normal">
        <span className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <span className={cn("font-medium", muted)}>{category.name}</span>
          <span className="font-mono text-xs text-muted-foreground">{category.code}</span>
          {!category.active && (
            <Badge variant="warning" className="self-center">
              <ArchiveIcon aria-hidden /> {t("inactive")}
            </Badge>
          )}
        </span>
        {category.description && (
          <p className="mt-1 max-w-prose text-xs text-pretty break-words text-muted-foreground">{category.description}</p>
        )}
      </TableCell>
      <TableCell className={cn("text-right text-base font-semibold tabular-nums", muted)}>
        {formatMinutes(category.defaultMinutes)}
      </TableCell>
      <TableCell className="hidden whitespace-normal md:table-cell">
        {category.skills.length > 0 ? (
          <ul className="flex flex-wrap gap-1.5" aria-label={t("skills")}>
            {category.skills.map((skill) => (
              <li key={skill.skillId}>
                <SkillChip
                  name={skillNames.get(skill.skillId) ?? tWork("unknownSkill")}
                  level={skill.minLevel}
                  label={t("skillLevel", { level: skill.minLevel })}
                  muted={!category.active}
                />
              </li>
            ))}
          </ul>
        ) : (
          <span className="text-xs text-muted-foreground">{t("noSkills")}</span>
        )}
      </TableCell>
      <TableCell className="hidden text-right text-sm text-muted-foreground sm:table-cell">
        {used
          ? t.rich("tasks", {
              count: category.taskCount,
              n: (chunks) => <span className="font-semibold text-foreground tabular-nums">{chunks}</span>,
            })
          : "—"}
      </TableCell>
      <TableCell>
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={t("actionsFor", { name: category.name })} />}>
            <MoreHorizontalIcon />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuItem onClick={onEdit}>
              <PencilIcon /> {t("edit")}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onToggle}>
              {category.active ? <ArchiveIcon /> : <ArchiveRestoreIcon />} {category.active ? t("deactivate") : t("activate")}
            </DropdownMenuItem>
            <DropdownMenuItem variant="destructive" disabled={used} onClick={onDelete}>
              <Trash2Icon />
              <span className="grid">
                {t("delete")}
                {used && <span className="text-xs text-muted-foreground">{t("deleteBlocked")}</span>}
              </span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </TableCell>
    </TableRow>
  );
}

/** Chip kỹ năng: nền xanh nhạt, mức tối thiểu là ô số đặc màu ở cuối để nhìn lướt thấy "cần ai, giỏi tới đâu". */
function SkillChip({ name, level, label, muted }: { name: string; level: number; label: string; muted: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md py-0.5 pr-0.5 pl-2 text-xs font-medium",
        muted ? "bg-muted text-muted-foreground" : "bg-info/10 text-info dark:bg-info/15",
      )}
    >
      {name}
      <span
        className={cn(
          "min-w-5 rounded px-1 text-center font-semibold tabular-nums",
          muted ? "bg-muted-foreground/20" : "bg-info text-info-foreground",
        )}
        title={label}
        aria-label={label}
      >
        {level}
      </span>
    </span>
  );
}
