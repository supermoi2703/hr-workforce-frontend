"use client";

import { useMemo } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { CircleAlertIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { isApiError } from "@/lib/api/errors";
import { applyServerFieldErrors } from "@/lib/forms";
import { createWorkCategory, updateWorkCategory } from "../work-api";
import { useSkillOptions, useWorkErrorMessage, useWorkMutation } from "../work-hooks";
import { minutesToHoursText, parseHours, toCategoryInput } from "../work-rules";
import { WORK_PHASES, type TaskSkillInput, type WorkCategory, type WorkCategoryInput, type WorkPhase } from "../work-types";
import { TaskSkillsField } from "./task-skills-field";

const FORM_ID = "work-category-form";
/** Như backend: mã 2–40 ký tự, chữ / số / gạch, bắt đầu bằng chữ hoặc số. */
const CODE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{1,39}$/;
const MAX_SKILLS = 20;
const MAX_MINUTES = 100_000;

/** null = đóng; "create" = thêm mới; WorkCategory = sửa. */
export type WorkCategoryFormTarget = "create" | WorkCategory | null;

/** Thêm / sửa một nhóm công việc (work-category:manage). */
export function WorkCategoryFormDialog({
  target,
  nextSortOrder,
  onClose,
}: {
  target: WorkCategoryFormTarget;
  /** Thứ tự cho nhóm mới (cuối giai đoạn). */
  nextSortOrder: number;
  onClose: () => void;
}) {
  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-2xl">
        {target && (
          <CategoryForm
            key={target === "create" ? "new" : target.id}
            category={target === "create" ? undefined : target}
            nextSortOrder={nextSortOrder}
            onDone={onClose}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function CategoryForm({ category, nextSortOrder, onDone }: { category: WorkCategory | undefined; nextSortOrder: number; onDone: () => void }) {
  const t = useTranslations("ProjectWork.Categories.Form");
  const tWork = useTranslations("ProjectWork");
  const tCommon = useTranslations("Common");
  const errorMessage = useWorkErrorMessage();
  const skillOptions = useSkillOptions();

  const schema = useMemo(
    () =>
      z.object({
        name: z.string().trim().min(1, t("nameRequired")).max(100, t("nameTooLong")),
        code: z.string().trim().regex(CODE_PATTERN, t("codeInvalid")),
        phase: z.enum(WORK_PHASES, { error: t("phaseRequired") }),
        hours: z.string().refine((value) => {
          const minutes = parseHours(value);
          return minutes !== null && minutes >= 1 && minutes <= MAX_MINUTES;
        }, t("hoursInvalid")),
        description: z.string().max(500, t("descriptionTooLong")),
        skills: z.array(z.object({ skillId: z.string(), minLevel: z.number().nullable() })).max(MAX_SKILLS),
      }),
    [t],
  );
  type Values = z.infer<typeof schema>;

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: category?.name ?? "",
      code: category?.code ?? "",
      phase: category?.phase ?? ("" as WorkPhase),
      hours: category ? minutesToHoursText(category.defaultMinutes) : "",
      description: category?.description ?? "",
      skills: category?.skills.map((skill) => ({ skillId: skill.skillId, minLevel: skill.minLevel })) ?? [],
    },
  });

  const mutation = useWorkMutation((body: WorkCategoryInput) =>
    category ? updateWorkCategory(category.id, body) : createWorkCategory(body),
  );

  function submit(values: Values) {
    const body = toCategoryInput({ ...values, sortOrder: category ? category.sortOrder : nextSortOrder });
    mutation.mutate(body, {
      onSuccess: (result) => {
        toast.success(t(category ? "saved" : "created", { name: result.name }));
        onDone();
      },
      onError: (error) => {
        if (applyServerFieldErrors(error, form.setError)) return;
        if (isApiError(error) && error.code === "WORK_CATEGORY_CODE_EXISTS") {
          form.setError("code", { type: "server", message: errorMessage(error) }, { shouldFocus: true });
        }
      },
    });
  }

  const fieldError =
    (isApiError(mutation.error) && mutation.error.code === "WORK_CATEGORY_CODE_EXISTS") ||
    (isApiError(mutation.error) && mutation.error.fieldErrors.length > 0);
  const { errors } = form.formState;
  const phaseItems = Object.fromEntries(WORK_PHASES.map((phase) => [phase, tWork(`phase.${phase}`)]));

  return (
    <>
      <DialogHeader>
        <DialogTitle>{category ? t("editTitle", { name: category.name }) : t("createTitle")}</DialogTitle>
        <DialogDescription>{category && category.taskCount > 0 ? t("usedNote", { count: category.taskCount }) : t("description")}</DialogDescription>
      </DialogHeader>

      {mutation.isError && !fieldError && (
        <Alert variant="destructive">
          <CircleAlertIcon />
          <AlertDescription>{errorMessage(mutation.error)}</AlertDescription>
        </Alert>
      )}

      <form id={FORM_ID} onSubmit={form.handleSubmit(submit)} noValidate className="-mx-1 flex max-h-[65vh] flex-col gap-6 overflow-y-auto px-1">
        <FieldSet>
          <FieldLegend variant="label" className="mb-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            {t("sectionInfo")}
          </FieldLegend>
          <FieldGroup className="gap-4">
            <Field data-invalid={!!errors.name}>
              <FieldLabel htmlFor="wc-name">{t("name")}</FieldLabel>
              <Input id="wc-name" autoComplete="off" placeholder={t("namePlaceholder")} aria-invalid={!!errors.name} {...form.register("name")} />
              <FieldError errors={[errors.name]} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2 sm:items-start">
              <Field data-invalid={!!errors.code}>
                <FieldLabel htmlFor="wc-code">{t("code")}</FieldLabel>
                <Input id="wc-code" autoComplete="off" className="font-mono uppercase" aria-invalid={!!errors.code} {...form.register("code")} />
                <FieldDescription>{t("codeHint")}</FieldDescription>
                <FieldError errors={[errors.code]} />
              </Field>
              <Controller
                control={form.control}
                name="phase"
                render={({ field }) => (
                  <Field data-invalid={!!errors.phase}>
                    <FieldLabel htmlFor="wc-phase">{t("phase")}</FieldLabel>
                    <Select value={field.value || null} onValueChange={(value) => value && field.onChange(value)} items={phaseItems}>
                      <SelectTrigger id="wc-phase" className="w-full" aria-invalid={!!errors.phase}>
                        <SelectValue placeholder={t("phasePlaceholder")} />
                      </SelectTrigger>
                      <SelectContent>
                        {WORK_PHASES.map((phase) => (
                          <SelectItem key={phase} value={phase}>
                            {phaseItems[phase]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FieldError errors={[errors.phase]} />
                  </Field>
                )}
              />
            </div>
            <Field data-invalid={!!errors.description}>
              <FieldLabel htmlFor="wc-description">{t("descriptionLabel")}</FieldLabel>
              <Textarea
                id="wc-description"
                rows={2}
                placeholder={t("descriptionPlaceholder")}
                aria-invalid={!!errors.description}
                {...form.register("description")}
              />
              <FieldError errors={[errors.description]} />
            </Field>
          </FieldGroup>
        </FieldSet>

        <FieldSet className="border-t pt-5">
          <FieldLegend variant="label" className="mb-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            {t("sectionEstimate")}
          </FieldLegend>
          <FieldGroup className="gap-4">
            <Field data-invalid={!!errors.hours}>
              <FieldLabel htmlFor="wc-hours">{t("hours")}</FieldLabel>
              <Input
                id="wc-hours"
                inputMode="decimal"
                autoComplete="off"
                placeholder="8"
                className="sm:w-40"
                aria-invalid={!!errors.hours}
                {...form.register("hours")}
              />
              <FieldDescription>{t("hoursHint")}</FieldDescription>
              <FieldError errors={[errors.hours]} />
            </Field>
            <Controller
              control={form.control}
              name="skills"
              render={({ field }) => (
                <Field>
                  <FieldLabel id="wc-skills-label">{t("skills")}</FieldLabel>
                  <FieldDescription>{t("skillsHint")}</FieldDescription>
                  <TaskSkillsField
                    value={field.value as TaskSkillInput[]}
                    onChange={(skills) => field.onChange(skills.map((skill) => ({ ...skill, minLevel: skill.minLevel ?? 1 })))}
                    options={skillOptions.data ?? []}
                    labelledBy="wc-skills-label"
                    requireLevel
                    max={MAX_SKILLS}
                  />
                </Field>
              )}
            />
          </FieldGroup>
        </FieldSet>
      </form>

      <DialogFooter>
        <DialogClose render={<Button variant="outline" />}>{tCommon("cancel")}</DialogClose>
        <Button type="submit" form={FORM_ID} disabled={mutation.isPending}>
          {mutation.isPending && <Spinner />}
          {t(category ? "save" : "create")}
        </Button>
      </DialogFooter>
    </>
  );
}
