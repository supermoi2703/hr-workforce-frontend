import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { RequireAccess } from "@/components/shared/require-access";
import { OvertimeManagePage } from "@/features/overtime/components/overtime-manage-page";
import { monthParam } from "@/lib/calendar";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Overtime.manage");
  return { title: t("metaTitle") };
}

export default async function Page({ searchParams }: PageProps<"/overtime/manage">) {
  const initialMonth = monthParam((await searchParams).month);
  return (
    <RequireAccess access={{ permissions: ["overtime:read"] }}>
      <OvertimeManagePage key={initialMonth} initialMonth={initialMonth} />
    </RequireAccess>
  );
}
