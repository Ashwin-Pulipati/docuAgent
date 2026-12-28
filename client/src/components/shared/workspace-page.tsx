"use client";

import type { ReactNode } from "react";
import { useWorkspace } from "@/hooks/use-workspace";
import type { Workspace } from "@/lib/domain/workspace";
import { ErrorState, PageContainer, PageSkeleton } from "./page-states";

export function WorkspacePage({
  children,
}: Readonly<{ children: (workspace: Workspace) => ReactNode }>) {
  const { workspace, error, retry } = useWorkspace();
  if (workspace) return <PageContainer>{children(workspace)}</PageContainer>;
  return (
    <PageContainer>
      {error ? <ErrorState error={error} onRetry={retry} /> : <PageSkeleton />}
    </PageContainer>
  );
}
