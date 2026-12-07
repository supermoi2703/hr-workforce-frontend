import type { ComponentProps } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import en from "../../../messages/en.json";
import messages from "../../../messages/vi.json";
import { NotificationListPage } from "./components/notification-list-page";
import { notificationKeys } from "./hooks";
import type { AppNotification } from "./types";

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/lib/realtime/realtime-provider", () => ({
  useRealtimeStatus: () => "connected",
  useRealtimeSubscription: vi.fn(),
}));

let openNotification: ((notification: AppNotification) => void) | undefined;
vi.mock("./components/notification-item", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./components/notification-item")>();
  return { ...actual, NotificationItem: (props: ComponentProps<typeof actual.NotificationItem>) => {
    openNotification = props.onOpen;
    return <actual.NotificationItem {...props} />;
  } };
});

it("F1-10 FACE_ENROLLED hiển thị câu có số ảnh và mở đường dẫn backend gửi", () => {
  const link = "/attendance/face-consent";
  const notification: AppNotification = {
    id: "n1", type: "FACE_ENROLLED", params: { photoCount: 3 }, link,
    createdAt: "2026-12-07T00:00:00Z", readAt: "2026-12-07T01:00:00Z",
  };
  const client = new QueryClient();
  client.setQueryData(notificationKeys.list(false, { page: 0, size: 20 }), { content: [notification], totalPages: 1 });
  try {
    for (const [locale, catalog, text] of [
      ["vi", messages, "HR đã đăng ký khuôn mặt cho bạn (3 ảnh). Từ giờ bạn chấm công được bằng khuôn mặt."],
      ["en", en, "HR registered your face (3 photos). You can now punch using face recognition."],
    ] as const) {
      const markup = renderToStaticMarkup(
        <NextIntlClientProvider locale={locale} messages={catalog} timeZone="Asia/Ho_Chi_Minh" now={new Date(notification.createdAt)}>
          <QueryClientProvider client={client}><NotificationListPage /></QueryClientProvider>
        </NextIntlClientProvider>,
      );
      expect(markup).toContain(text);
    }
    expect(openNotification).toBeDefined();
    openNotification?.(notification);
    expect(push).toHaveBeenCalledExactlyOnceWith(link);
  } finally {
    client.clear();
  }
});
