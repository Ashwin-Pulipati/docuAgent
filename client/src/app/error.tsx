"use client";

import { ErrorState, PageContainer } from "@/components/shared/page-states";

export default function ErrorPage({
  error,
  reset,
}: Readonly<{ error: Error & { digest?: string }; reset: () => void }>) {
  return (
    <PageContainer>
      <ErrorState error={error} onRetry={reset} />
    </PageContainer>
  );
}
