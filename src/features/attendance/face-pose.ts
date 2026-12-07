import type { Landmark } from "./blink";
import type { FaceFrame } from "./face-box";

export const ENROLLMENT_POSES = ["straight", "left", "right"] as const;
export type FacePose = (typeof ENROLLMENT_POSES)[number];

export function estimateYaw(landmarks: readonly Landmark[]) {
  const [nose, firstEye, secondEye] = [landmarks[1], landmarks[33], landmarks[263]];
  if (!nose || !firstEye || !secondEye) return NaN;
  const halfWidth = Math.abs(secondEye.x - firstEye.x) / 2;
  if (!halfWidth) return NaN;
  // Trái của người trước camera nằm bên phải trong ảnh gốc chưa lật.
  const yaw = (nose.x - (firstEye.x + secondEye.x) / 2) / halfWidth;
  return Math.max(-1, Math.min(1, yaw));
}

function matchesPose(pose: FacePose, yaw: number) {
  if (pose === "straight") return Math.abs(yaw) < 0.15;
  const turn = pose === "left" ? yaw : -yaw;
  return turn >= 0.2 && turn <= 0.6;
}

export function nextEnrollmentPose(shots: readonly { pose: FacePose | null }[]) {
  return ENROLLMENT_POSES.find((pose) => !shots.some((shot) => shot.pose === pose)) ?? null;
}

export function createPoseHold() {
  let hold: { pose: FacePose; x: number; y: number; since: number; lastFrame: number } | null = null;

  return {
    reset() { hold = null; },
    observe(pose: FacePose | null, frame: FaceFrame, landmarks: readonly Landmark[], now: number) {
      if (!pose || frame.status !== "ok" || !matchesPose(pose, estimateYaw(landmarks))) {
        hold = null;
        return false;
      }
      const { left, right, top, bottom } = frame.box;
      const x = (left + right) / 2;
      const y = (top + bottom) / 2;
      if (!hold || hold.pose !== pose || now - hold.lastFrame > 250 || Math.hypot(x - hold.x, y - hold.y) >= 3) {
        hold = { pose, x, y, since: now, lastFrame: now };
        return false;
      }
      hold.lastFrame = now;
      if (now - hold.since < 700) return false;
      hold = null;
      return true;
    },
  };
}
