import { describe, expect, it } from "vitest";
import { activityKind } from "./activity";
import { SECURITY_ACTIONS } from "./types";

describe("activityKind", () => {
  it("mọi sự kiện bảo mật đều có nhóm riêng, không rơi vào nhóm chung", () => {
    for (const action of SECURITY_ACTIONS) expect(activityKind(action)).not.toBe("other");
  });

  it("nhóm theo ý nghĩa: đăng nhập, mật khẩu, phiên, khóa", () => {
    expect(activityKind("LOGIN_SUCCESS")).toBe("login");
    expect(activityKind("LOGIN_FAILED")).toBe("login");
    expect(activityKind("PASSWORD_CHANGED")).toBe("password");
    expect(activityKind("LOGOUT_ALL")).toBe("logout");
    expect(activityKind("SESSION_REVOKED")).toBe("session");
    expect(activityKind("LOGIN_LOCKED_OUT")).toBe("lock");
  });

  it("action backend mới thêm mà frontend chưa biết dùng icon chung", () => {
    expect(activityKind("ACTION_MOI")).toBe("other");
  });
});
