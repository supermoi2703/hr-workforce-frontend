import { describe, expect, it } from "vitest";
import { SLIDES, stackSlot } from "./photo-stack";

describe("stackSlot", () => {
  it("thẻ đang hiện là thẻ trên cùng, thẳng và rõ nét", () => {
    const slot = stackSlot(2, 2, 5);
    expect(slot.position).toBe(0);
    expect(slot.opacity).toBe(1);
    expect(slot.zIndex).toBe(5);
  });

  it("mỗi vị trí trong chồng đúng một thẻ, kể cả khi active đi hết vòng", () => {
    for (const count of [4, 5]) {
      for (let active = 0; active < count + 2; active++) {
        const positions = Array.from({ length: count }, (_, i) => stackSlot(i, active % count, count).position).sort();
        expect(positions).toEqual(Array.from({ length: count }, (_, i) => i));
      }
    }
  });

  it("chỉ ba thẻ đầu nhìn thấy, thẻ càng sau càng mờ", () => {
    const opacities = [0, 1, 2, 3].map((active) => stackSlot((active + 5) % 5, 0, 5).opacity);
    expect(opacities[0]).toBeGreaterThan(opacities[1]);
    expect(opacities[1]).toBeGreaterThan(opacities[2]);
    expect(stackSlot(3, 0, 5).opacity).toBe(0);
  });

  it("thẻ vừa bị lật trượt sang phải và ẩn", () => {
    const slot = stackSlot(0, 1, 5);
    expect(slot.position).toBe(4);
    expect(slot.opacity).toBe(0);
    expect(slot.transform).toContain("60%");
  });

  it("chỉ một thẻ thì không lỗi", () => {
    expect(stackSlot(0, 0, 1).position).toBe(0);
  });
});

describe("SLIDES", () => {
  it("mỗi ảnh có đường dẫn riêng trong /login/", () => {
    const paths = SLIDES.map((s) => s.src);
    expect(new Set(paths).size).toBe(paths.length);
    for (const path of paths) expect(path.startsWith("/login/")).toBe(true);
  });
});
