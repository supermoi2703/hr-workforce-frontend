import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import { type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { findNavMatch } from "@/components/shared/app-shell/navigation";
import { canAccess, hasPermission, hasRole } from "@/lib/auth/permissions";
import type { CurrentUser } from "@/lib/auth/types";
import en from "../../../messages/en.json";
import viMessages from "../../../messages/vi.json";
import { createSpecialDays, deleteSpecialDays, listSpecialDays } from "./api";
import { daysInRange, manageableScopes, occasionDays } from "./calendar";
import { DayFailures } from "./components/day-failures";
import { DayPanel } from "./components/day-panel";
import { MonthGrid } from "./components/month-grid";
import { OfficeCalendarPage } from "./components/office-calendar-page";
import { useSpecialDays } from "./hooks";
import type { SpecialDay } from "./types";

const { identity } = vi.hoisted(() => ({ identity: { user: null as CurrentUser | null } }));
vi.mock("@/lib/auth/auth-provider", () => ({
  useCurrentUser: () => ({
    hasRole: (role: string) => hasRole(identity.user, role),
    hasPermission: (permission: string) => hasPermission(identity.user, permission),
  }),
}));
vi.mock("./hooks", async (importOriginal) => ({
  ...await importOriginal<typeof import("./hooks")>(),
  useSpecialDays: vi.fn(),
}));

const offices = [{ id: "hcm", code: "HCM", name: "Ho Chi Minh" }, { id: "hn", code: "HN", name: "Hanoi" }];
const holiday: SpecialDay = { id: "holiday", day: "2026-12-01", kind: "HOLIDAY", name: "Winter break", officeId: "hn" };
const workday: SpecialDay = { id: "workday", day: "2026-12-05", kind: "WORKDAY", name: "Make-up Saturday", officeId: "hn" };
const event: SpecialDay = { id: "event", day: "2026-12-03", kind: "EVENT", name: "Health check", officeId: null };
const fetchMock = vi.fn<typeof fetch>();

function render(element: ReactNode) {
  const queryClient = new QueryClient();
  return renderToStaticMarkup(
    <QueryClientProvider client={queryClient}>
      <NextIntlClientProvider locale="en" messages={en} timeZone="Asia/Ho_Chi_Minh">
        {element}
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
}

function response(data: unknown, status = 200, code = "OK") {
  return Response.json({ success: status < 400, code, message: code, data }, { status });
}

afterEach(() => {
  identity.user = null;
  fetchMock.mockReset();
  vi.unstubAllGlobals();
});

it("O-10 shows the four calendar colors and the selected date shows the occasion details", () => {
  const days = [holiday, workday, event, { ...holiday, id: "second", day: "2026-12-04" }];
  const grid = render(<MonthGrid month="2026-12" today="2026-12-01" days={days} selected={holiday.day} onSelect={() => {}} />);
  const cell = (date: string) => {
    const position = grid.indexOf(`dateTime="${date}"`);
    return grid.slice(grid.lastIndexOf("<button", position), grid.indexOf("</button>", position));
  };
  expect(cell(holiday.day)).toContain("bg-destructive/5");
  expect(cell(workday.day)).toContain("bg-success/5");
  expect(cell(event.day)).toContain("bg-pending/10");
  expect(cell("2026-12-06")).toContain("bg-muted");
  expect(cell(holiday.day)).toContain('aria-pressed="true"');
  const panel = render(
    <DayPanel date={holiday.day} days={days} scopes={[]} scopeName={() => "Hanoi"} onClose={() => {}} onRemove={async () => {}} />,
  );
  for (const text of ["Winter break", "Holiday / compensatory leave", "Hanoi", "Dates for this occasion", 'dateTime="2026-12-04"']) {
    expect(panel).toContain(text);
  }
  expect(panel).not.toContain(event.name);
});

it("O-10 requests the full viewed year and selected office", async () => {
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockResolvedValue(response([holiday]));
  await expect(listSpecialDays("2026", "hn")).resolves.toEqual([holiday]);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(fetchMock.mock.calls[0][0]).toBe("/api/calendar/special-days?from=2026-01-01&to=2026-12-31&officeId=hn");
});

it.each([400, 409])("O-11 posts four selected dates and lists the duplicate (%s) while creating the other three", async (status) => {
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockResolvedValueOnce(response(holiday))
    .mockResolvedValueOnce(response(null, status, "CALENDAR_DAY_EXISTS"))
    .mockResolvedValue(response(holiday));

  const days = daysInRange("2026-12-01", "2026-12-05").filter((day) => day !== "2026-12-03");
  const result = await createSpecialDays({ days, name: holiday.name, officeId: holiday.officeId, kind: holiday.kind });
  expect(fetchMock.mock.calls.map(([url, request]) => [url, request?.method, JSON.parse(String(request?.body))])).toEqual(
    ["01", "02", "04", "05"].map((day) => [
      "/api/calendar/special-days", "POST", { day: `2026-12-${day}`, name: holiday.name, officeId: "hn", kind: "HOLIDAY" },
    ]),
  );
  expect(result.succeeded).toEqual(["2026-12-01", "2026-12-04", "2026-12-05"]);
  expect(result.failures).toEqual([{ day: "2026-12-02", error: expect.objectContaining({ code: "CALENDAR_DAY_EXISTS" }) }]);
  const errors = render(<DayFailures title={en.OfficeCalendar.createFailures} failures={result.failures} />);
  expect(errors).toContain("02/12/2026");
  expect(errors).toContain(en.OfficeCalendar.dayExists);
  expect(errors).not.toContain("01/12/2026");
});

it("O-11 reports a forbidden date and continues sending the remaining date", async () => {
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockResolvedValueOnce(response(null, 403, "FORBIDDEN")).mockResolvedValueOnce(response(event));
  const result = await createSpecialDays({ days: ["2026-12-02", "2026-12-03"], name: event.name, officeId: null, kind: "EVENT" });
  expect(result.succeeded).toEqual(["2026-12-03"]);
  const errors = render(<DayFailures title={en.OfficeCalendar.createFailures} failures={result.failures} />);
  expect(errors).toContain("02/12/2026");
  expect(errors).toContain(en.Errors.forbidden.replaceAll("'", "&#x27;"));
});

it("O-12 deletes each row for the same name and scope across months in the loaded year", async () => {
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockImplementation(async () => new Response(null, { status: 204 }));
  const days = [
    holiday,
    { ...holiday, id: "earlier", day: "2026-02-01", kind: "WORKDAY" as const },
    { ...holiday, id: "company", officeId: null },
    { ...holiday, id: "other-office", officeId: "hcm" },
    { ...holiday, id: "other-name", name: "Spring break" },
  ];
  await expect(deleteSpecialDays(occasionDays(days, holiday))).resolves.toEqual({
    succeeded: ["2026-02-01", holiday.day],
    failures: [],
  });
  expect(fetchMock.mock.calls.map(([url, request]) => [url, request?.method])).toEqual([
    ["/api/calendar/special-days/earlier", "DELETE"],
    ["/api/calendar/special-days/holiday", "DELETE"],
  ]);
});

it("O-13 employees see navigation and their own office by default with no add or delete buttons", () => {
  identity.user = {
    id: "employee", email: "employee@example.test", displayName: "Employee", status: "ACTIVE", roles: ["EMPLOYEE"], permissions: [],
  };
  vi.mocked(useSpecialDays).mockReturnValue({
    data: [holiday], isPending: false, isError: false,
  } as ReturnType<typeof useSpecialDays>);

  const nav = findNavMatch("/office-calendar");
  expect(nav?.item.id).toBe("officeCalendar");
  expect(canAccess(identity.user, nav?.item.access)).toBe(true);
  const page = render(<OfficeCalendarPage offices={offices} ownOfficeId="hn" />);
  expect(page).toContain("Hanoi");
  expect(useSpecialDays).toHaveBeenLastCalledWith(expect.any(String), "hn");
  const selected = render(
    <DayPanel date={holiday.day} days={[holiday]} scopes={manageableScopes(false, false, "hn", offices)}
      scopeName={() => "Hanoi"} onClose={() => {}} onRemove={async () => {}} />,
  );
  expect(page).not.toContain(en.OfficeCalendar.add);
  expect(selected).not.toContain(en.OfficeCalendar.deleteOccasion);
  expect(selected).not.toContain(en.OfficeCalendar.deleteDay);
});

it.each([
  { role: "HR", expected: ["hn"] },
  { role: "HR_COMPANY", expected: [null, "hcm", "hn"] },
  { role: "ADMIN", expected: [null, "hcm", "hn"] },
])("O-13 exposes the allowed scopes for $role with calendar:manage", ({ role, expected }) => {
  const scopes = manageableScopes(true, role === "HR_COMPANY" || role === "ADMIN", "hn", offices);
  expect(scopes).toEqual(expected);
  const selected = render(
    <DayPanel date={holiday.day} days={[{ ...holiday, officeId: null }]} scopes={scopes}
      scopeName={() => en.OfficeCalendar.company} onClose={() => {}} onRemove={async () => {}} />,
  );
  expect(selected.includes(en.OfficeCalendar.deleteOccasion)).toBe(expected.includes(null));
});

it("O-14 provides all new OfficeCalendar translations in Vietnamese and English", () => {
  const keys = (value: Record<string, unknown>): string[] => Object.entries(value)
    .flatMap(([key, message]) => (typeof message === "string" ? [key] : keys(message as Record<string, unknown>).map((child) => `${key}.${child}`)))
    .sort();
  expect(keys(viMessages.OfficeCalendar)).toEqual(keys(en.OfficeCalendar));
});
