"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertCircleIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  FileTextIcon,
  MegaphoneIcon,
  RefreshCwIcon,
  SparklesIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { IconTile } from "@/components/shared/icon-tile";
import { MarkdownContent } from "@/features/announcements/components/markdown-content";
import { formatDate } from "@/lib/format";
import { getPolicyQaError } from "../error-messages";
import {
  announcementTitle,
  excerptParameters,
  formatParameterValue,
  humanizeExcerpt,
  parameterLabel,
  sourceTitle,
  type ParameterTranslate,
} from "../parameter-labels";
import type { PolicyQaAnswer, PolicyQaEntry, PolicyQaParameter, PolicyQaSource } from "../types";

/** Câu hỏi của người dùng, canh phải. */
export function QuestionBubble({ children }: { children: string }) {
  return (
    <div className="flex justify-end">
      <p className="max-w-[85%] rounded-2xl rounded-br-sm bg-primary px-4 py-2 text-sm break-words whitespace-pre-wrap text-primary-foreground">
        {children}
      </p>
    </div>
  );
}

/** Ô icon của trợ lý, đứng bên trái mỗi câu trả lời để phân biệt với câu hỏi của người dùng. */
export function AssistantAvatar() {
  const t = useTranslations("PolicyQa");
  return (
    <span role="img" aria-label={t("assistant")} className="mt-0.5 shrink-0">
      <IconTile icon={SparklesIcon} tone="project" className="size-8 rounded-full" />
    </span>
  );
}

/** Ba chấm nhấp nháy lệch pha: trợ lý đang tìm. Hiệu ứng tự tắt khi hệ điều hành bật "giảm chuyển động". */
function TypingDots() {
  return (
    <span className="inline-flex items-center gap-1" aria-hidden>
      {[0, 1, 2].map((dot) => (
        <span
          key={dot}
          className="size-1.5 animate-pulse rounded-full bg-muted-foreground"
          style={{ animationDelay: `${dot * 200}ms` }}
        />
      ))}
    </span>
  );
}

/** Câu trả lời của trợ lý theo trạng thái của một mục: đang tìm, đã trả lời / không có quy định, hoặc lỗi. */
export function AnswerCard({ entry, onRetry }: { entry: PolicyQaEntry; onRetry: (entry: PolicyQaEntry) => void }) {
  const t = useTranslations("PolicyQa");
  const tPolicyQaErrors = useTranslations("PolicyQa.errors");
  const tErrors = useTranslations("Errors");
  const tCommon = useTranslations("Common");

  if (entry.state === "pending") {
    return (
      <div
        className="flex items-center gap-2 rounded-xl border bg-card px-4 py-3 text-sm text-muted-foreground"
        role="status"
      >
        <TypingDots />
        {t("searching")}
      </div>
    );
  }
  if (entry.state === "error") {
    return (
      <Alert variant="destructive">
        <AlertCircleIcon />
        <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
          <span>{getPolicyQaError(entry.error, tPolicyQaErrors, tErrors)}</span>
          <Button variant="outline" size="sm" onClick={() => onRetry(entry)}>
            <RefreshCwIcon />
            {tCommon("retry")}
          </Button>
        </AlertDescription>
      </Alert>
    );
  }
  const answer = entry.answer;
  if (!answer) return null;
  if (!answer.answered) {
    return <NoAnswer />;
  }
  return <Answered answer={answer} />;
}

/** Không tìm thấy: nói rõ đã tìm ở đâu, gợi ý hỏi lại, và những gì trợ lý không xem được. */
function NoAnswer() {
  const t = useTranslations("PolicyQa");
  return (
    <div className="space-y-2 rounded-xl border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
      <p>{t("noAnswer")}</p>
      <p className="text-xs">{t("noAnswerPersonal")}</p>
      <Link href="/announcements" className="inline-block text-xs font-medium text-primary underline">
        {t("openBoard")}
      </Link>
    </div>
  );
}

function Answered({ answer }: { answer: PolicyQaAnswer }) {
  const t = useTranslations("PolicyQa");
  const [open, setOpen] = useState(false);

  return (
    <div className="space-y-3 rounded-xl border bg-card px-4 py-3">
      <MarkdownContent>{answer.answer}</MarkdownContent>
      {answer.parameters.length > 0 && <Parameters parameters={answer.parameters} />}
      <div className="space-y-2 border-t pt-2">
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          className="flex w-full items-center justify-between gap-2 rounded text-left text-xs font-medium text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <span className="flex min-w-0 flex-wrap items-center gap-1.5">
            {t("sourcesTitle", { count: answer.sources.length })}
            {answer.sources.map((source) => (
              <Badge key={source.id} variant="outline" className="max-w-full font-normal">
                {source.type === "ANNOUNCEMENT" ? <MegaphoneIcon /> : <FileTextIcon />}
                <span className="truncate">
                  {source.type === "ANNOUNCEMENT"
                    ? announcementTitle(source.section)
                    : sourceTitle(source.section, source.file)}
                </span>
              </Badge>
            ))}
          </span>
          {open ? <ChevronUpIcon className="size-4 shrink-0" /> : <ChevronDownIcon className="size-4 shrink-0" />}
        </button>
        {open && (
          <ul className="space-y-3">
            {answer.sources.map((source) => (
              <li key={source.id} className="rounded-lg bg-muted/40 p-3">
                {source.type === "ANNOUNCEMENT" ? (
                  <AnnouncementSource source={source} />
                ) : (
                  <PolicySource source={source} parameters={answer.parameters} />
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
      <p className="text-right text-xs text-muted-foreground">
        {t("responseTime", { seconds: (answer.latencyMs / 1000).toFixed(1) })}
      </p>
    </div>
  );
}

/** Đoạn trích tài liệu chính sách, đứng đầu là giá trị đang áp dụng của các tham số đoạn đó nhắc tới. */
function PolicySource({ source, parameters }: { source: PolicyQaSource; parameters: PolicyQaParameter[] }) {
  const t = useTranslations("PolicyQa");
  const tParameters = useTranslations("PolicyQa.parameters") as unknown as ParameterTranslate;
  const applied = excerptParameters(source.excerpt, parameters, tParameters);
  return (
    <>
      <p className="mb-2 text-xs font-medium text-muted-foreground">{source.section}</p>
      {applied.length > 0 && (
        <div className="mb-2 rounded-md border border-primary/30 bg-card p-2 text-xs">
          <p>
            <span className="font-medium">{t("appliedNow")} </span>
            {applied.map(({ key, label, value }, index) => (
              <span key={key}>
                {index > 0 && "; "}
                {label}: <span className="font-semibold">{value}</span>
              </span>
            ))}
          </p>
          <p className="text-muted-foreground">{t("defaultNote")}</p>
        </div>
      )}
      <MarkdownContent className="text-xs">{humanizeExcerpt(source.excerpt, tParameters)}</MarkdownContent>
    </>
  );
}

/** Đoạn trích của một bài bảng tin: tiêu đề, ngày đăng và link mở bài. */
function AnnouncementSource({ source }: { source: PolicyQaSource }) {
  const t = useTranslations("PolicyQa");
  return (
    <>
      <p className="text-xs font-medium text-muted-foreground">{announcementTitle(source.section)}</p>
      <p className="mb-2 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
        {source.publishedOn && <span>{t("announcementPosted", { date: formatDate(source.publishedOn) })}</span>}
        <Link href={`/announcements/${source.announcementId}`} className="font-medium text-primary underline">
          {t("openAnnouncement")}
        </Link>
      </p>
      <MarkdownContent className="text-xs">{source.excerpt}</MarkdownContent>
    </>
  );
}

/** Giá trị đang áp dụng của các tham số được nhắc trong câu trả lời, và thay đổi đã lên lịch. */
function Parameters({ parameters }: { parameters: PolicyQaParameter[] }) {
  const t = useTranslations("PolicyQa.parameters");
  const translate = t as unknown as ParameterTranslate;
  // Chỉ hiện tham số có nhãn: không để lộ tên khóa kỹ thuật
  const labelled = parameters.flatMap((parameter) => {
    const label = parameterLabel(parameter.key, translate);
    return label ? [{ parameter, label }] : [];
  });
  if (labelled.length === 0) return null;
  return (
    <div className="rounded-lg bg-muted/50 p-3 text-xs">
      <p className="mb-1 font-medium">{t("title")}</p>
      <ul className="space-y-1">
        {labelled.map(({ parameter, label }) => (
          <li key={parameter.key} className="flex flex-wrap items-baseline gap-x-2">
            <span>{label}:</span>
            <span className="font-semibold">{formatParameterValue(parameter.key, parameter.value, translate)}</span>
            {parameter.nextFrom && parameter.nextValue !== null && (
              <span className="text-muted-foreground">
                {t("upcoming", {
                  date: formatDate(parameter.nextFrom),
                  value: formatParameterValue(parameter.key, parameter.nextValue, translate),
                })}
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
