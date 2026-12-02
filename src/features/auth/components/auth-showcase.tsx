import { useTranslations } from "next-intl";
import { PhotoStack } from "./photo-stack";

/**
 * Nửa phải trang đăng nhập: chồng thẻ ảnh giới thiệu các chức năng (ảnh trong `public/login/`) và lời giới thiệu ngắn.
 * Phần hình ẩn với trình đọc màn hình vì chỉ để trang trí.
 */
export function AuthShowcase() {
  const t = useTranslations("Auth.Showcase");
  return (
    <div className="flex w-full max-w-xl flex-col gap-8">
      <PhotoStack />

      <div className="flex flex-col gap-2 text-center">
        <h2 className="font-heading text-base font-semibold">{t("title")}</h2>
        <p className="mx-auto max-w-sm text-sm text-muted-foreground">{t("description")}</p>
      </div>
    </div>
  );
}
