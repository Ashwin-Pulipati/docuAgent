"use client";

import {
  CircleHelp,
  Library,
  MessageSquare,
  MessagesSquare,
  Star,
  type LucideIcon,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChatTree } from "@/components/chats/chat-tree";
import { NewChatButton } from "@/components/chats/new-chat-button";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { useWorkspace } from "@/hooks/use-workspace";
import type { ChatSummary } from "@/lib/api";
import type { Workspace } from "@/lib/domain/workspace";
import { ContactMenu } from "./contact-menu";
import { HowToUseDialog } from "./how-to-use-dialog";
import { SettingsMenu } from "./settings-menu";

const MAX_SHORTCUTS = 5;

const NAVIGATION = [
  { href: "/", label: "Library", Icon: Library, sections: ["/folders", "/documents"] },
  { href: "/chats", label: "Conversations", Icon: MessagesSquare, sections: [] },
] as const;

function ChatShortcuts({
  label,
  chats,
  workspace,
  Icon,
}: Readonly<{
  label: string;
  chats: readonly ChatSummary[];
  workspace: Workspace;
  Icon: LucideIcon;
}>) {
  const currentId = Number(usePathname().match(/^\/chats\/(\d+)$/)?.[1]) || null;
  const { setOpenMobile } = useSidebar();
  if (chats.length === 0) return null;

  return (
    <SidebarGroup className="group-data-[collapsible=icon]:hidden">
      <SidebarGroupLabel asChild>
        <h2>{label}</h2>
      </SidebarGroupLabel>
      <SidebarGroupContent>
        <ChatTree
          label={label}
          chats={chats}
          workspace={workspace}
          currentId={currentId}
          Icon={Icon}
          onNavigate={() => setOpenMobile(false)}
        />
      </SidebarGroupContent>
    </SidebarGroup>
  );
}

export function AppSidebar() {
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();
  const { workspace } = useWorkspace();
  const starred = workspace?.chats.filter((chat) => chat.is_starred) ?? [];
  const recent = workspace?.rootsByActivity().filter((chat) => !chat.is_starred) ?? [];
  const closeOnMobile = () => setOpenMobile(false);

  return (
    <Sidebar
      variant="floating"
      collapsible="icon"
      className="**:data-[slot=sidebar-inner]:glass **:data-[slot=sidebar-inner]:rounded-2xl"
    >
      <aside aria-label="Workspace" className="flex min-h-0 flex-1 flex-col">
        <SidebarHeader className="gap-3">
          <Link
            href="/"
            onClick={closeOnMobile}
            className="flex items-center gap-2 rounded-xl p-1 group-data-[collapsible=icon]:p-0"
            aria-label="DocuAgent home"
          >
            <Image
              src="/logo.png"
              alt=""
              width={36}
              height={39}
              priority
              className="size-9 object-contain group-data-[collapsible=icon]:size-8"
            />
            <span className="text-gradient font-display text-3xl leading-none font-bold group-data-[collapsible=icon]:hidden">
              DocuAgent
            </span>
          </Link>
          <NewChatButton onStart={closeOnMobile} />
        </SidebarHeader>

        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupContent>
              <nav aria-label="Main">
                <SidebarMenu>
                  {NAVIGATION.map(({ href, label, Icon, sections }) => {
                    const isActive =
                      pathname === href || sections.some((section) => pathname.startsWith(section));
                    return (
                      <SidebarMenuItem key={href}>
                        <SidebarMenuButton asChild isActive={isActive} tooltip={label}>
                          <Link
                            href={href}
                            aria-current={pathname === href ? "page" : undefined}
                            onClick={closeOnMobile}
                          >
                            <Icon aria-hidden="true" />
                            <span>{label}</span>
                          </Link>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </nav>
            </SidebarGroupContent>
          </SidebarGroup>
          {workspace && (
            <>
              <ChatShortcuts
                label="Starred"
                chats={starred.slice(0, MAX_SHORTCUTS)}
                workspace={workspace}
                Icon={Star}
              />
              <ChatShortcuts
                label="Recent"
                chats={recent.slice(0, MAX_SHORTCUTS)}
                workspace={workspace}
                Icon={MessageSquare}
              />
            </>
          )}
        </SidebarContent>

        <SidebarFooter>
          <SidebarMenu>
            <SidebarMenuItem>
              <HowToUseDialog>
                <SidebarMenuButton tooltip="How to use">
                  <CircleHelp aria-hidden="true" />
                  <span>How to use</span>
                </SidebarMenuButton>
              </HowToUseDialog>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <ContactMenu />
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SettingsMenu />
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
      </aside>
    </Sidebar>
  );
}
