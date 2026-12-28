"use client";

import { Monitor, Moon, Settings, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { SidebarMenuButton } from "@/components/ui/sidebar";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useSidebarMenuPlacement } from "@/hooks/use-sidebar-menu-placement";

const THEMES = [
  { value: "light", label: "Light", Icon: Sun },
  { value: "dark", label: "Dark", Icon: Moon },
  { value: "system", label: "System", Icon: Monitor },
] as const;

export function SettingsMenu() {
  const { theme, setTheme } = useTheme();
  const placement = useSidebarMenuPlacement();

  return (
    <Popover>
      <PopoverTrigger asChild>
        <SidebarMenuButton tooltip="Settings">
          <Settings aria-hidden="true" />
          <span>Settings</span>
        </SidebarMenuButton>
      </PopoverTrigger>
      <PopoverContent {...placement} className="grid w-68 gap-2 p-3" aria-label="Settings">
        <span id="theme-label" className="text-sm font-semibold">
          Theme
        </span>
        <ToggleGroup
          type="single"
          value={theme}
          onValueChange={(value) => value && setTheme(value)}
          aria-labelledby="theme-label"
        >
          {THEMES.map(({ value, label, Icon }) => (
            <ToggleGroupItem key={value} value={value}>
              <Icon aria-hidden="true" />
              {label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </PopoverContent>
    </Popover>
  );
}
