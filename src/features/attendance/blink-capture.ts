"use client";

import { useEffect, useEffectEvent, useState, type RefObject } from "react";
import { createBlinkDetector, type Landmark } from "./blink";
import { captureSquare } from "./camera";
import { faceBoxChanged, locateFace, type FaceFrame, type FaceSource } from "./face-box";

const ASSETS = "/mediapipe/0.10.21";

type FaceLandmarker = {
  detectForVideo(video: HTMLVideoElement, timestamp: number): { faceLandmarks: Landmark[][] };
  close(): void;
};

type VisionModule = {
  FilesetResolver: {
    forVisionTasks(path: string): Promise<{ wasmLoaderPath: string; wasmBinaryPath: string }>;
  };
  FaceLandmarker: {
    createFromOptions(
      files: Awaited<ReturnType<VisionModule["FilesetResolver"]["forVisionTasks"]>>,
      options: { baseOptions: { modelAssetPath: string }; runningMode: "VIDEO"; numFaces: number },
    ): Promise<FaceLandmarker>;
  };
};

let tfliteInfoMuted = false;

// WASM của MediaPipe in dòng INFO "Created TensorFlow Lite XNNPACK delegate for CPU." qua console.error ở khung hình
// đầu tiên; Next dev coi đó là lỗi và bật bảng đỏ. Chỉ bỏ đúng các dòng "INFO:" này, lỗi khác vẫn in như cũ.
function muteTfliteInfo() {
  if (tfliteInfoMuted) return;
  tfliteInfoMuted = true;
  const original = console.error.bind(console);
  console.error = (...args: unknown[]) => {
    if (typeof args[0] === "string" && args[0].startsWith("INFO: ")) return;
    original(...args);
  };
}

async function loadLandmarker(): Promise<FaceLandmarker> {
  muteTfliteInfo();
  const { FilesetResolver, FaceLandmarker }: VisionModule = await import(
    /* webpackIgnore: true */ `${ASSETS}/vision_bundle.mjs`
  );
  const files = await FilesetResolver.forVisionTasks(`${ASSETS}/wasm`);
  return FaceLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: `${ASSETS}/face_landmarker.task` },
    runningMode: "VIDEO",
    numFaces: 2, // Cần thấy được mặt thứ hai để chặn chấm công.
  });
}

export type BlinkCaptureStatus = "loading" | "guide" | "multipleFaces" | "tooSmall" | "outside" | "error";

type ObserveFrame = (frame: FaceFrame, landmarks: readonly Landmark[], now: number, signal: AbortSignal) => void;
const NO_FACE: FaceFrame = { status: "none", box: null };

type BlinkCaptureOptions = {
  video: HTMLVideoElement;
  landmarker: Pick<FaceLandmarker, "detectForVideo">;
  isArmed: () => boolean;
  report: (status: BlinkCaptureStatus) => void;
  onCapture: (image: Blob, signal: AbortSignal) => Promise<void>;
  observeFrame?: ObserveFrame;
  signal: AbortSignal;
};

export function watchBlinkCapture({ video, landmarker, isArmed, report, onCapture, observeFrame, signal }: BlinkCaptureOptions) {
  const stream = video.srcObject;
  const detector = createBlinkDetector();
  let previousFrame = -1;
  let capturing = false;
  let previousStatus: BlinkCaptureStatus | undefined;
  let frameId: number;

  function isCurrent() {
    return !signal.aborted && stream !== null && video.srcObject === stream;
  }

  function reportStatus(status: BlinkCaptureStatus) {
    if (status === previousStatus) return;
    previousStatus = status;
    report(status);
  }

  async function takeBlinkPhoto(face: FaceSource) {
    capturing = true;
    try {
      const image = await captureSquare(video, face);
      if (!isCurrent()) return;
      if (!image) reportStatus("error");
      else if (isArmed() && !document.hidden) await onCapture(image, signal);
    } finally {
      capturing = false;
    }
  }

  function processFrame(now: number) {
    if (!isCurrent()) return;
    let capture: Promise<void> | undefined;
    try {
      const armed = isArmed();
      if (!armed || capturing) detector.reset();
      if (document.hidden || video.readyState < 2) {
        detector.reset();
        observeFrame?.(NO_FACE, [], now, signal);
      } else if (video.currentTime !== previousFrame) {
        previousFrame = video.currentTime;
        const { faceLandmarks } = landmarker.detectForVideo(video, now);
        // Tỉ lệ thẻ <video> đang hiển thị (vuông trong dialog, theo màn hình khi kiosk toàn màn hình).
        const face = locateFace(faceLandmarks, video.videoWidth, video.videoHeight, video.clientWidth / video.clientHeight);
        observeFrame?.(face, faceLandmarks[0] ?? [], now, signal);
        reportStatus(face.status === "ok" || face.status === "none" ? "guide" : face.status);
        if (face.status !== "ok") detector.reset();
        else if (armed && !capturing && detector.observe(faceLandmarks, video.videoWidth / video.videoHeight, now) === "blink") {
          capture = takeBlinkPhoto(face.source).catch(() => {
            if (isCurrent()) reportStatus("error");
          });
        }
      }
    } catch {
      observeFrame?.(NO_FACE, [], now, signal);
      reportStatus("error");
      return;
    }
    if (isCurrent()) frameId = window.requestAnimationFrame(processFrame);
    return capture;
  }

  frameId = window.requestAnimationFrame(processFrame);
  return () => window.cancelAnimationFrame(frameId);
}

export function useFaceTracking(
  videoRef: RefObject<HTMLVideoElement | null>,
  ready: boolean,
  options: { armed?: boolean; onCapture?: BlinkCaptureOptions["onCapture"]; observeFrame?: ObserveFrame },
) {
  const [status, setStatus] = useState<BlinkCaptureStatus>("loading");
  const [face, setFace] = useState<FaceFrame>(NO_FACE);
  const isArmed = useEffectEvent(() => options.armed === true);
  const handleCapture = useEffectEvent((image: Blob, signal: AbortSignal) => options.onCapture?.(image, signal));
  const handleFrame = useEffectEvent((frame: FaceFrame, landmarks: readonly Landmark[], now: number, signal: AbortSignal) =>
    options.observeFrame?.(frame, landmarks, now, signal));

  useEffect(() => {
    const video = videoRef.current;
    if (!ready || !video?.srcObject) return;
    const controller = new AbortController();
    const { signal } = controller;
    let landmarker: FaceLandmarker | undefined;
    let stopWatching: (() => void) | undefined;
    let renderedFace: FaceFrame = NO_FACE;

    void loadLandmarker().then((loaded) => {
      if (signal.aborted) {
        loaded.close();
        return;
      }
      landmarker = loaded;
      setStatus("guide");
      stopWatching = watchBlinkCapture({
        video,
        landmarker,
        isArmed: () => isArmed(),
        report: setStatus,
        onCapture: async (image, captureSignal) => handleCapture(image, captureSignal),
        observeFrame: (frame, landmarks, now, frameSignal) => {
          handleFrame(frame, landmarks, now, frameSignal);
          if (renderedFace.status !== frame.status || (renderedFace.box && frame.box && faceBoxChanged(renderedFace.box, frame.box))) {
            renderedFace = frame;
            setFace(frame);
          }
        },
        signal,
      });
    }).catch(() => {
      if (!signal.aborted) setStatus("error");
    });

    return () => {
      controller.abort();
      stopWatching?.();
      landmarker?.close();
      setStatus("loading");
      setFace(NO_FACE);
    };
  }, [ready, videoRef]);

  return { status, face };
}
