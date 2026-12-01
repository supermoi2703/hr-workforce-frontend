"use client";

import { useState, type FormEvent } from "react";
import { PlusIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { formatDate } from "@/lib/format";
import { daysInRange } from "../calendar";
import { SPECIAL_DAY_KINDS, type DayBatchResult, type DayFailure, type SpecialDayInput, type SpecialDayKind } from "../types";
import { DayFailures } from "./day-failures";

const COMPANY = "company";

type OccasionInput = Omit<SpecialDayInput, "day"> & { days: string[] };
type AddOccasionProps = {
  initialDay: string;
  initialScope: string | null;
  scopes: readonly (string | null)[];
  scopeName: (id: string | null) => string;
  pending: boolean;
  onCreate: (input: OccasionInput) => Promise<DayBatchResult>;
};

export function AddOccasionDialog(props: AddOccasionProps) {
  const t = useTranslations("OfficeCalendar");
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={(next) => !props.pending && setOpen(next)}>
      <DialogTrigger render={<Button />}><PlusIcon />{t("add")}</DialogTrigger>
      <DialogContent showCloseButton={false} className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("add")}</DialogTitle>
          <DialogDescription>{t("addDescription")}</DialogDescription>
        </DialogHeader>
        {open && <OccasionForm {...props} onClose={() => setOpen(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function OccasionForm({ initialDay, initialScope, scopes, scopeName, pending, onCreate, onClose }: AddOccasionProps & {
  onClose: () => void;
}) {
  const t = useTranslations("OfficeCalendar");
  const common = useTranslations("Common");
  const [name, setName] = useState("");
  const [kind, setKind] = useState<SpecialDayKind>("HOLIDAY");
  const [officeId, setOfficeId] = useState(initialScope);
  const [from, setFrom] = useState(initialDay);
  const [to, setTo] = useState(initialDay);
  const [skippedDays, setSkippedDays] = useState<string[]>([]);
  const [failures, setFailures] = useState<DayFailure[]>([]);

  const singleDay = kind === "WORKDAY";
  const dates = daysInRange(from, singleDay ? from : to);
  const selectedDays = singleDay ? dates : dates.filter((day) => !skippedDays.includes(day));
  const canSubmit = selectedDays.length > 0 && Boolean(name.trim()) && scopes.includes(officeId);

  function changeFrom(day: string) {
    setFrom(day);
    if (to < day || to === from) setTo(day);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmit || pending) return;
    const result = await onCreate({ officeId, kind, name: name.trim(), days: selectedDays });
    setFailures(result.failures);
    if (result.succeeded.length) toast.success(t("created", { count: result.succeeded.length }));
    if (!result.failures.length) onClose();
    else setSkippedDays((current) => [...current, ...result.succeeded]);
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <fieldset disabled={pending} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="occasion-name">{t("name")}</Label>
          <Input id="occasion-name" value={name} maxLength={100} required onChange={(event) => setName(event.target.value)} />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="min-w-0 space-y-2">
            <Label htmlFor="occasion-kind">{t("kind")}</Label>
            <Select value={kind} disabled={pending} onValueChange={(value) => value && setKind(value)}>
              <SelectTrigger id="occasion-kind" className="w-full"><SelectValue>{t(`kinds.${kind}`)}</SelectValue></SelectTrigger>
              <SelectContent>
                {SPECIAL_DAY_KINDS.map((value) => <SelectItem key={value} value={value}>{t(`kinds.${value}`)}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="min-w-0 space-y-2">
            <Label htmlFor="occasion-scope">{t("scope")}</Label>
            <Select value={officeId ?? COMPANY} disabled={pending} onValueChange={(value) => value && setOfficeId(value === COMPANY ? null : value)}>
              <SelectTrigger id="occasion-scope" className="w-full"><SelectValue>{scopeName(officeId)}</SelectValue></SelectTrigger>
              <SelectContent>
                {scopes.map((id) => <SelectItem key={id ?? COMPANY} value={id ?? COMPANY}>{scopeName(id)}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>
        {kind === "EVENT" && <p className="text-sm text-muted-foreground">{t("eventHint")}</p>}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="min-w-0 space-y-2">
            <Label htmlFor="occasion-from">{t(singleDay ? "day" : "from")}</Label>
            <Input id="occasion-from" type="date" value={from} onChange={(event) => changeFrom(event.target.value)} required />
          </div>
          {!singleDay && (
            <div className="min-w-0 space-y-2">
              <Label htmlFor="occasion-to">{t("to")}</Label>
              <Input id="occasion-to" type="date" value={to} min={from || undefined} onChange={(event) => setTo(event.target.value)} required />
            </div>
          )}
        </div>
        {!singleDay && dates.length > 0 && (
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">{t("includeDays")}</legend>
            <div className="grid max-h-40 gap-2 overflow-auto rounded-lg border p-3 sm:grid-cols-2">
              {dates.map((day) => (
                <Label key={day} className="cursor-pointer gap-2">
                  <Checkbox
                    disabled={pending}
                    checked={!skippedDays.includes(day)}
                    onCheckedChange={(checked) => setSkippedDays((current) => checked ? current.filter((date) => date !== day) : [...current, day])}
                  />
                  <time dateTime={day}>{formatDate(day)}</time>
                </Label>
              ))}
            </div>
          </fieldset>
        )}
      </fieldset>
      <DayFailures title={t("createFailures")} failures={failures} />
      <DialogFooter>
        <Button type="button" variant="outline" disabled={pending} onClick={onClose}>{common("cancel")}</Button>
        <Button type="submit" disabled={pending || !canSubmit}>{pending && <Spinner />}{t("save")}</Button>
      </DialogFooter>
    </form>
  );
}
