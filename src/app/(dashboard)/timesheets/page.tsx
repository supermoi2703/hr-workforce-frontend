import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { RequireAccess } from "@/components/shared/require-access";
import { TimesheetPage } from "@/features/timesheet/components/timesheet-page";
import { monthParam } from "@/lib/calendar";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Timesheet");
  return { title: t("metaTitle") };
}

// Ẩn trên giao diện thôi: backend vẫn tự kiểm tra quyền và phạm vi dữ liệu.
export default async function Page({ searchParams }: PageProps<"/timesheets">) {
  const initialMonth = monthParam((await searchParams).month);
  return (
    <RequireAccess access={{ permissions: ["attendance:punch"] }}>
      <TimesheetPage key={initialMonth} initialMonth={initialMonth} />
    </RequireAccess>
  );
}
