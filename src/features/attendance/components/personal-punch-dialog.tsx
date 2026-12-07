"use client";

import { useEffect, useState } from "react";
import { CameraIcon, TriangleAlertIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { useCurrentUser } from "@/lib/auth/auth-provider";
import { formatTime, todayIsoDate } from "@/lib/format";
import { useFaceTracking } from "../blink-capture";
import { useCamera } from "../camera";
import { scorePercent } from "../daily";
import { useAttendanceErrorMessage, useMyRemoteWork, usePunchWithMyFace } from "../hooks";
import { BlinkHint } from "./blink-hint";
import { CameraView } from "./camera-view";

/**
 * Nhân viên tự chấm công trên máy của mình: chụp một ảnh, backend so 1:1 với khuôn mặt đã đăng ký của chính người
 * đang đăng nhập. Chỉ khớp cao mới ghi lần chấm.
 */
export function PersonalPunchDialog({ onClose }: { onClose: () => void }) {
  const t = useTranslations("Attendance.personal");
  const errorMessage = useAttendanceErrorMessage();
  const camera = useCamera();
  const punch = usePunchWithMyFace();
  const remoteWork = useMyRemoteWork(useCurrentUser().user?.employeeId ?? null);
  const [armed, setArmed] = useState(false);
  const { start, stop } = camera;
  const today = todayIsoDate();
  const showRemoteWorkWarning = remoteWork.isSuccess && !remoteWork.isFetching && !remoteWork.data.some((request) =>
    request.workDate === today && request.status === "APPROVED" && request.cancelStatus !== "APPROVED",
  );

  useEffect(() => {
    void start();
    return stop;
  }, [start, stop]);

  async function captureAndPunch(image: Blob, signal: AbortSignal) {
    setArmed(false);
    const result = await punch.mutateAsync({ image, signal }).catch(() => null);
    if (!result || signal.aborted) return;

    const time = formatTime(result.punch?.punchedAt);
    close();
    if (result.status === "DUPLICATE") toast.info(t("duplicate", { time }));
    else toast.success(t("success", { time, score: scorePercent(result.score) }));
  }

  const ready = camera.status === "ready";
  const { status: blinkStatus, face } = useFaceTracking(camera.videoRef, ready, { armed, onCapture: captureAndPunch });

  function startPunch() {
    punch.reset();
    setArmed(true);
  }

  function close() {
    stop();
    onClose();
  }

  return (
    <Dialog open onOpenChange={(open) => !open && close()}>
      <DialogContent className="max-h-[calc(100svh-2rem)] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>

        <CameraView videoRef={camera.videoRef} status={camera.status} error={camera.error} face={face} className="mx-auto max-w-[50svh]" />

        {ready && (armed || blinkStatus !== "guide") && (
          <div className="text-center text-sm text-muted-foreground">
            <BlinkHint status={blinkStatus} />
          </div>
        )}

        {showRemoteWorkWarning && (
          <Alert className="border-warning/40 bg-warning/10 text-warning">
            <TriangleAlertIcon />
            <AlertDescription className="text-foreground">{t("remoteWorkWarning")}</AlertDescription>
          </Alert>
        )}
        {punch.isError && (
          <Alert variant="destructive">
            <AlertDescription>{errorMessage(punch.error)}</AlertDescription>
          </Alert>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={close}>
            {t("close")}
          </Button>
          <Button onClick={startPunch} disabled={!ready || armed || punch.isPending || blinkStatus === "loading" || blinkStatus === "error"}>
            {punch.isPending ? <Spinner /> : <CameraIcon />} {t("capture")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
