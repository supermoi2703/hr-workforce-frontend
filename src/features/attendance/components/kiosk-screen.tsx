"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CircleCheckIcon, CircleHelpIcon, CircleXIcon, MaximizeIcon, MinimizeIcon, PowerIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useFaceTracking, type BlinkCaptureStatus } from "../blink-capture";
import { useCamera, useWakeLock } from "../camera";
import { scorePercent } from "../daily";
import { useAttendanceErrorMessage, useKioskConfirm, useKioskScan } from "../hooks";
import { isKioskTokenRejected } from "../kiosk-session";
import type { ScanResult } from "../types";
import { BlinkHint } from "./blink-hint";
import { CameraView } from "./camera-view";

// Nút nổi trên camera khi toàn màn hình: nền tối mờ để đọc được trên mọi khung hình.
const FLOATING_BUTTON = "border-white/30 bg-black/40 text-white backdrop-blur hover:bg-black/60 hover:text-white dark:bg-black/40 dark:hover:bg-black/60";

// Thời gian hiện kết quả trước khi quay lại chờ người tiếp theo.
const RESULT_MS = 3500;

type KioskState =
  | { kind: "waiting" }
  | { kind: "processing" }
  | { kind: "result"; result: ScanResult }
  | { kind: "confirm"; result: ScanResult }
  | { kind: "error"; message: string };

// Safari cũ chỉ có bản tiền tố webkit của API toàn màn hình.
type FullscreenElement = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };
type FullscreenDocument = Document & {
  webkitFullscreenEnabled?: boolean;
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
};

/** iPhone (Safari, và cả Chrome/Brave trên iOS vì cùng nhân WebKit) báo không hỗ trợ toàn màn hình cho phần tử trang. */
function fullscreenSupported() {
  const doc = document as FullscreenDocument;
  return doc.fullscreenEnabled === true || doc.webkitFullscreenEnabled === true;
}

function fullscreenElement() {
  const doc = document as FullscreenDocument;
  return doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
}

async function exitFullscreen() {
  const doc = document as FullscreenDocument;
  if (doc.exitFullscreen) await doc.exitFullscreen();
  else await doc.webkitExitFullscreen?.();
}

/** Đã mở từ biểu tượng trên màn hình chính (không còn thanh trình duyệt). */
function isStandalone() {
  return window.matchMedia("(display-mode: standalone), (display-mode: fullscreen)").matches
    || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

/**
 * Máy chấm công ở văn phòng: camera tự chụp khi có một người trong khung và người đó chớp mắt
 * và gửi đi. Khớp cao → chào tên + giờ; khớp vừa → hỏi "Đây có phải bạn không?"; không nhận ra → chờ tiếp.
 */
export function KioskScreen({ token, onTokenRejected }: { token: string; onTokenRejected: (token: string) => void }) {
  const t = useTranslations("Attendance.kiosk");
  const errorMessage = useAttendanceErrorMessage();
  const camera = useCamera();
  const scan = useKioskScan();
  const confirm = useKioskConfirm();
  const containerRef = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<KioskState>({ kind: "waiting" });
  const [recent, setRecent] = useState<ScanResult[]>([]);
  const [fullscreen, setFullscreen] = useState(false);
  const [pseudoFullscreen, setPseudoFullscreen] = useState(false);

  const running = camera.status === "ready";
  useWakeLock(running);

  const finish = useCallback((next: KioskState) => {
    setState(next);
    if (next.kind === "result" && (next.result.status === "RECORDED" || next.result.status === "DUPLICATE")) {
      setRecent((list) => [next.result, ...list].slice(0, 8));
      if (next.result.status === "RECORDED") beep();
    }
  }, []);

  function handleKioskError(error: unknown) {
    if (isKioskTokenRejected(error)) {
      camera.stop();
      onTokenRejected(token);
    } else {
      finish({ kind: "error", message: errorMessage(error) });
    }
  }
      
  async function onBlinkCapture(image: Blob, signal: AbortSignal) {
    const stream = camera.videoRef.current?.srcObject;
    setState({ kind: "processing" });
    try {
      const result = await scan.mutateAsync({ image, token, signal });
      if (!signal.aborted && camera.videoRef.current?.srcObject === stream) {
        finish(result.status === "CONFIRM_REQUIRED" ? { kind: "confirm", result } : { kind: "result", result });
      }
    } catch (error) {
      if (isKioskTokenRejected(error) || (!signal.aborted && camera.videoRef.current?.srcObject === stream)) {
        handleKioskError(error);
      }
    }
  }

  const { status: blinkStatus, face } = useFaceTracking(camera.videoRef, running, {
    armed: state.kind === "waiting",
    onCapture: onBlinkCapture,
  });

  useEffect(() => {
    if (state.kind !== "result" && state.kind !== "error") return;
    const timer = window.setTimeout(() => setState({ kind: "waiting" }), RESULT_MS);
    return () => window.clearTimeout(timer);
  }, [state]);

  useEffect(() => {
    const onChange = () => {
      const native = fullscreenElement() === containerRef.current;
      setFullscreen(native);
      if (native) setPseudoFullscreen(false);
    };
    document.addEventListener("fullscreenchange", onChange);
    document.addEventListener("webkitfullscreenchange", onChange);
    return () => {
      document.removeEventListener("fullscreenchange", onChange);
      document.removeEventListener("webkitfullscreenchange", onChange);
    };
  }, []);

  async function answer(accepted: boolean) {
    if (state.kind !== "confirm" || !state.result.confirmationId) return;
    const stream = camera.videoRef.current?.srcObject;
    setState({ kind: "processing" });
    try {
      const result = await confirm.mutateAsync({ confirmationId: state.result.confirmationId, accepted, token });
      if (camera.videoRef.current?.srcObject === stream) {
        finish({ kind: "result", result });
      }
    } catch (error) {
      if (isKioskTokenRejected(error) || camera.videoRef.current?.srcObject === stream) {
        handleKioskError(error);
      }
    }
  }

  function stopCamera() {
    camera.stop();
    setState({ kind: "waiting" });
  }

  async function toggleFullscreen() {
    if (pseudoFullscreen) {
      setPseudoFullscreen(false);
      return;
    }
    if (fullscreenElement()) {
      await exitFullscreen().catch(() => undefined);
      return;
    }
    const element = containerRef.current as FullscreenElement | null;
    if (!element) return;
    // iPhone không cho phần tử trang vào toàn màn hình: phủ kín trang bằng CSS thay thế. Gọi xong mà vẫn không vào
    // (trình duyệt lặng lẽ bỏ qua) cũng chuyển sang cách này.
    const request = element.requestFullscreen?.bind(element) ?? element.webkitRequestFullscreen?.bind(element);
    try {
      if (!request || !fullscreenSupported()) throw new Error("Fullscreen API unavailable");
      await request();
      if (!fullscreenElement()) setPseudoFullscreen(true);
    } catch {
      setPseudoFullscreen(true);
    }
  }

  const expanded = fullscreen || pseudoFullscreen;

  const cameraView = (
    <CameraView
      videoRef={camera.videoRef}
      status={camera.status}
      error={camera.error}
      face={face}
      fill={expanded}
      className={cn(expanded && "absolute inset-0")}
      overlay={running && <KioskOverlay state={state} blinkStatus={blinkStatus} onAnswer={answer} />}
    />
  );
  const powerButton = running ? (
    <Button variant="outline" onClick={stopCamera} className={cn(expanded && FLOATING_BUTTON)}>
      <PowerIcon /> {t("stop")}
    </Button>
  ) : (
    <Button onClick={camera.start} disabled={camera.status === "starting"}>
      <PowerIcon /> {t("start")}
    </Button>
  );
  const fullscreenButton = (
    <Button variant="outline" onClick={toggleFullscreen} className={cn(expanded && FLOATING_BUTTON)}>
      {expanded ? <MinimizeIcon /> : <MaximizeIcon />} {expanded ? t("exitFullscreen") : t("fullscreen")}
    </Button>
  );

  return (
    <>
      {!expanded && <PageHeader title={t("title")} description={t("description")} />}
      <div
        ref={containerRef}
        className={cn(
          expanded ? "relative h-svh w-full overflow-hidden bg-black" : "grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]",
          pseudoFullscreen && "fixed inset-0 z-50",
        )}
      >
        {/* Giữ nguyên cây phần tử khi đổi chế độ (chỉ đổi class) để thẻ <video> không bị dựng lại, mất luồng camera.
            Toàn màn hình: camera phủ kín như máy chấm công chuyên dụng, nút nổi ở góc trên. */}
        <div className={cn(expanded ? "absolute inset-0" : "mx-auto flex w-full max-w-xl flex-col gap-3")}>
          {cameraView}
          <div className={cn("flex flex-col gap-2", expanded ? "absolute inset-x-0 top-0 items-end p-3" : "items-center gap-3")}>
            <div className={cn("flex flex-wrap gap-2", expanded ? "justify-end" : "justify-center")}>
              {powerButton}
              {fullscreenButton}
            </div>
            {expanded && pseudoFullscreen && !isStandalone() && (
              <p className="max-w-xs rounded-lg bg-black/50 px-3 py-2 text-right text-xs text-white">{t("homeScreenHint")}</p>
            )}
            {!expanded && !running && <p className="text-center text-sm text-muted-foreground">{t("idleHint")}</p>}
          </div>
        </div>

        {!expanded && (
          <section className="rounded-xl border p-4">
            <h2 className="mb-3 text-sm font-medium">{t("recent")}</h2>
            {recent.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("recentEmpty")}</p>
            ) : (
              <ul className="space-y-2">
                {recent.map((item, index) => (
                  <li key={`${item.punch?.id}-${index}`} className="flex items-center justify-between gap-2 text-sm">
                    <span className="truncate">{item.employee?.fullName}</span>
                    <span className="shrink-0 text-muted-foreground tabular-nums">{formatTime(item.punch?.punchedAt)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </div>
    </>
  );
}

function KioskOverlay({ state, blinkStatus, onAnswer }: {
  state: KioskState;
  blinkStatus: BlinkCaptureStatus;
  onAnswer: (accepted: boolean) => void;
}) {
  const t = useTranslations("Attendance.kiosk");

  if (state.kind === "waiting") {
    return <OverlayBar className="bg-black/50 text-white"><BlinkHint status={blinkStatus} /></OverlayBar>;
  }
  if (state.kind === "processing") {
    return (
      <OverlayBar className="bg-black/60 text-white">
        <Spinner /> {t("processing")}
      </OverlayBar>
    );
  }
  if (state.kind === "error") {
    return (
      <OverlayBar className="bg-destructive text-white">
        <CircleXIcon className="size-5" aria-hidden /> {state.message}
      </OverlayBar>
    );
  }
  const { result } = state;
  if (state.kind === "confirm") {
    return (
      <div className="absolute inset-x-0 bottom-0 space-y-3 bg-warning p-4 text-center text-white">
        <p className="flex items-center justify-center gap-2 text-lg font-semibold">
          <CircleHelpIcon className="size-6" aria-hidden /> {t("confirmQuestion", { name: result.employee?.fullName ?? "" })}
        </p>
        <p className="text-sm opacity-90">{t("score", { score: scorePercent(result.score) })}</p>
        <div className="flex justify-center gap-3">
          <Button size="lg" variant="secondary" onClick={() => onAnswer(true)}>
            {t("yes")}
          </Button>
          <Button size="lg" variant="outline" className="bg-transparent text-white" onClick={() => onAnswer(false)}>
            {t("no")}
          </Button>
        </div>
      </div>
    );
  }
  if (result.status === "NOT_RECOGNIZED") {
    return (
      <OverlayBar className="bg-destructive text-white">
        <CircleXIcon className="size-5" aria-hidden /> {t("notRecognized")}
      </OverlayBar>
    );
  }
  return (
    <div className="absolute inset-x-0 bottom-0 space-y-1 bg-success p-4 text-center text-white">
      <p className="flex items-center justify-center gap-2 text-xl font-semibold">
        <CircleCheckIcon className="size-6" aria-hidden /> {t("welcome", { name: result.employee?.fullName ?? "" })}
      </p>
      <p className="text-sm">
        {result.status === "DUPLICATE"
          ? t("duplicate", { time: formatTime(result.punch?.punchedAt) })
          : t("recordedAt", { time: formatTime(result.punch?.punchedAt) })}
        {" · "}
        {t("score", { score: scorePercent(result.score) })}
        {result.timingMs.backendTotal !== undefined && ` · ${t("timing", { ms: Math.round(result.timingMs.backendTotal) })}`}
      </p>
    </div>
  );
}

function OverlayBar({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <div className={cn("absolute inset-x-0 bottom-0 flex items-center justify-center gap-2 p-4 text-center font-medium", className)}>
      {children}
    </div>
  );
}

/** Tiếng "bíp" ngắn khi chấm thành công (Web Audio, không cần file âm thanh). */
function beep() {
  try {
    const context = new AudioContext();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.frequency.value = 880;
    gain.gain.value = 0.15;
    oscillator.connect(gain).connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + 0.15);
    oscillator.onended = () => void context.close();
  } catch {
    // Trình duyệt chặn âm thanh khi chưa có thao tác của người dùng: bỏ qua.
  }
}
