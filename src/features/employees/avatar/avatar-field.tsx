"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ImageUpIcon, Trash2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { UserAvatar } from "@/components/shared/user-avatar";
import { useErrorMessage } from "@/lib/api/use-error-message";
import { useAuthMode, useCurrentUser } from "@/lib/auth/auth-provider";
import { useMyAvatar } from "@/lib/my-avatar";
import { avatarSeed } from "@/lib/people";
import { CropDialog } from "./crop-dialog";
import { avatarErrorKey } from "./errors";
import { useChangeAvatar, useRemoveAvatar } from "./hooks";
import { AVATAR_SOURCE_TYPES, AvatarImageError, checkSource, MAX_SOURCE_BYTES, type CropArea } from "./image";

/**
 * Ảnh đại diện ở trang Tài khoản: xem, đổi (chọn ảnh rồi căn khung cắt), xóa ảnh của chính mình. Tài khoản không có
 * hồ sơ nhân viên (hoặc chế độ giả lập) chỉ thấy chữ cái đầu, không có nút.
 */
export function AvatarField({ heading }: { heading?: ReactNode }) {
  const t = useTranslations("Account.Avatar");
  const errorMessage = useErrorMessage();
  const { user } = useCurrentUser();
  const { mode } = useAuthMode();
  const avatar = useMyAvatar();
  const change = useChangeAvatar();
  const remove = useRemoveAvatar();
  const inputRef = useRef<HTMLInputElement>(null);
  // Ảnh đang chờ căn khung cắt, kèm link blob: để hiện trong hộp thoại.
  const [selected, setSelected] = useState<{ file: File; url: string } | null>(null);

  // Giải phóng blob khi đóng hộp thoại, chọn ảnh khác hoặc rời trang.
  useEffect(() => {
    if (!selected) return;
    return () => URL.revokeObjectURL(selected.url);
  }, [selected]);

  if (!user) return null;

  const editable = mode === "backend" && Boolean(user.employeeId);
  const imageUrl = avatar.data?.avatarUrl;
  const busy = change.isPending || remove.isPending;

  function describe(error: unknown) {
    const key = avatarErrorKey(error);
    return key ? t(`errors.${key}`, { max: MAX_SOURCE_BYTES / (1024 * 1024) }) : errorMessage(error);
  }

  function choose(file: File) {
    try {
      checkSource(file);
    } catch (error) {
      toast.error(describe(error));
      return;
    }
    setSelected({ file, url: URL.createObjectURL(file) });
  }

  function save(source: File, area: CropArea) {
    setSelected(null);
    change.mutate(
      { source, area },
      {
        onSuccess: () => toast.success(t("saved")),
        onError: (error) => toast.error(describe(error)),
      },
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-4">
      <UserAvatar name={user.displayName} seed={avatarSeed(user.employeeId, user.id)} imageUrl={imageUrl} className="size-16" />
      <div className="min-w-0 space-y-2">
        {heading}
        {editable && (
          <div className="space-y-1.5">
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => inputRef.current?.click()}>
                {change.isPending ? <Spinner /> : <ImageUpIcon />}
                {change.isPending
                  ? t("uploading", { percent: change.progress ?? 0 })
                  : imageUrl
                    ? t("change")
                    : t("upload")}
              </Button>
              {imageUrl && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={busy}
                  onClick={() =>
                    remove.mutate(undefined, {
                      onSuccess: () => toast.success(t("removed")),
                      onError: (error) => toast.error(describe(error)),
                    })
                  }
                >
                  <Trash2Icon />
                  {t("remove")}
                </Button>
              )}
            </div>
            <p className="text-xs text-muted-foreground">{t("hint")}</p>
            <input
              ref={inputRef}
              type="file"
              accept={AVATAR_SOURCE_TYPES.join(",")}
              className="sr-only"
              tabIndex={-1}
              aria-label={t("upload")}
              onChange={(event) => {
                const file = event.target.files?.[0];
                // Cho phép chọn lại đúng file vừa lỗi.
                event.target.value = "";
                if (file) choose(file);
              }}
            />
          </div>
        )}
      </div>
      {selected && (
        <CropDialog
          // Ảnh mới thì khung cắt bắt đầu lại từ đầu.
          key={selected.url}
          imageUrl={selected.url}
          onCancel={() => setSelected(null)}
          onUnreadable={() => {
            setSelected(null);
            toast.error(describe(new AvatarImageError("unreadable")));
          }}
          onConfirm={(area) => save(selected.file, area)}
        />
      )}
    </div>
  );
}
