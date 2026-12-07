import type { Landmark } from "./blink";

export type FaceBox = { left: number; top: number; right: number; bottom: number };
export type FaceFrame =
  | { status: "none" | "multipleFaces"; box: null }
  | { status: "tooSmall" | "outside" | "ok"; box: FaceBox };

export function locateFace(faces: readonly (readonly Landmark[])[], width: number, height: number): FaceFrame {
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

  const side = Math.min(width, height);
  const cropX = (width - side) / 2;
  const cropY = (height - side) / 2;
  const box = {
    left: 100 - ((maxX * width - cropX) / side) * 100,
    top: ((minY * height - cropY) / side) * 100,
    right: 100 - ((minX * width - cropX) / side) * 100,
    bottom: ((maxY * height - cropY) / side) * 100,
  };
  if (box.left < -5 || box.top < -5 || box.right > 105 || box.bottom > 105) {
    return { status: "outside", box };
  }
  return { status: box.right - box.left < 30 ? "tooSmall" : "ok", box };
}

export function faceBoxChanged(previous: FaceBox, next: FaceBox) {
  return Math.abs(previous.left - next.left) > 1
    || Math.abs(previous.top - next.top) > 1
    || Math.abs(previous.right - next.right) > 1
    || Math.abs(previous.bottom - next.bottom) > 1;
}
