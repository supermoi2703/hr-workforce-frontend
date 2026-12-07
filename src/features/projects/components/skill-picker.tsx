"use client";

import { useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { PlusIcon, SearchIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { groupSkillOptions } from "../work-rules";
import type { SkillOption } from "../work-types";

/**
 * Nút "Thêm kỹ năng" mở ô tìm + danh sách gom theo loại (danh mục có vài chục kỹ năng, Select thường dài và đè lên form).
 * Chọn xong vẫn mở để thêm tiếp; ↑ ↓ chọn, Enter thêm, Esc đóng.
 */
export function SkillPicker({
  options,
  chosen,
  onPick,
}: {
  options: SkillOption[];
  chosen: ReadonlySet<string>;
  onPick: (skillId: string) => void;
}) {
  const t = useTranslations("ProjectWork");
  const tCategory = useTranslations("Skills.Categories");
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const baseId = useId();

  const groups = useMemo(() => groupSkillOptions(options, chosen, text), [options, chosen, text]);
  const flat = groups.flatMap((group) => group.items);
  const current = flat[Math.min(active, flat.length - 1)];
  const optionId = (id: string) => `${baseId}-${id}`;

  function pick(skillId: string) {
    onPick(skillId);
    setText("");
    setActive(0);
    inputRef.current?.focus();
  }

  function move(delta: number) {
    if (flat.length === 0) return;
    const next = (Math.min(active, flat.length - 1) + delta + flat.length) % flat.length;
    setActive(next);
    listRef.current?.querySelector(`#${CSS.escape(optionId(flat[next].id))}`)?.scrollIntoView({ block: "nearest" });
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      move(1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      move(-1);
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (current) pick(current.id);
    }
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) {
          setText("");
          setActive(0);
        }
      }}
    >
      <PopoverTrigger render={<Button type="button" variant="outline" size="sm" className="w-fit" />}>
        <PlusIcon data-icon="inline-start" />
        {t("addSkill")}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 gap-0 p-0" initialFocus={inputRef}>
        <div className="relative border-b">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            ref={inputRef}
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              setActive(0);
            }}
            onKeyDown={onKeyDown}
            placeholder={t("skillSearch")}
            aria-label={t("skillSearch")}
            role="combobox"
            aria-expanded
            aria-controls={`${baseId}-list`}
            aria-activedescendant={current ? optionId(current.id) : undefined}
            autoComplete="off"
            className="h-10 rounded-none border-0 pl-9 shadow-none focus-visible:ring-0"
          />
        </div>
        <div ref={listRef} id={`${baseId}-list`} role="listbox" aria-label={t("addSkill")} className="max-h-64 overflow-y-auto p-1">
          {flat.length === 0 ? (
            <p className="px-2 py-6 text-center text-sm text-muted-foreground">{t("skillNoMatch")}</p>
          ) : (
            groups.map((group) => (
              <div key={group.category} role="group" aria-label={categoryLabel(tCategory, group.category)}>
                <div className="px-2 pt-2 pb-1 text-xs font-medium text-muted-foreground">
                  {categoryLabel(tCategory, group.category)}
                </div>
                {group.items.map((option) => (
                  <div
                    key={option.id}
                    id={optionId(option.id)}
                    role="option"
                    aria-selected={option.id === current?.id}
                    onMouseDown={(event) => event.preventDefault()}
                    onMouseEnter={() => setActive(flat.indexOf(option))}
                    onClick={() => pick(option.id)}
                    className={cn(
                      "cursor-pointer rounded-md px-2 py-1.5 text-sm",
                      option.id === current?.id && "bg-accent text-accent-foreground",
                    )}
                  >
                    {option.name}
                  </div>
                ))}
              </div>
            ))
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function categoryLabel(t: ReturnType<typeof useTranslations<"Skills.Categories">>, category: string): string {
  return t.has(category as never) ? t(category as never) : category;
}
