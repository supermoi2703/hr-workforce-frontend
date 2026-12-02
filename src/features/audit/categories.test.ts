import { describe, expect, it } from "vitest";
import { categoryTone, CATEGORY_TONE } from "./categories";
import { AUDIT_ACTIONS_BY_CATEGORY } from "./types";

describe("categoryTone", () => {
  it("mọi nhóm hành động của backend đều có màu khai báo", () => {
    for (const category of Object.keys(AUDIT_ACTIONS_BY_CATEGORY)) expect(category in CATEGORY_TONE).toBe(true);
  });

  it("nhóm lạ dùng màu xám", () => {
    expect(categoryTone("NHOM_MOI")).toBe("neutral");
    expect(categoryTone("AUTHENTICATION")).toBe("project");
  });
});
