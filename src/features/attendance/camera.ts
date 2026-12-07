"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { FaceSource } from "./face-box";

export type CameraStatus = "idle" | "starting" | "ready" | "error";

/** Lỗi bật camera, đã phân loại để hiện thông báo dễ hiểu. */
export type CameraErrorKind = "insecure" | "denied" | "notFound" | "busy" | "unknown";

/**
 * Bật / tắt camera trước của thiết bị và gắn vào thẻ <video>.
 * Camera chỉ chạy trên HTTPS hoặc localhost (trình duyệt chặn ở http://192.168...).
 */
export function useCamera() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const requestRef = useRef(0);
  const [status, setStatus] = useState<CameraStatus>("idle");
  const [error, setError] = useState<CameraErrorKind | null>(null);

  const release = useCallback(() => {
    requestRef.current += 1;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  const stop = useCallback(() => {
    release();
    setStatus("idle");
  }, [release]);

  const start = useCallback(async () => {
    release();
    const request = requestRef.current;
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setError("insecure");
      setStatus("error");
      return;
    }
    setStatus("starting");
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      if (request !== requestRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      if (request === requestRef.current) setStatus("ready");
    } catch (cause) {
      if (request !== requestRef.current) return;
      release();
      const name = cause instanceof DOMException ? cause.name : "";
      setError(
        name === "NotAllowedError" ? "denied" : name === "NotFoundError" ? "notFound" : name === "NotReadableError" ? "busy" : "unknown",
      );
      setStatus("error");
    }
  }, [release]);

  useEffect(() => release, [release]);

  return { videoRef, status, error, start, stop };
}

// Ảnh vuông quanh mặt rộng gấp 2,2 lần khung landmark: đủ tóc, tai, cằm để face-service dò mặt, mặt chiếm ~45% ảnh.
const FACE_MARGIN = 2.2;

/** Vùng cắt vuông (px trên video gốc): quanh mặt nếu có, không thì ở giữa; không vượt ra ngoài video. */
export function squareRegion(width: number, height: number, face?: FaceSource | null) {
  const full = Math.min(width, height);
  if (!face || face.width <= 0 || face.height <= 0) {
    return { x: (width - full) / 2, y: (height - full) / 2, side: full };
  }
  const side = Math.min(full, Math.max(face.width, face.height) * FACE_MARGIN);
  const clamp = (value: number, max: number) => Math.min(Math.max(value, 0), max);
  return {
    x: clamp(face.x + face.width / 2 - side / 2, width - side),
    y: clamp(face.y + face.height / 2 - side / 2, height - side),
    side,
  };
}

/**
 * Chụp một ảnh vuông 1:1 (cắt, không phóng to) quanh khuôn mặt `face`, hoặc ở giữa video nếu không có, thu về tối đa
 * `size` px, JPEG. Cắt sát mặt để mặt rõ hơn khi người đứng xa hoặc lệch khỏi giữa khung.
 */
export function captureSquare(video: HTMLVideoElement, face?: FaceSource | null, size = 640, quality = 0.9): Promise<Blob | null> {
  const width = video.videoWidth;
  const height = video.videoHeight;
  if (!width || !height) return Promise.resolve(null);
  const { x, y, side } = squareRegion(width, height, face);
  const output = Math.round(Math.min(size, side));
  const canvas = document.createElement("canvas");
  canvas.width = output;
  canvas.height = output;
  const context = canvas.getContext("2d");
  if (!context) return Promise.resolve(null);
  context.drawImage(video, x, y, side, side, 0, 0, output, output);
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
}

/** Giữ màn hình kiosk luôn sáng (Screen Wake Lock); tab ẩn đi thì trình duyệt tự nhả, hiện lại thì xin lại. */
export function useWakeLock(enabled: boolean) {
  useEffect(() => {
    if (!enabled || !("wakeLock" in navigator)) return;
    let sentinel: WakeLockSentinel | null = null;
    const request = () => {
      navigator.wakeLock
        .request("screen")
        .then((lock) => {
          sentinel = lock;
        })
        .catch(() => {
          // Bị từ chối (pin yếu, trình duyệt không cho): kiosk vẫn chạy, chỉ là màn hình có thể tắt.
        });
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") request();
    };
    request();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      void sentinel?.release();
    };
  }, [enabled]);
}
