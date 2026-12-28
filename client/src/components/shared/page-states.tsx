import { CloudOff, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";

type MessageStateProps = Readonly<{
  Icon: LucideIcon;
  title: string;
  description: ReactNode;
  children?: ReactNode;
}>;

export function PageContainer({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <div className="mx-auto grid w-full max-w-6xl gap-6 px-4 pt-2 pb-24 md:px-6">{children}</div>
  );
}

export function MessageState({ Icon, title, description, children }: MessageStateProps) {
  return (
    <Empty className="glass rounded-2xl">
      <EmptyHeader>
        <EmptyMedia variant="icon" className="bg-pastel size-12 rounded-xl">
          <Icon aria-hidden="true" />
        </EmptyMedia>
        <EmptyTitle>{title}</EmptyTitle>
        <EmptyDescription>{description}</EmptyDescription>
      </EmptyHeader>
      {children && (
        <EmptyContent className="flex-row flex-wrap justify-center">{children}</EmptyContent>
      )}
    </Empty>
  );
}

export function ErrorState({ error, onRetry }: Readonly<{ error: Error; onRetry: () => void }>) {
  return (
    <div role="alert">
      <MessageState Icon={CloudOff} title="This page couldn't load" description={error.message}>
        <Button onClick={onRetry}>Retry</Button>
      </MessageState>
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div role="status" className="grid gap-6">
      <span className="sr-only">Loading</span>
      <Skeleton className="h-9 w-48" />
      <Skeleton className="h-10 w-full max-w-md" />
      <Skeleton className="h-80 w-full rounded-2xl" />
    </div>
  );
}
