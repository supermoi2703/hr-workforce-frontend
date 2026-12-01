// Cắt vuông và thu nhỏ ảnh đại diện ngay trên trình duyệt: ảnh điện thoại vài MB còn vài chục KB.

/** Cạnh ảnh sau khi thu nhỏ (docs/05 mục 8.2: ảnh đại diện 256px). */
export const AVATAR_EDGE = 256;

/** Ảnh gốc được chọn tối đa chừng này; ảnh tải lên đã thu nhỏ nên nhẹ hơn nhiều. */
export const MAX_SOURCE_BYTES = 10 * 1024 * 1024;

export const AVATAR_SOURCE_TYPES = ["image/jpeg", "image/png", "image/webp"];

const QUALITY = 0.85;

export class AvatarImageError extends Error {
  readonly code: "type" | "size" | "unreadable";

  constructor(code: AvatarImageError["code"]) {
    super(code);
    this.name = "AvatarImageError";
    this.code = code;
  }
}

/** Vùng người dùng chọn, tính theo điểm ảnh của ảnh gốc. */
export type CropArea = { x: number; y: number; width: number; height: number };

/**
 * Vùng vuông sẽ cắt và cạnh đầu ra (không phóng to ảnh nhỏ). Không truyền `area` thì lấy vùng lớn nhất ở giữa ảnh.
 * Vùng được làm tròn và ép vào trong ảnh, để sai số của khung cắt không tạo viền trống.
 */
export function squareCrop(width: number, height: number, area?: CropArea, max: number = AVATAR_EDGE) {
  const largest = Math.min(width, height);
  const side = area ? Math.max(1, Math.min(Math.round(Math.min(area.width, area.height)), largest)) : largest;
  const within = (value: number, limit: number) => Math.max(0, Math.min(Math.round(value), limit));
  return {
    x: area ? within(area.x, width - side) : Math.floor((width - side) / 2),
    y: area ? within(area.y, height - side) : Math.floor((height - side) / 2),
    side,
    output: Math.max(1, Math.min(side, max)),
  };
}

function toBlob(canvas: HTMLCanvasElement, type: string): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, QUALITY));
}

/** Kiểm tra ảnh gốc trước khi mở khung cắt. */
export function checkSource(file: Pick<File, "type" | "size">): void {
  if (!AVATAR_SOURCE_TYPES.includes(file.type)) throw new AvatarImageError("type");
  if (file.size > MAX_SOURCE_BYTES) throw new AvatarImageError("size");
}

/** File ảnh vuông sẵn sàng tải lên (WebP; trình duyệt không xuất được WebP thì JPEG). */
export async function prepareAvatar(file: File, area?: CropArea): Promise<File> {
  checkSource(file);

  let bitmap: ImageBitmap;
  try {
    // Xoay theo EXIF như thẻ <img> ở khung cắt, để tọa độ vùng chọn khớp.
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new AvatarImageError("unreadable");
  }
  try {
    const { x, y, side, output } = squareCrop(bitmap.width, bitmap.height, area);
    const canvas = document.createElement("canvas");
    canvas.width = output;
    canvas.height = output;
    const context = canvas.getContext("2d");
    if (!context) throw new AvatarImageError("unreadable");
    // Nền trắng: PNG trong suốt xuất ra JPEG sẽ không bị đen.
    context.fillStyle = "#fff";
    context.fillRect(0, 0, output, output);
    context.drawImage(bitmap, x, y, side, side, 0, 0, output, output);

    let blob = await toBlob(canvas, "image/webp");
    if (blob?.type !== "image/webp") blob = await toBlob(canvas, "image/jpeg");
    if (!blob) throw new AvatarImageError("unreadable");
    const extension = blob.type === "image/webp" ? "webp" : "jpg";
    return new File([blob], `avatar.${extension}`, { type: blob.type, lastModified: Date.now() });
  } finally {
    bitmap.close();
  }
}
