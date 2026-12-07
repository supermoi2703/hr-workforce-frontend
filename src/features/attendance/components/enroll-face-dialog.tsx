"use client";

import { useEffect, useRef, useState } from "react";
import { CameraIcon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { isApiError } from "@/lib/api/errors";
import { cn } from "@/lib/utils";
import { useFaceTracking } from "../blink-capture";
import { captureSquare, useCamera } from "../camera";
import { failedPhotoIndex, scorePercent } from "../daily";
import { createPoseHold, ENROLLMENT_POSES, nextEnrollmentPose, type FacePose } from "../face-pose";
import { useAttendanceErrorMessage, useEnrollFace } from "../hooks";
import type { EmployeeFaceStatus } from "../types";
import { BlinkHint } from "./blink-hint";
import { CameraView } from "./camera-view";

// Khớp FaceEnrollmentService.MIN_PHOTOS / MAX_PHOTOS ở backend.
const MIN_PHOTOS = ENROLLMENT_POSES.length;
const MAX_PHOTOS = 5;

type Shot = { blob: Blob; url: string; pose: FacePose | null };

function shotOrder({ pose }: Shot) {
  return pose === null ? ENROLLMENT_POSES.length : ENROLLMENT_POSES.indexOf(pose);
}

/**
 * HR đăng ký khuôn mặt cho nhân viên đang đứng trước camera (ngày onboarding): chụp 3–5 ảnh (nên đổi góc nhẹ giữa
 * các ảnh) sau khi nhân viên tự xác nhận đồng ý. Backend kiểm tra các ảnh có cùng một người; ảnh nào lệch thì
 * được đánh dấu để chụp lại.
 */
export function EnrollFaceDialog({ employee, onClose }: { employee: EmployeeFaceStatus; onClose: () => void }) {
  const t = useTranslations("Attendance.enroll");
  const errorMessage = useAttendanceErrorMessage();
  const camera = useCamera();
  const enroll = useEnrollFace();
  const [shots, setShots] = useState<Shot[]>([]);
  const [badIndex, setBadIndex] = useState<number | null>(null);
  const [poseHold] = useState(createPoseHold);
  const shotUrls = useRef(new Set<string>());
  const capturing = useRef(false);
  const latestFace = useRef<{ signal: AbortSignal; at: number } | null>(null);
  const { start, stop } = camera;
  const pose = nextEnrollmentPose(shots);

  useEffect(() => {
    void start();
    return stop;
  }, [start, stop]);

  useEffect(() => {
    const urls = shotUrls.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  const error = enroll.error ? errorMessage(enroll.error) : null;
  const consentRequired = isApiError(enroll.error) && enroll.error.code === "CONSENT_REQUIRED";

  async function capture(photoPose: FacePose | null) {
    const video = camera.videoRef.current;
    const current = latestFace.current;
    if (!video || !current || current.signal.aborted || document.hidden || performance.now() - current.at > 250
      || capturing.current || enroll.isPending || shots.length >= MAX_PHOTOS) return;

    const stream = video.srcObject;
    capturing.current = true;
    poseHold.reset();
    try {
      const blob = await captureSquare(video).catch(() => null);
      if (!blob || current.signal.aborted || video.srcObject !== stream) return;
      const url = URL.createObjectURL(blob);
      shotUrls.current.add(url);
      setShots((list) => [...list, { blob, url, pose: photoPose }].sort((first, second) => shotOrder(first) - shotOrder(second)));
      setBadIndex(null);
    } finally {
      capturing.current = false;
    }
  }

  const { status: trackingStatus, face } = useFaceTracking(camera.videoRef, camera.status === "ready", {
    observeFrame(frame, landmarks, now, signal) {
      latestFace.current = frame.status === "ok" ? { signal, at: performance.now() } : null;
      if (pose && !capturing.current && !enroll.isPending && poseHold.observe(pose, frame, landmarks, now)) {
        void capture(pose);
      }
    },
  });

  function remove(shot: Shot) {
    URL.revokeObjectURL(shot.url);
    shotUrls.current.delete(shot.url);
    poseHold.reset();
    setShots((list) => list.filter((item) => item !== shot));
    setBadIndex(null);
  }

  async function submit() {
    try {
      const profile = await enroll.mutateAsync({ employeeId: employee.employeeId, photos: shots.map((s) => s.blob) });
      toast.success(t("success", { name: employee.fullName, score: scorePercent(profile.minPairSimilarity) }));
      onClose();
    } catch (cause) {
      setBadIndex(isApiError(cause) ? failedPhotoIndex(cause.message) : null);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[calc(100svh-2rem)] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t("dialogTitle", { name: employee.fullName })}</DialogTitle>
          <DialogDescription>{t("dialogDescription", { max: MAX_PHOTOS })}</DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_12rem]">
          <CameraView videoRef={camera.videoRef} status={camera.status} error={camera.error} face={face} className="mx-auto max-w-[50svh]" />
          <div className="flex flex-col gap-3">
            {camera.status === "ready" && (
              <div className="text-sm text-muted-foreground">
                {trackingStatus !== "guide" ? <BlinkHint status={trackingStatus} /> : pose && (
                  <p role="status">{t(`poses.${pose}`)}</p>
                )}
              </div>
            )}
            <Button onClick={() => void capture(pose)} disabled={camera.status !== "ready" || face.status !== "ok" || shots.length >= MAX_PHOTOS || enroll.isPending}>
              <CameraIcon /> {t("capture")}
            </Button>
            <p className="text-sm text-muted-foreground">
              {t("photoCount", { count: shots.length, min: MIN_PHOTOS, max: MAX_PHOTOS })}
            </p>
            <div className="grid grid-cols-3 gap-2">
              {shots.map((shot, index) => (
                <div key={shot.url} className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={shot.url}
                    alt={t("photoAlt", { index: index + 1 })}
                    className={cn("aspect-square w-full -scale-x-100 rounded-md object-cover", badIndex === index && "ring-2 ring-destructive")}
                  />
                  <button
                    type="button"
                    onClick={() => remove(shot)}
                    disabled={enroll.isPending}
                    className="absolute -top-1.5 -right-1.5 rounded-full bg-background p-0.5 shadow"
                    aria-label={t("remove", { index: index + 1 })}
                  >
                    <XIcon className="size-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        {error && (
          <Alert variant="destructive">
            <AlertDescription>
              {error}
              {badIndex !== null && ` ${t("retakePhoto", { index: badIndex + 1 })}`}
            </AlertDescription>
          </Alert>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {t("cancel")}
          </Button>
          <Button onClick={submit} disabled={consentRequired || shots.length < MIN_PHOTOS || enroll.isPending}>
            {enroll.isPending && <Spinner />} {t("submit")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
