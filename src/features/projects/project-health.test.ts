import { describe, expect, it } from "vitest";
import { progressPercent, projectHealth } from "./rules";

describe("sức khoẻ dự án", () => {
  it("không việc trễ là đúng tiến độ", () => {
    expect(projectHealth({ open: 9, overdue: 0, closed: false })).toBe("ON_TRACK");
  });

  it("trễ dưới 25% việc mở là cần chú ý, từ 25% là chậm tiến độ", () => {
    expect(projectHealth({ open: 9, overdue: 2, closed: false })).toBe("AT_RISK");
    expect(projectHealth({ open: 8, overdue: 2, closed: false })).toBe("OFF_TRACK");
    expect(projectHealth({ open: 9, overdue: 6, closed: false })).toBe("OFF_TRACK");
  });

  it("đã đóng hoặc không còn việc mở thì không đánh giá", () => {
    expect(projectHealth({ open: 9, overdue: 6, closed: true })).toBeNull();
    expect(projectHealth({ open: 0, overdue: 0, closed: false })).toBeNull();
  });
});

describe("% tiến độ", () => {
  it("làm tròn, chưa có việc là 0", () => {
    expect(progressPercent(3, 9)).toBe(33);
    expect(progressPercent(0, 0)).toBe(0);
    expect(progressPercent(5, 5)).toBe(100);
  });
});
