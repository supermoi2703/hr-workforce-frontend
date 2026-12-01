import { useId, type ReactNode } from "react";
import {
  FileArchiveIcon,
  FileSpreadsheetIcon,
  FileTextIcon,
  ImageIcon,
  PaperclipIcon,
  PresentationIcon,
  Trash2Icon,
  UploadCloudIcon,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { LoadingState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { formatFileSize, isImage } from "@/lib/files/format";
import { ATTACHMENT_ACCEPT } from "../lib/attachment-rules";
import type { TaskAttachmentManager } from "../lib/use-task-attachment-manager";
import type { TaskAttachment } from "../work-types";

export function TaskAttachments({ manager }: { manager: TaskAttachmentManager }) {
  const t = useTranslations("ProjectWork.Attachments");
  const common = useTranslations("Common");
  const locale = useLocale();
  const hintId = useId();
  const { query, canManage, uploads, full, inputRef, addFiles, remove, describeError } = manager;

  return (
    <section className="grid gap-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <PaperclipIcon className="size-4 text-muted-foreground" aria-hidden /> {t("title")}
        </h3>
        {canManage && (
          <Button size="sm" variant="outline" onClick={() => inputRef.current?.click()} disabled={full} aria-describedby={hintId}>
            {t("add")}
          </Button>
        )}
      </div>

      {query.isPending ? (
        <LoadingState className="py-2" />
      ) : query.isError ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3">
          <p role="alert" className="text-sm text-destructive">{describeError(query.error)}</p>
          <Button size="sm" variant="outline" onClick={() => query.refetch()}>{common("retry")}</Button>
        </div>
      ) : (
        <>
          {canManage && (
            <>
              <input
                ref={inputRef}
                type="file"
                hidden
                multiple
                accept={ATTACHMENT_ACCEPT}
                disabled={full}
                onChange={(event) => {
                  const files = Array.from(event.currentTarget.files ?? []);
                  event.currentTarget.value = "";
                  void addFiles(files);
                }}
              />
              <div
                className="flex items-center gap-3 rounded-lg border border-dashed bg-muted/30 px-4 py-3 text-sm text-muted-foreground"
                onDragOver={(event) => {
                  if (!event.dataTransfer.types.includes("Files")) return;
                  event.preventDefault();
                  event.dataTransfer.dropEffect = full ? "none" : "copy";
                }}
                onDrop={(event) => {
                  if (!event.dataTransfer.files.length) return;
                  event.preventDefault();
                  void addFiles(Array.from(event.dataTransfer.files));
                }}
              >
                <UploadCloudIcon className="size-5 shrink-0" aria-hidden />
                <p id={hintId}>
                  {full
                    ? t("limit", { count: query.data.maxFiles })
                    : t("dropHint", { size: formatFileSize(query.data.maxSizeBytes, locale) })}
                </p>
              </div>
            </>
          )}

          {query.data.items.length === 0 && !uploads.length && !canManage && (
            <p className="text-sm text-muted-foreground">{t("empty")}</p>
          )}
          {(query.data.items.length > 0 || uploads.length > 0) && (
            <ul className="grid min-w-0 grid-cols-[repeat(auto-fill,minmax(min(100%,10rem),1fr))] gap-2">
              {query.data.items.map((item) => (
                <AttachmentCard key={item.id} item={item} onRemove={canManage ? () => remove(item.id) : undefined} />
              ))}
              {uploads.map(({ id, name, percent }) => (
                <li key={id} className="grid min-w-0 content-center gap-2 rounded-lg border bg-card p-3 text-sm">
                  <span className="truncate font-medium" title={name}>{name}</span>
                  <p className="text-xs text-muted-foreground">
                    {percent === 100 ? t("finishing") : t("uploading", { percent })}
                  </p>
                  <progress aria-label={t("progress", { fileName: name })} value={percent} max={100} className="h-2 w-full accent-primary" />
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}

function AttachmentCard({ item, onRemove }: { item: TaskAttachment; onRemove?: () => Promise<void> }) {
  const t = useTranslations("ProjectWork.Attachments");
  const locale = useLocale();
  const image = isImage(item.contentType);
  const actionClass = "grid w-full min-w-0 content-start overflow-hidden rounded-lg text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring";
  const contents = (
    <>
      <span className="flex aspect-video items-center justify-center overflow-hidden bg-muted/50 text-muted-foreground">
        {image && item.url ? (
          // Signed private storage URLs are requested directly by the browser.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.url} alt="" loading="lazy" className="size-full object-cover" />
        ) : <AttachmentTypeIcon contentType={item.contentType} />}
      </span>
      <span className="grid min-w-0 gap-1 px-3 py-2">
        <span className="truncate text-sm font-medium" title={item.fileName}>{item.fileName}</span>
        <span className="text-xs text-muted-foreground">{formatFileSize(item.sizeBytes, locale)}</span>
        {!item.url && <span className="text-xs text-muted-foreground">{t("unavailable")}</span>}
      </span>
    </>
  );

  let action: ReactNode;
  if (!item.url) {
    action = <div className={actionClass} aria-disabled="true">{contents}</div>;
  } else if (image) {
    action = (
      <Dialog>
        <DialogTrigger className={`${actionClass} hover:bg-muted/30`} aria-label={t("preview", { fileName: item.fileName })}>
          {contents}
        </DialogTrigger>
        <DialogContent showCloseButton={false} className="max-h-[90dvh] overflow-y-auto sm:max-w-4xl">
          <div className="flex items-center justify-between gap-3">
            <DialogTitle className="min-w-0 wrap-break-word">{item.fileName}</DialogTitle>
            <DialogClose render={<Button size="sm" variant="outline" />}>{t("closePreview")}</DialogClose>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={item.url} alt={item.fileName} className="mx-auto max-h-[75dvh] max-w-full object-contain" />
        </DialogContent>
      </Dialog>
    );
  } else {
    action = (
      <a className={`${actionClass} hover:bg-muted/30`} href={item.url} target="_blank" rel="noopener noreferrer">
        {contents}
      </a>
    );
  }

  return (
    <li className="relative min-w-0 rounded-lg border bg-card">
      {action}
      {onRemove && (
        <ConfirmDialog
          trigger={
            <Button
              size="icon-sm"
              variant="outline"
              className="absolute top-2 right-2"
              aria-label={t("removeFile", { fileName: item.fileName })}
            />
          }
          triggerLabel={<Trash2Icon />}
          title={t("removeTitle", { fileName: item.fileName })}
          description={t("removeDescription")}
          confirmLabel={t("remove")}
          destructive
          onConfirm={onRemove}
        />
      )}
    </li>
  );
}

function AttachmentTypeIcon({ contentType }: { contentType: string }) {
  const Icon = isImage(contentType) ? ImageIcon
    : /zip/.test(contentType) ? FileArchiveIcon
    : /spreadsheet|excel|csv/.test(contentType) ? FileSpreadsheetIcon
    : /presentation|powerpoint/.test(contentType) ? PresentationIcon
    : FileTextIcon;
  return <Icon className="size-7" aria-hidden />;
}
