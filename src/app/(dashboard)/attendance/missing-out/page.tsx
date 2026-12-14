import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { RequireAccess } from "@/components/shared/require-access";
import { MissingOutPage } from "@/features/timesheet/components/missing-out-page";
import { monthParam } from "@/lib/calendar";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("MissingOut");
  return { title: t("title") };
}

// Ẩn trên giao diện thôi: backend vẫn tự kiểm tra quyền và phạm vi dữ liệu.
export default async function Page({ searchParams }: PageProps<"/attendance/missing-out">) {
  const initialMonth = monthParam((await searchParams).month);
  return (
    <RequireAccess access={{ permissions: ["attendance:manage"] }}>
      <MissingOutPage key={initialMonth} initialMonth={initialMonth} />
    </RequireAccess>
  );
}
