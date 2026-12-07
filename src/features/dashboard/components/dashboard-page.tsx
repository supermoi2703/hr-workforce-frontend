"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { ErrorState, LoadingState } from "@/components/shared/states";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { todayIsoDate } from "@/lib/format";
import { useDashboardBlocks, useDashboardFilters } from "../hooks";
import { availableTabs, resolveTab, resourceRange } from "../rules";
import type { DashboardTab } from "../types";
import { HrTab } from "./hr-block";
import { MyTab } from "./my-block";
import { OverviewTab } from "./overview-tab";
import { ResourcesTab } from "./resources-block";
import { TeamTab } from "./team-block";

/**
 * Trang /dashboard (3.6), trang phân tích theo phạm vi. Hỏi backend các khối được xem (`/api/dashboard/blocks`), dựng tab
 * theo đó: người quản lý có Tổng quan · Nguồn lực · Nhân sự · Đội · Của tôi, nhân viên chỉ có Của tôi. Tab và bộ lọc nằm
 * trên URL; bộ lọc nằm ở hàng điều khiển của tab Nguồn lực và Nhân sự. Số liệu trong ngày của cá nhân nằm ở trang chủ.
 */
export function DashboardPage() {
  const t = useTranslations("Dashboard.Tabs");
  const tPage = useTranslations("Dashboard");
  const blocks = useDashboardBlocks();
  const [filters, setFilters] = useDashboardFilters();

  const today = todayIsoDate();
  const resourceQuery = useMemo(
    () => ({ officeId: filters.officeId, departmentId: filters.departmentId, ...resourceRange(today, filters.weeks) }),
    [filters.officeId, filters.departmentId, filters.weeks, today],
  );
  const hrQuery = useMemo(
    () => ({ officeId: filters.officeId, departmentId: filters.departmentId }),
    [filters.officeId, filters.departmentId],
  );

  if (blocks.isPending) return <LoadingState />;
  if (blocks.isError) return <ErrorState error={blocks.error} onRetry={() => blocks.refetch()} />;

  const tabs = availableTabs(blocks.data);
  const tab = resolveTab(filters.tab, tabs);
  const selectTab = (next: DashboardTab) => setFilters({ ...filters, tab: next === tabs[0] ? undefined : next });

  return (
    <div className="grid grid-cols-1 gap-5">
      <Tabs value={tab} onValueChange={(value) => selectTab(value as DashboardTab)} className="min-w-0 gap-5">
        {/* Một hàng gọn: tiêu đề bên trái, tab bên phải (di động: tab xuống dòng). Phạm vi, số người, khoảng ngày đã có ở
            thanh lọc và đầu mỗi tab; việc cần chú ý ở Nhắc việc. */}
        <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
          <h1 className="font-heading text-2xl font-semibold tracking-tight">{tPage("title")}</h1>
          {tabs.length > 1 && (
            <div className="-mx-1 min-w-0 overflow-x-auto px-1 [scrollbar-width:none]">
              <TabsList variant="line" aria-label={t("label")}>
                {tabs.map((value) => (
                  <TabsTrigger key={value} value={value}>
                    {t(value)}
                  </TabsTrigger>
                ))}
              </TabsList>
            </div>
          )}
        </div>

        <TabsContent value="overview">
          <OverviewTab blocks={blocks.data} resourceQuery={resourceQuery} hrQuery={hrQuery} />
        </TabsContent>
        <TabsContent value="resources">
          <ResourcesTab query={resourceQuery} filters={filters} onFiltersChange={setFilters} />
        </TabsContent>
        <TabsContent value="hr">
          <HrTab query={hrQuery} filters={filters} onFiltersChange={setFilters} />
        </TabsContent>
        <TabsContent value="team">
          <TeamTab />
        </TabsContent>
        <TabsContent value="me">
          <MyTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
