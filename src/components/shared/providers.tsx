"use client";

import type { ReactNode } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "next-themes";
import { usePathname } from "next/navigation";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/lib/auth/auth-provider";
import { getQueryClient } from "@/lib/query-client";

/** Các provider dùng chung cho toàn ứng dụng (gắn ở root layout). */
export function Providers({ children }: { children: ReactNode }) {
  const kiosk = usePathname() === "/kiosk";
  const content = (
    <TooltipProvider>
      {children}
      {/* Góc dưới: góc trên phải trùng chỗ nút thao tác của PageHeader, thông báo đè lên nút vài giây. */}
      <Toaster richColors position="bottom-right" />
    </TooltipProvider>
  );
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      <QueryClientProvider client={getQueryClient()}>
        {kiosk ? content : <AuthProvider>{content}</AuthProvider>}
      </QueryClientProvider>
    </ThemeProvider>
  );
}
