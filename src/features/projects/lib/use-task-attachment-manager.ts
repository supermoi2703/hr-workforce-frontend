"use client";

import { useRef, useState, type ClipboardEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { StorageUploadError } from "@/lib/files/api";
import { isImage } from "@/lib/files/format";
import { FileValidationError, uploadFile } from "@/lib/files/upload";
import { isProjectErrorCode } from "../error-messages";
import { addTaskAttachment, deleteTaskAttachment } from "../work-api";
import { taskAttachmentsKey, useRefreshTaskActivity, useTaskAttachments, useWorkErrorMessage } from "../work-hooks";
import type { TaskAttachment, TaskAttachmentList } from "../work-types";
import { guessAttachmentContentType, validateAttachment } from "./attachment-rules";

type Upload = { id: number; name: string; percent: number };

export function useTaskAttachmentManager(taskId: string, projectId: string, projectClosed: boolean) {
  const query = useTaskAttachments(taskId);
  const queryClient = useQueryClient();
  const queryKey = taskAttachmentsKey(taskId);
  const refreshActivity = useRefreshTaskActivity(taskId, projectId);
  const errorMessage = useWorkErrorMessage();
  const t = useTranslations("ProjectWork");
  const inputRef = useRef<HTMLInputElement>(null);
  const stopped = useRef(false);
  const [writesStopped, setWritesStopped] = useState(false);
  const pending = useRef(new Set<number>());
  const nextId = useRef(0);
  const [uploads, setUploads] = useState<Upload[]>([]);
  const canManage = !!query.data?.canManage && !query.isError && !projectClosed && !writesStopped;
  const full = !!query.data && query.data.items.length + uploads.length >= query.data.maxFiles;

  function describeError(error: unknown) {
    if (error instanceof StorageUploadError) return t("Attachments.uploadFailed");
    if (error instanceof FileValidationError && error.code !== "FILE_UPLOAD_NOT_ALLOWED") {
      return t(`Errors.${error.code}`);
    }
    return errorMessage(error);
  }

  function reportError(error: unknown, fileName?: string) {
    if (isProjectErrorCode(error, "PROJECT_CLOSED") || isProjectErrorCode(error, "PROJECT_ACTION_FORBIDDEN")) {
      stopped.current = true;
      setWritesStopped(true);
    }
    const message = describeError(error);
    toast.error(fileName ? t("Attachments.fileError", { fileName, message }) : message);
  }

  async function updateItems(update: (items: TaskAttachment[]) => TaskAttachment[]) {
    await queryClient.cancelQueries({ queryKey, exact: true });
    queryClient.setQueryData<TaskAttachmentList>(queryKey, (list) =>
      list ? { ...list, items: update(list.items) } : list,
    );
  }

  async function addFiles(files: File[]) {
    const list = queryClient.getQueryData<TaskAttachmentList>(queryKey);
    if (!files.length || !list?.canManage || !canManage || stopped.current) return;
    const accepted: { id: number; file: File; contentType: string }[] = [];
    for (const file of files) {
      const result = validateAttachment(file, list.items.length + pending.current.size, list);
      if ("error" in result) {
        toast.error(t("Attachments.fileError", { fileName: file.name, message: t(`Errors.${result.error}`) }));
        continue;
      }
      const id = ++nextId.current;
      pending.current.add(id);
      accepted.push({ id, file, contentType: result.contentType });
    }
    if (!accepted.length) return;

    setUploads((current) => [...current, ...accepted.map(({ id, file }) => ({ id, name: file.name, percent: 0 }))]);
    await Promise.all(accepted.map(async ({ id, file, contentType }) => {
      try {
        const upload = file.type ? file : new File([file], file.name, { type: contentType, lastModified: file.lastModified });
        const stored = await uploadFile("TASK_ATTACHMENT", upload, {
          onProgress: (percent) => setUploads((current) =>
            current.map((item) => item.id === id ? { ...item, percent } : item),
          ),
        });
        if (stopped.current) return;
        const attachment = await addTaskAttachment(taskId, stored.id);
        await updateItems((items) => items.some((item) => item.id === attachment.id) ? items : [...items, attachment]);
      } catch (error) {
        reportError(error, file.name);
      } finally {
        pending.current.delete(id);
        setUploads((current) => current.filter((item) => item.id !== id));
      }
    }));
    if (pending.current.size === 0) await refresh();
  }

  function refresh() {
    return Promise.all([
      queryClient.invalidateQueries({ queryKey, exact: true }),
      refreshActivity(),
    ]);
  }

  async function remove(id: string) {
    if (!canManage || stopped.current) return;
    try {
      await deleteTaskAttachment(taskId, id);
      await updateItems((items) => items.filter((item) => item.id !== id));
    } catch (error) {
      reportError(error);
      throw error;
    } finally {
      if (pending.current.size === 0) await refresh();
    }
  }

  function onPaste(event: ClipboardEvent<HTMLElement>) {
    if (!canManage || !event.currentTarget.contains(event.target as Node)) return;
    const images = Array.from(event.clipboardData.files).filter((file) =>
      isImage(file.type || guessAttachmentContentType(file.name)),
    );
    if (!images.length) return;
    if (!event.clipboardData.getData("text/plain")) event.preventDefault();
    void addFiles(images);
  }

  return { query, inputRef, canManage, full, uploads, addFiles, remove, onPaste, describeError };
}

export type TaskAttachmentManager = ReturnType<typeof useTaskAttachmentManager>;
