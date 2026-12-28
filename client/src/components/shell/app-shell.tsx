import type { ReactNode } from "react";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "./app-sidebar";
import { AvatarMenu } from "./avatar-menu";
import { WorkspaceMonitor } from "./workspace-monitor";

export function AppShell({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <>
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <div className="animate-drift bg-drift h-full w-[300%]" />
      </div>
      <a
        href="#content"
        className="glass-strong sr-only z-50 rounded-xl px-4 py-2 font-medium focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <AppSidebar />
      <div className="flex h-dvh min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center justify-between px-4 md:px-6">
          <SidebarTrigger className="size-9" />
          <AvatarMenu />
        </header>
        <main id="content" tabIndex={-1} className="min-h-0 flex-1 overflow-y-auto outline-none">
          {children}
        </main>
      </div>
      <WorkspaceMonitor />
    </>
  );
}
