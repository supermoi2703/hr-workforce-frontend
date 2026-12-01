import { describe, expect, it } from "vitest";
import { formatFileSize } from "@/lib/files/format";
import { guessAttachmentContentType, validateAttachment } from "./attachment-rules";

const limits = { maxFiles: 10, maxSizeBytes: 10 * 1024 * 1024 };
const file = { name: "HRM.png", type: "image/png", size: 1024 };

describe("guessAttachmentContentType", () => {
  it.each([
    ["HRM.CSV", "text/csv"],
    ["MINHLONG.bao-cao.XLSX", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],
    ["HRM.JPEG", "image/jpeg"],
    ["HRM.zip", "application/zip"],
    ["HRM", ""],
    ["HRM.png.exe", ""],
    ["HRM.constructor", ""],
  ])("resolves %s to %s", (name, type) => {
    expect(guessAttachmentContentType(name)).toBe(type);
  });
});

describe("validateAttachment", () => {
  it("accepts the tenth file at the maximum size", () => {
    expect(validateAttachment({ ...file, size: limits.maxSizeBytes }, 9, limits)).toEqual({ contentType: "image/png" });
  });

  it("infers the MIME type when the browser returns an empty type", () => {
    expect(validateAttachment({ ...file, type: "", name: "HRM.csv" }, 0, limits)).toEqual({ contentType: "text/csv" });
  });

  it("accepts the Windows ZIP content type", () => {
    expect(validateAttachment({ ...file, name: "MINHLONG.zip", type: "application/x-zip-compressed" }, 0, limits))
      .toEqual({ contentType: "application/x-zip-compressed" });
  });

  it("rejects a reported type outside the allowlist even when the extension is valid", () => {
    expect(validateAttachment({ ...file, type: "application/octet-stream" }, 0, limits))
      .toEqual({ error: "FILE_TYPE_NOT_ALLOWED" });
  });

  it("rejects unknown extensions when the browser returns an empty type", () => {
    expect(validateAttachment({ ...file, name: "HRM.exe", type: "" }, 0, limits)).toEqual({ error: "FILE_TYPE_NOT_ALLOWED" });
  });

  it.each([0, 12 * 1024 * 1024])("rejects an invalid file size of %i bytes", (size) => {
    expect(validateAttachment({ ...file, size }, 0, limits)).toEqual({ error: "FILE_TOO_LARGE" });
  });

  it("rejects the eleventh file, including when earlier files are still uploading", () => {
    expect(validateAttachment(file, 10, limits)).toEqual({ error: "TASK_ATTACHMENT_LIMIT" });
  });

  it("honors a lower size limit returned by the server", () => {
    expect(validateAttachment(file, 0, { ...limits, maxSizeBytes: 512 })).toEqual({ error: "FILE_TOO_LARGE" });
  });
});

describe("formatFileSize", () => {
  it.each([
    [512, "en", "512 B"],
    [2560, "en", "2.5 KB"],
    [2560, "vi", "2,5 KB"],
    [10 * 1024 * 1024, "vi", "10 MB"],
  ])("formats %i bytes in %s as %s", (bytes, locale, label) => {
    expect(formatFileSize(bytes, locale)).toBe(label);
  });
});
