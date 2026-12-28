"use client";

import { ArrowUpRight, Contact } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SidebarMenuButton } from "@/components/ui/sidebar";
import { useSidebarMenuPlacement } from "@/hooks/use-sidebar-menu-placement";
import { GitHubIcon, LinkedInIcon } from "./brand-icons";

const CONTACT_LINKS = [
  { href: "https://github.com/Ashwin-Pulipati/DocuAgent", label: "GitHub", Icon: GitHubIcon },
  { href: "https://www.linkedin.com/in/ashwinpulipati/", label: "LinkedIn", Icon: LinkedInIcon },
] as const;

export function ContactMenu() {
  const placement = useSidebarMenuPlacement();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <SidebarMenuButton tooltip="Contact owner">
          <Contact aria-hidden="true" />
          <span>Contact owner</span>
        </SidebarMenuButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent {...placement} className="w-52">
        {CONTACT_LINKS.map(({ href, label, Icon }) => (
          <DropdownMenuItem key={href} asChild>
            <a href={href} target="_blank" rel="noopener noreferrer">
              <Icon />
              {label}
              <span className="sr-only"> (opens in a new tab)</span>
              <ArrowUpRight className="ml-auto" aria-hidden="true" />
            </a>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
