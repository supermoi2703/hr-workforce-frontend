// Kiểu dữ liệu khớp module file của backend (modules/file trong hr-workforce-backend).

export type FilePurpose =
  | "CHECKIN_PHOTO"
  | "LEAVE_ATTACHMENT"
  | "ANNOUNCEMENT_COVER"
  | "TASK_ATTACHMENT"
  | "AVATAR";

export type FileStatus = "PENDING" | "ACTIVE" | "DELETED";

/** StoredFileResponse */
export type StoredFile = {
  id: string;
  purpose: FilePurpose;
  originalName: string | null;
  contentType: string;
  sizeBytes: number;
  status: FileStatus;
  ownerUserId: string | null;
  uploadedAt: string | null;
  createdAt: string;
};

/** CreateUploadUrlRequest */
export type CreateUploadUrlRequest = {
  purpose: FilePurpose;
  fileName: string;
  contentType: string;
  sizeBytes: number;
};

/** UploadUrlResponse: trình duyệt PUT file lên `uploadUrl` kèm đúng `headers`. */
export type UploadUrlResponse = {
  fileId: string;
  uploadUrl: string;
  method: "PUT";
  headers: Record<string, string>;
  expiresAt: string;
};

/** DownloadUrlResponse: URL đọc file có hạn ngắn. */
export type DownloadUrlResponse = {
  url: string;
  expiresAt: string;
};

export const TASK_ATTACHMENT_TYPES: Readonly<Record<string, string>> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  txt: "text/plain",
  csv: "text/csv",
  zip: "application/zip",
};

/**
 * Luật tải lên phía trình duyệt, khớp FilePurpose của backend. Chỉ để báo lỗi sớm cho người dùng;
 * backend vẫn tự kiểm tra lại. Purpose không có ở đây thì trình duyệt không được tự tải lên (vd CHECKIN_PHOTO).
 */
export const CLIENT_UPLOAD_RULES: Partial<Record<FilePurpose, { contentTypes: string[]; maxSizeBytes: number }>> = {
  TASK_ATTACHMENT: {
    contentTypes: [...new Set(Object.values(TASK_ATTACHMENT_TYPES)), "application/x-zip-compressed"],
    maxSizeBytes: 10 * 1024 * 1024,
  },
  LEAVE_ATTACHMENT: {
    contentTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxSizeBytes: 5 * 1024 * 1024,
  },
  // Ảnh bìa bài bảng tin. Trình duyệt nén thành WebP trước khi tải lên (xem features/announcements/image.ts).
  ANNOUNCEMENT_COVER: {
    contentTypes: ["image/webp", "image/jpeg", "image/png"],
    maxSizeBytes: 5 * 1024 * 1024,
  },
  // Ảnh đại diện. Trình duyệt cắt vuông và thu nhỏ trước khi tải lên (xem features/employees/avatar/image.ts).
  AVATAR: {
    contentTypes: ["image/webp", "image/jpeg", "image/png"],
    maxSizeBytes: 1024 * 1024,
  },
};
