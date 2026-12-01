import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { OfficeCalendarRoute } from "./office-calendar-route";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("OfficeCalendar");
  return { title: t("title") };
}

export default function Page() {
  return <OfficeCalendarRoute />;
}
