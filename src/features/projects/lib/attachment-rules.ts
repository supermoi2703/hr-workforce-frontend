import { CLIENT_UPLOAD_RULES, TASK_ATTACHMENT_TYPES } from "@/lib/files/types";

const rules = CLIENT_UPLOAD_RULES.TASK_ATTACHMENT!;

export const ATTACHMENT_ACCEPT = [
  ...Object.keys(TASK_ATTACHMENT_TYPES).map((extension) => `.${extension}`),
  ...rules.contentTypes,
].join(",");

export function guessAttachmentContentType(fileName: string): string {
  const dot = fileName.lastIndexOf(".");
  const extension = dot > 0 ? fileName.slice(dot + 1).toLowerCase() : "";
  return Object.hasOwn(TASK_ATTACHMENT_TYPES, extension) ? TASK_ATTACHMENT_TYPES[extension] : "";
}

type AttachmentValidation =
  | { contentType: string }
  | { error: "FILE_TYPE_NOT_ALLOWED" | "FILE_TOO_LARGE" | "TASK_ATTACHMENT_LIMIT" };

export function validateAttachment(
  file: Pick<File, "name" | "type" | "size">,
  count: number,
  limits: { maxFiles: number; maxSizeBytes: number },
): AttachmentValidation {
  const contentType = file.type || guessAttachmentContentType(file.name);
  if (!rules.contentTypes.includes(contentType)) return { error: "FILE_TYPE_NOT_ALLOWED" };
  if (file.size <= 0 || file.size > Math.min(limits.maxSizeBytes, rules.maxSizeBytes)) {
    return { error: "FILE_TOO_LARGE" };
  }
  if (count >= limits.maxFiles) return { error: "TASK_ATTACHMENT_LIMIT" };
  return { contentType };
}
