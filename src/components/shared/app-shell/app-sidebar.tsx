"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRightIcon, UsersRoundIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import { useCurrentUser } from "@/lib/auth/auth-provider";
import { cn } from "@/lib/utils";
import { findNavMatch, getNavGroups, NAV_FOLDER_ICONS, toMenuEntries, type NavItem } from "./navigation";

// Icon xám; mục đang mở và lúc rê chuột thì theo màu chữ của mục.
const MUTED_ICON = "text-muted-foreground transition-colors group-hover/menu-button:text-sidebar-accent-foreground";
// Mục con: SidebarMenuSubButton tô mọi icon cùng màu nhấn nên ghi đè lại.
const MUTED_SUB_ICON = "text-muted-foreground!";

// Khóa đóng/mở của mục cha xổ xuống, chung bảng lưu với nhóm.
const folderKey = (id: string) => `folder:${id}`;

// Trạng thái đóng/mở của các nhóm thu gọn được, theo id nhóm (không theo tên hiển thị, để đổi ngôn ngữ
// không làm mất trạng thái). Lưu ở trình duyệt để giữ khi tải lại trang.
const OPEN_GROUPS_KEY = "hrm.sidebar.openGroups";

function readOpenGroups(): Record<string, boolean> {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(OPEN_GROUPS_KEY) ?? "{}");
    return parsed && typeof parsed === "object" ? (parsed as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

function writeOpenGroups(value: Record<string, boolean>) {
  try {
    window.localStorage.setItem(OPEN_GROUPS_KEY, JSON.stringify(value));
  } catch {
    // Trình duyệt chặn storage: vẫn đóng/mở được trong phiên hiện tại.
  }
}

export function AppSidebar() {
  const t = useTranslations("Nav");
  const pathname = usePathname();
  const { can } = useCurrentUser();
  const { state, isMobile } = useSidebar();
  const contentRef = useRef<HTMLDivElement>(null);

  const activeMatch = findNavMatch(pathname);
  const activeHref = activeMatch?.item.href;
  const activeGroup = activeMatch?.group.id;
  const activeFolder = activeMatch?.item.folder ? folderKey(activeMatch.item.folder) : undefined;

  // Sidebar chỉ render ở trình duyệt (sau khi xác định đăng nhập) nên đọc localStorage ngay được.
  const [openGroups, setOpenGroups] = useState(() => {
    const opened: Record<string, boolean> = { ...readOpenGroups() };
    if (activeGroup) opened[activeGroup] = true;
    if (activeFolder) opened[activeFolder] = true;
    return opened;
  });

  // Chuyển sang trang thuộc một nhóm / mục cha đang đóng thì tự mở nhóm / mục cha đó.
  const [prevActive, setPrevActive] = useState(`${activeGroup}|${activeFolder}`);
  if (`${activeGroup}|${activeFolder}` !== prevActive) {
    setPrevActive(`${activeGroup}|${activeFolder}`);
    const closed = [activeGroup, activeFolder].filter((key): key is string => !!key && !openGroups[key]);
    if (closed.length > 0) setOpenGroups({ ...openGroups, ...Object.fromEntries(closed.map((key) => [key, true])) });
  }

  function setGroupOpen(groupId: string, open: boolean) {
    const next = { ...openGroups, [groupId]: open };
    setOpenGroups(next);
    writeOpenGroups(next);
  }

  // Mở thẳng một trang ở cuối menu: cuộn mục đang chọn vào giữa (tránh vùng mờ ở mép).
  useEffect(() => {
    contentRef.current
      ?.querySelector('[data-slot="sidebar-menu-button"][data-active]')
      ?.scrollIntoView({ block: "center" });
  }, [activeHref]);

  // Chế độ chỉ có icon không hiện tên nhóm, nên mọi nhóm luôn mở để không mất mục nào.
  const iconOnly = state === "collapsed" && !isMobile;

  const groups = getNavGroups()
    .map((group) => ({ ...group, items: group.items.filter((item) => can(item.access)) }))
    .filter((group) => group.items.length > 0);

  function renderItem(item: NavItem) {
    const isActive = item.href === activeHref;
    const title = t(`items.${item.id}`);
    return (
      <SidebarMenuItem key={item.href}>
        <SidebarMenuButton render={<Link href={item.href} />} isActive={isActive} tooltip={title}>
          <item.icon className={isActive ? undefined : MUTED_ICON} />
          <span>{title}</span>
        </SidebarMenuButton>
        {item.badge && (
          <SidebarMenuBadge className="text-[0.7rem] font-normal text-muted-foreground">{item.badge}</SidebarMenuBadge>
        )}
      </SidebarMenuItem>
    );
  }

  // Mục cha xổ xuống kiểu S-Link: icon + tên + mũi tên; mục con thụt lề, giữ icon riêng.
  function renderItems(items: NavItem[]) {
    // Chế độ chỉ có icon ẩn menu con, nên hiện phẳng các mục.
    if (iconOnly) return <SidebarMenu>{items.map(renderItem)}</SidebarMenu>;
    return (
      <SidebarMenu>
        {toMenuEntries(items).map((entry) => {
          if (entry.kind === "item") return renderItem(entry.item);
          const key = folderKey(entry.id);
          const open = openGroups[key] ?? false;
          const FolderIcon = NAV_FOLDER_ICONS[entry.id];
          const hasActive = entry.items.some((item) => item.href === activeHref);
          return (
            <Collapsible key={key} open={open} onOpenChange={(next) => setGroupOpen(key, next)} render={<SidebarMenuItem />}>
              <SidebarMenuButton render={<CollapsibleTrigger />} className={cn(hasActive && !open && "font-medium")}>
                <FolderIcon className={MUTED_ICON} />
                <span>{t(`folders.${entry.id}`)}</span>
                <ChevronRightIcon className={cn("ml-auto transition-transform", open && "rotate-90")} aria-hidden />
              </SidebarMenuButton>
              <CollapsibleContent>
                <SidebarMenuSub>
                  {entry.items.map((item) => {
                    const isActive = item.href === activeHref;
                    return (
                      <SidebarMenuSubItem key={item.href}>
                        <SidebarMenuSubButton render={<Link href={item.href} />} isActive={isActive}>
                          <item.icon className={isActive ? undefined : MUTED_SUB_ICON} />
                          <span>{t(`items.${item.id}`)}</span>
                        </SidebarMenuSubButton>
                      </SidebarMenuSubItem>
                    );
                  })}
                </SidebarMenuSub>
              </CollapsibleContent>
            </Collapsible>
          );
        })}
      </SidebarMenu>
    );
  }

  return (
    <Sidebar collapsible="icon" className="border-r">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" render={<Link href="/" />} tooltip="HRM Workforce">
              <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
                <UsersRoundIcon className="size-4" />
              </div>
              <div className="grid flex-1 text-left leading-tight">
                <span className="truncate font-semibold">HRM Workforce</span>
                <span className="truncate text-xs text-muted-foreground">{t("tagline")}</span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      {/* scroll-fade-y: mép trên/dưới mờ dần khi còn mục bị che, tự hết khi cuộn tới đầu/cuối. */}
      <SidebarContent ref={contentRef} className="scroll-fade-y group-data-[collapsible=icon]:overflow-y-auto">
        {groups.map((group) => {
          const label = t(`groups.${group.id}`);
          if (!group.collapsible) {
            return (
              <SidebarGroup key={group.id}>
                <SidebarGroupLabel>{label}</SidebarGroupLabel>
                <SidebarGroupContent>{renderItems(group.items)}</SidebarGroupContent>
              </SidebarGroup>
            );
          }

          const open = iconOnly || (openGroups[group.id] ?? false);
          return (
            <Collapsible key={group.id} open={open} onOpenChange={(next) => setGroupOpen(group.id, next)}>
              <SidebarGroup>
                <SidebarGroupLabel
                  render={<CollapsibleTrigger />}
                  className="w-full cursor-pointer hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                >
                  {label}
                  <ChevronRightIcon className={cn("ml-auto transition-transform", open && "rotate-90")} aria-hidden />
                </SidebarGroupLabel>
                <CollapsibleContent>
                  <SidebarGroupContent>{renderItems(group.items)}</SidebarGroupContent>
                </CollapsibleContent>
              </SidebarGroup>
            </Collapsible>
          );
        })}
      </SidebarContent>
      <SidebarRail />
    </Sidebar>
  );
}
