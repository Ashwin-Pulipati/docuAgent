import { SearchX } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { MessageState } from "./page-states";

export function NotFoundState({ subject }: Readonly<{ subject: string }>) {
  return (
    <MessageState
      Icon={SearchX}
      title={`${subject} not found`}
      description="It may have been deleted, or the link is out of date."
    >
      <Button asChild>
        <Link href="/">Go to Library</Link>
      </Button>
    </MessageState>
  );
}
