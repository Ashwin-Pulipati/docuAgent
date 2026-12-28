import { useSidebar } from "@/components/ui/sidebar";

const DESKTOP = { side: "right", align: "end", sideOffset: 14, collisionPadding: 8 } as const;
const MOBILE = { side: "top", align: "start", sideOffset: 6, collisionPadding: 8 } as const;

export function useSidebarMenuPlacement() {
  return useSidebar().isMobile ? MOBILE : DESKTOP;
}
