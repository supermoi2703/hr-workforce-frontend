"use client";

import type { ReactNode, RefObject } from "react";
import { CameraOffIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";
import type { CameraErrorKind, CameraStatus } from "../camera";
import type { FaceFrame } from "../face-box";

type CameraViewProps = {
  videoRef: RefObject<HTMLVideoElement | null>;
  status: CameraStatus;
  error: CameraErrorKind | null;
  face: FaceFrame;
  /** Lớp phủ trên video (kết quả nhận diện, nút xác nhận...). */
  overlay?: ReactNode;
  /** Phủ kín phần tử cha (kiosk toàn màn hình) thay vì khung vuông bo góc. */
  fill?: boolean;
  className?: string;
};

/**
 * Video lật gương, cắt vuông ở giữa (hoặc phủ kín khi `fill`), có khung 4 góc bám theo mặt.
 */
export function CameraView({ videoRef, status, error, face, overlay, fill, className }: CameraViewProps) {
  const t = useTranslations("Attendance.camera");

  return (
    <div className={cn("relative w-full overflow-hidden bg-muted", fill ? "h-full" : "aspect-square rounded-xl", className)}>
      <video
        ref={videoRef}
        className={cn("size-full -scale-x-100 object-cover", status !== "ready" && "invisible")}
        playsInline
        muted
      />
      {status === "ready" && face.box && (
        <div
          aria-hidden
          className={cn("pointer-events-none absolute", face.status === "ok" ? "text-success" : "text-primary")}
          style={{
            left: `${face.box.left}%`,
            top: `${face.box.top}%`,
            width: `${face.box.right - face.box.left}%`,
            height: `${face.box.bottom - face.box.top}%`,
          }}
        >
          <span className="absolute top-0 left-0 size-1/5 border-t-2 border-l-2 border-current" />
          <span className="absolute top-0 right-0 size-1/5 border-t-2 border-r-2 border-current" />
          <span className="absolute bottom-0 left-0 size-1/5 border-b-2 border-l-2 border-current" />
          <span className="absolute right-0 bottom-0 size-1/5 border-r-2 border-b-2 border-current" />
        </div>
      )}
      {status === "starting" && (
        <div className="absolute inset-0 flex items-center justify-center gap-2 text-sm text-muted-foreground">
          <Spinner /> {t("starting")}
        </div>
      )}
      {status === "error" && error && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center text-sm text-muted-foreground">
          <CameraOffIcon className="size-8" aria-hidden />
          <p>{t(`errors.${error}`)}</p>
        </div>
      )}
      {status === "idle" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center text-sm text-muted-foreground">
          <CameraOffIcon className="size-8" aria-hidden />
          <p>{t("off")}</p>
        </div>
      )}
      {overlay}
    </div>
  );
}
