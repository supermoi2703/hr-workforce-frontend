import { expect, it } from "vitest";
import type { Landmark } from "./blink";
import { squareRegion } from "./camera";
import { locateFace, type FaceFrame } from "./face-box";
import { createPoseHold, estimateYaw, nextEnrollmentPose, type FacePose } from "./face-pose";

function landmarksAt(noseX: number): Landmark[] {
  const landmarks: Landmark[] = Array.from({ length: 264 }, () => ({ x: 0.5, y: 0.5 }));
  landmarks[1] = { x: noseX, y: 0.5 };
  landmarks[33] = { x: 0.3, y: 0.4 };
  landmarks[263] = { x: 0.7, y: 0.4 };
  return landmarks;
}

it("F1-1 quy đổi mặt bên phải video 1280×720 sang bên trái khung vuông lật gương", () => {
  const result = locateFace([[{ x: 0.52, y: 0.2 }, { x: 0.74, y: 0.7 }]], 1280, 720);
  expect(result.status).toBe("ok");
  expect(result.box?.left).toBeCloseTo(7.333);
  expect(result.box?.right).toBeCloseTo(46.444);
  expect(result.box?.top).toBeCloseTo(20);
  expect(result.box?.bottom).toBeCloseTo(70);
});

it("F1-2 phân biệt mặt lòi ngoài vùng cắt và mặt rộng 20%", () => {
  expect(locateFace([[{ x: 0.1, y: 0.2 }, { x: 0.45, y: 0.7 }]], 1280, 720).status).toBe("outside");
  const small = locateFace([[{ x: 0.4, y: 0.2 }, { x: 0.5125, y: 0.7 }]], 1280, 720);
  expect(small.status).toBe("tooSmall");
  if (small.box) expect(small.box.right - small.box.left).toBeCloseTo(20);
  else throw new Error("Expected a bounding box");
});

it("F1-7 tính yaw thẳng, trái và phải theo góc nhìn của người trước camera", () => {
  expect(Math.abs(estimateYaw(landmarksAt(0.5)))).toBeLessThan(0.15);
  expect(estimateYaw(landmarksAt(0.58))).toBeCloseTo(0.4);
  expect(estimateYaw(landmarksAt(0.42))).toBeCloseTo(-0.4);
});

it("F1-8 chụp đủ ba tư thế sau khi giữ yên, xóa ảnh hai chỉ chụp lại tư thế trái", () => {
  const hold = createPoseHold();
  const shots: { pose: FacePose }[] = [];
  const frame: FaceFrame = { status: "ok", box: { left: 30, top: 20, right: 70, bottom: 70 }, source: { x: 400, y: 150, width: 300, height: 360 } };

  function holdForPhoto(noseX: number, start: number, observation: FaceFrame = frame) {
    const pose = nextEnrollmentPose(shots);
    const landmarks = landmarksAt(noseX);
    for (let elapsed = 0; elapsed < 700; elapsed += 100) {
      expect(hold.observe(pose, observation, landmarks, start + elapsed)).toBe(false);
    }
    if (pose && hold.observe(pose, observation, landmarks, start + 700)) shots.push({ pose });
  }

  holdForPhoto(0.5, 0);
  holdForPhoto(0.42, 800);
  expect(shots.map(({ pose }) => pose)).toEqual(["straight"]);
  holdForPhoto(0.58, 1600, { ...frame, status: "tooSmall" });
  expect(shots).toHaveLength(1);
  holdForPhoto(0.58, 2400);
  holdForPhoto(0.42, 3200);
  expect(shots.map(({ pose }) => pose)).toEqual(["straight", "left", "right"]);
  expect(nextEnrollmentPose(shots)).toBeNull();
  shots.splice(1, 1);
  holdForPhoto(0.5, 4000);
  expect(nextEnrollmentPose(shots)).toBe("left");
  holdForPhoto(0.58, 4800);
  expect(shots.at(-1)?.pose).toBe("left");
  expect(nextEnrollmentPose(shots)).toBeNull();
  expect(shots).toHaveLength(3);
});

it("kiosk toàn màn hình dọc: quy khung mặt theo vùng video hiển thị 9:16", () => {
  // Video dọc 720×1280 hiển thị đầy màn hình 9:19,5: cắt bớt hai bên, mặt ở giữa vẫn ở giữa.
  const result = locateFace([[{ x: 0.35, y: 0.3 }, { x: 0.65, y: 0.5 }]], 720, 1280, 9 / 19.5);
  expect(result.status).toBe("ok");
  expect((result.box!.left + result.box!.right) / 2).toBeCloseTo(50);
  const { x, y, width, height } = result.source!;
  [x, y, width, height].forEach((value, index) => expect(value).toBeCloseTo([252, 384, 216, 256][index]));
});

it("cắt ảnh vuông quanh mặt, không vượt khỏi video", () => {
  expect(squareRegion(1280, 720)).toEqual({ x: 280, y: 0, side: 720 });
  // Mặt 200×240 ở giữa → cạnh 240×2,2 = 528, tâm trùng tâm mặt.
  const centred = squareRegion(1280, 720, { x: 540, y: 200, width: 200, height: 240 });
  expect(centred.side).toBeCloseTo(528);
  expect(centred.x + centred.side / 2).toBeCloseTo(640);
  expect(centred.y + centred.side / 2).toBeCloseTo(320);
  // Mặt sát mép phải → bị đẩy vào trong.
  const edge = squareRegion(1280, 720, { x: 1150, y: 300, width: 120, height: 150 });
  expect(edge.x + edge.side).toBeCloseTo(1280);
  // Mặt rất to → không quá cạnh ngắn của video.
  expect(squareRegion(1280, 720, { x: 300, y: 0, width: 600, height: 700 }).side).toBe(720);
});
