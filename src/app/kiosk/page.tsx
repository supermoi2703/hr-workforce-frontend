import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { KioskGuestPage } from "@/features/attendance/components/kiosk-guest-page";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Attendance.kiosk");
  // Mở từ biểu tượng "Thêm vào màn hình chính" thì chạy toàn màn hình, không có thanh trình duyệt (Android + iPhone).
  return {
    title: t("metaTitle"),
    robots: { index: false },
    manifest: "/kiosk.webmanifest",
    appleWebApp: { capable: true, title: t("metaTitle"), statusBarStyle: "black-translucent" },
  };
}

export default function Page() {
  return <KioskGuestPage />;
}
