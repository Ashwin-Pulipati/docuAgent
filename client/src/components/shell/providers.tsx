"use client";

import { MutationCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { LazyMotion, MotionConfig, domAnimation } from "motion/react";
import { ThemeProvider } from "next-themes";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { DialogsProvider } from "@/components/shared/dialogs-provider";
import { SidebarProvider } from "@/components/ui/sidebar";
import { Toaster } from "@/components/ui/sonner";
import { ApiError } from "@/lib/api";

const STALE_TIME_MS = 30_000;
const MAX_RETRIES = 2;

function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: STALE_TIME_MS,
        retry: (failures, error) =>
          failures < MAX_RETRIES && !(error instanceof ApiError && error.isNotFound),
      },
    },
    mutationCache: new MutationCache({
      onError: (error, _variables, _onMutateResult, mutation) => {
        if (!mutation.meta?.silent) toast.error(error.message);
      },
    }),
  });
}

export function Providers({ children }: Readonly<{ children: ReactNode }>) {
  const [client] = useState(createQueryClient);

  return (
    <QueryClientProvider client={client}>
      <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
        <LazyMotion features={domAnimation} strict>
          <MotionConfig reducedMotion="user">
            <SidebarProvider>
              <DialogsProvider>{children}</DialogsProvider>
            </SidebarProvider>
          </MotionConfig>
        </LazyMotion>
        <Toaster position="top-center" />
      </ThemeProvider>
    </QueryClientProvider>
  );
}
