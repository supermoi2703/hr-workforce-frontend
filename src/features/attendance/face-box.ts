import type { Landmark } from "./blink";

/** Vị trí khung mặt trên vùng video đang hiển thị, tính theo % (đã lật gương). */
export type FaceBox = { left: number; top: number; right: number; bottom: number };
/** Khung mặt trên ảnh gốc của camera, tính theo px (chưa lật gương): dùng để cắt ảnh quanh mặt. */
export type FaceSource = { x: number; y: number; width: number; height: number };
export type FaceFrame =
  | { status: "none" | "multipleFaces"; box: null; source?: undefined }
  | { status: "tooSmall" | "outside" | "ok"; box: FaceBox; source: FaceSource };

/**
 * Tìm khung mặt từ landmark MediaPipe (toạ độ chuẩn hoá theo video gốc width×height) và quy ra % trên vùng đang hiển
 * thị. Video hiển thị kiểu object-cover trong khung có tỉ lệ `viewAspect` (rộng/cao, 1 = khung vuông), lật gương.
 */
export function locateFace(
  faces: readonly (readonly Landmark[])[],
  width: number,
  height: number,
  viewAspect = 1,
): FaceFrame {
  if (faces.length > 1) return { status: "multipleFaces", box: null };
  const face = faces[0];
  if (!face?.length || width <= 0 || height <= 0) return { status: "none", box: null };

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const { x, y } of face) {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }

  const aspect = Number.isFinite(viewAspect) && viewAspect > 0 ? viewAspect : 1;
  const visibleWidth = width / height > aspect ? height * aspect : width;
  const visibleHeight = visibleWidth / aspect;
  const cropX = (width - visibleWidth) / 2;
  const cropY = (height - visibleHeight) / 2;
  const box = {
    left: 100 - ((maxX * width - cropX) / visibleWidth) * 100,
    top: ((minY * height - cropY) / visibleHeight) * 100,
    right: 100 - ((minX * width - cropX) / visibleWidth) * 100,
    bottom: ((maxY * height - cropY) / visibleHeight) * 100,
  };
  const source = { x: minX * width, y: minY * height, width: (maxX - minX) * width, height: (maxY - minY) * height };
  if (box.left < -5 || box.top < -5 || box.right > 105 || box.bottom > 105) {
    return { status: "outside", box, source };
  }
  // 25% cạnh ngắn của vùng hiển thị: webcam laptop ngồi cách ~70 cm mặt chiếm ~26-33%; nhỏ hơn thì face-service khó
  // lấy đặc trưng.
  const tooSmall = source.width / Math.min(visibleWidth, visibleHeight) < 0.25;
  return { status: tooSmall ? "tooSmall" : "ok", box, source };
}

export function faceBoxChanged(previous: FaceBox, next: FaceBox) {
  return Math.abs(previous.left - next.left) > 1
    || Math.abs(previous.top - next.top) > 1
    || Math.abs(previous.right - next.right) > 1
    || Math.abs(previous.bottom - next.bottom) > 1;
}
