import { NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import en from "../../../messages/en.json";
import vi from "../../../messages/vi.json";
import { MonthPicker, monthValue, parseMonth } from "./month-picker";

function render(locale: "vi" | "en", value: string): string {
  return renderToStaticMarkup(
    <NextIntlClientProvider locale={locale} messages={locale === "vi" ? vi : en} timeZone="Asia/Ho_Chi_Minh">
      <MonthPicker value={value} onChange={() => {}} aria-label="month" />
    </NextIntlClientProvider>,
  );
}

describe("MonthPicker", () => {
  it("reads and writes yyyy-MM", () => {
    expect(parseMonth("2026-12")).toEqual({ year: 2026, month: 12 });
    expect(parseMonth("2026-13")).toBeNull();
    expect(parseMonth("")).toBeNull();
    expect(monthValue(2026, 3)).toBe("2026-03");
  });

  it("shows the month in the app language, not the browser's", () => {
    expect(render("vi", "2026-12")).toContain("Tháng 12/2026");
    expect(render("en", "2026-12")).toContain("Dec 2026");
  });

  it("shows a placeholder when empty", () => {
    expect(render("vi", "")).toContain("Chọn tháng");
  });
});
