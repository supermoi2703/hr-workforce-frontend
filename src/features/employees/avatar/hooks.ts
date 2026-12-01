"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { http } from "@/lib/api/http-client";
import { MY_AVATAR_PATH, myAvatarKey, type MyAvatar } from "@/lib/my-avatar";
import { uploadFile } from "@/features/files/upload";
import { prepareAvatar, type CropArea } from "./image";

/** Ảnh hiện ở danh sách nhân viên và tài khoản: đổi ảnh thì làm mới cả hai. */
function useAfterAvatarChange() {
  const queryClient = useQueryClient();
  return (avatar: MyAvatar) => {
    queryClient.setQueryData(myAvatarKey, avatar);
    void queryClient.invalidateQueries({ queryKey: ["employees"] });
    void queryClient.invalidateQueries({ queryKey: ["users"] });
  };
}

/** Cắt và thu nhỏ → tải lên kho → gắn vào hồ sơ. `progress` null khi không tải. */
export function useChangeAvatar() {
  const afterChange = useAfterAvatarChange();
  const [progress, setProgress] = useState<number | null>(null);
  const mutation = useMutation({
    mutationFn: async ({ source, area }: { source: File; area?: CropArea }) => {
      setProgress(0);
      const stored = await uploadFile("AVATAR", await prepareAvatar(source, area), { onProgress: setProgress });
      return http.put<MyAvatar>(MY_AVATAR_PATH, { fileId: stored.id });
    },
    onSuccess: afterChange,
    onSettled: () => setProgress(null),
  });
  return { ...mutation, progress };
}

export function useRemoveAvatar() {
  const afterChange = useAfterAvatarChange();
  return useMutation({
    mutationFn: () => http.delete<MyAvatar>(MY_AVATAR_PATH),
    onSuccess: afterChange,
  });
}
