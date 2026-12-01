import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api/errors";
import { StorageUploadError } from "@/features/files/api";
import { FileValidationError, validateFile } from "@/features/files/upload";
import { avatarErrorKey } from "./errors";
import { AvatarImageError, MAX_SOURCE_BYTES, prepareAvatar, squareCrop } from "./image";

describe("squareCrop", () => {
  it("takes the middle square of a wide or tall photo and scales it down", () => {
    expect(squareCrop(4000, 3000)).toEqual({ x: 500, y: 0, side: 3000, output: 256 });
    expect(squareCrop(600, 900)).toEqual({ x: 0, y: 150, side: 600, output: 256 });
  });

  it("never enlarges a small photo", () => {
    expect(squareCrop(120, 100)).toEqual({ x: 10, y: 0, side: 100, output: 100 });
  });
});

describe("prepareAvatar", () => {
  it("rejects other file types and oversized sources before reading them", async () => {
    const pdf = new File(["x"], "a.pdf", { type: "application/pdf" });
    await expect(prepareAvatar(pdf)).rejects.toMatchObject({ code: "type" });
    const huge = new File([new Uint8Array(MAX_SOURCE_BYTES + 1)], "a.png", { type: "image/png" });
    await expect(prepareAvatar(huge)).rejects.toMatchObject({ code: "size" });
  });
});

describe("avatar upload rules", () => {
  it("matches the AVATAR purpose of the backend", () => {
    expect(validateFile("AVATAR", { type: "image/webp", size: 1024 * 1024 })).toBeNull();
    expect(validateFile("AVATAR", { type: "image/webp", size: 1024 * 1024 + 1 })).toBe("FILE_TOO_LARGE");
    expect(validateFile("AVATAR", { type: "application/pdf", size: 10 })).toBe("FILE_TYPE_NOT_ALLOWED");
  });
});

describe("avatarErrorKey", () => {
  it("maps upload problems to a message and leaves the rest to the shared one", () => {
    const api = (code: string) => new ApiError({ status: 400, code, message: "" });
    expect(avatarErrorKey(new AvatarImageError("unreadable"))).toBe("unreadable");
    expect(avatarErrorKey(new FileValidationError("FILE_TOO_LARGE"))).toBe("size");
    expect(avatarErrorKey(new StorageUploadError(0))).toBe("upload");
    expect(avatarErrorKey(api("EMPLOYEE_AVATAR_INVALID"))).toBe("invalid");
    expect(avatarErrorKey(api("STORAGE_UNAVAILABLE"))).toBe("upload");
    expect(avatarErrorKey(api("FORBIDDEN"))).toBeNull();
  });
});
