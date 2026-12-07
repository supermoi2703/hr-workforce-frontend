import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { RequireAccess } from "@/components/shared/require-access";
import { WorkCategoryPage } from "@/features/projects/components/work-category-page";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("ProjectWork.Categories");
  return { title: t("title") };
}

export default function WorkCategoriesRoute() {
  return (
    <RequireAccess access={{ permissions: ["work-category:manage"] }}>
      <WorkCategoryPage />
    </RequireAccess>
  );
}
