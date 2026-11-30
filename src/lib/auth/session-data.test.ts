import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SESSION_DATA_PREFIX, clearSessionData, readSessionData, writeSessionData } from "./session-data";

function fakeStorage(store: Map<string, string>) {
  return {
    get length() {
      return store.size;
    },
    key: (index: number) => [...store.keys()][index] ?? null,
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
    removeItem: (key: string) => void store.delete(key),
  };
}

describe("dữ liệu tạm của phiên (sessionStorage)", () => {
  let store: Map<string, string>;

  beforeEach(() => {
    store = new Map();
    vi.stubGlobal("window", { sessionStorage: fakeStorage(store) });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("ghi rồi đọc lại, khoá có tiền tố chung", () => {
    writeSessionData("a", "1");
    expect(readSessionData("a")).toBe("1");
    expect(store.has(SESSION_DATA_PREFIX + "a")).toBe(true);
    expect(readSessionData("b")).toBeNull();
  });

  it("đăng xuất: xoá mọi khoá của phiên, giữ khoá khác", () => {
    writeSessionData("allocation-assistant:u1:p1", "x");
    writeSessionData("allocation-assistant:u1:p2", "y");
    store.set("skills.search.criteria", "z");
    clearSessionData();
    expect([...store.keys()]).toEqual(["skills.search.criteria"]);
  });

  it("storage bị chặn hoặc không có window thì không lỗi", () => {
    vi.stubGlobal("window", {
      get sessionStorage() {
        throw new Error("blocked");
      },
    });
    expect(() => writeSessionData("a", "1")).not.toThrow();
    expect(readSessionData("a")).toBeNull();
    expect(() => clearSessionData()).not.toThrow();
    vi.stubGlobal("window", undefined);
    expect(readSessionData("a")).toBeNull();
  });
});
