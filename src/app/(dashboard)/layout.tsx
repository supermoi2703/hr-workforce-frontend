import { AppShell } from "@/components/shared/app-shell/app-shell";
import { NotificationBell } from "@/features/notifications/components/notification-bell";
import { PolicyChatButton } from "@/features/policy-qa/components/policy-chat-button";
import { PolicyQaConversationProvider } from "@/features/policy-qa/conversation-provider";

export default function DashboardLayout({ children }: LayoutProps<"/">) {
  return (
    // Hội thoại hỏi đáp giữ ở layout: dùng chung cho bảng trên header và trang /lab/policy-qa.
    <PolicyQaConversationProvider>
      <AppShell
        headerActions={
          <>
            <PolicyChatButton />
            <NotificationBell />
          </>
        }
      >
        {children}
      </AppShell>
    </PolicyQaConversationProvider>
  );
}
