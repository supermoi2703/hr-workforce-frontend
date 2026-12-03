import { NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import en from "../../../messages/en.json";
import viMessages from "../../../messages/vi.json";
import { latestPublished } from "./status";
import type { PeriodRow } from "./types";
import { useWarningLabel } from "./use-warning-label";
import { WARNING_CODES } from "./warnings";

const messages = { en, vi: viMessages };
type Warning = Parameters<ReturnType<typeof useWarningLabel>>[0];

function WarningLabel({ warning }: { warning: Warning }) {
  return <>{useWarningLabel()(warning)}</>;
}

function renderLabel(locale: keyof typeof messages, warning: Warning) {
  return renderToStaticMarkup(
    <NextIntlClientProvider locale={locale} messages={messages[locale]} timeZone="Asia/Ho_Chi_Minh">
      <WarningLabel warning={warning} />
    </NextIntlClientProvider>,
  );
}

const period = (month: string, status: PeriodRow["status"]): PeriodRow => ({
  month, status, employees: 0, grossTotal: null, netTotal: null, publishedAt: null, complaintDeadline: null,
});

describe("payroll UI labels", () => {
  afterEach(() => vi.restoreAllMocks());

  it.each(["vi", "en"] as const)("UL-1 names every warning type without params in %s (filter, review summary)", (locale) => {
    const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
    for (const code of WARNING_CODES) {
      const label = renderLabel(locale, { code });
      expect(label, code).not.toMatch(/[{}]|Payroll\./);
      expect(label, code).not.toBe(code);
    }
    expect(errors).not.toHaveBeenCalled();
  });

  it("UL-2 keeps the full sentence with numbers when the payslip has params", () => {
    expect(renderLabel("vi", { code: "TIMESHEET_PENDING", params: { days: 3 } })).toBe("Còn 3 ngày công chờ HR quyết");
    expect(renderLabel("vi", { code: "TIMESHEET_PENDING" })).toBe("Còn ngày công chờ HR quyết");
  });

  it("UL-3 defaults the complaints page to the latest published or closed period", () => {
    expect(latestPublished([period("2026-09", "CLOSED"), period("2026-10", "PUBLISHED"), period("2026-12", "OPEN")])).toBe("2026-10");
    expect(latestPublished([period("2026-11", "CALCULATED")])).toBeNull();
    expect(latestPublished(undefined)).toBeNull();
  });
});
