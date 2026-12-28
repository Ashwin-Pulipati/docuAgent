"use client";

import Image from "next/image";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAvatarPreference } from "@/hooks/use-avatar-preference";

const AVATARS = [
  { value: "female", label: "Female" },
  { value: "male", label: "Male" },
] as const;

export function AvatarMenu() {
  const { avatar, setAvatar } = useAvatarPreference();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon-lg"
          className="overflow-hidden rounded-full"
          aria-label="Choose avatar"
        >
          <Image src={`/${avatar}-user.png`} alt="" width={40} height={40} />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuLabel>Avatar</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={avatar} onValueChange={setAvatar}>
          {AVATARS.map(({ value, label }) => (
            <DropdownMenuRadioItem key={value} value={value}>
              <Image
                src={`/${value}-user.png`}
                alt=""
                width={24}
                height={24}
                className="size-6 rounded-full object-cover"
              />
              {label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
